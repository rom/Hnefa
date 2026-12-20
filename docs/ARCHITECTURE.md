# Hnefa!: architecture

```
           browser                                        server (Go, one static binary)
 ┌──────────────────────────────────────────┐       ┌──────────────────────────────────────┐
 │ index.html + css + ES modules (no build) │◀─GET──│ embedded web/ (embed.FS, in memory)   │
 │                                          │       │                                      │
 │ main.js ── ui.js (DOM menus, HUD)        │─GET──▶│ /api/config   game defaults          │
 │   │  ├── engine.js (rules)               │─GET──▶│ /api/scores   top 10 per difficulty  │
 │   │  ├── ai-worker.js → ai.js (search)   │─POST─▶│ /api/scores   plausibility-checked   │
 │   │  ├── campaign.js (levels, stats)     │       │ /healthz /readyz /api/version        │
 │   │  ├── board2d.js + art/pieces.js      │       │                                      │
 │   │  ├── board3d.js (+ three.js)         │       │ config: defaults < file < env < flags│
 │   │  ├── art/ (characters, scenes)       │       │ scores: JSON file, atomic replace    │
 │   │  ├── cinema.js (films)               │       │ sandbox: Landlock, seccomp, caps,    │
 │   │  └── audio.js (music + sfx)          │       │          no_new_privs, setuid        │
 │ localStorage: settings, progress         │       └──────────────────────────────────────┘
 └──────────────────────────────────────────┘
```

## Server (`cmd/hnefa`, `internal/`)

| Package | Role |
|---|---|
| `cmd/hnefa` | flags, configuration precedence, listeners (HTTP, HTTPS, redirect), sandbox, signals (SIGHUP reloads the certificate) |
| `internal/config` | every option with its JSON key, flag and `HNEFA_*` environment variable; validation |
| `internal/server` | routing, security headers (strict CSP), static files from memory with ETags and gzip, JSON API, rate limit for score submissions, trusted proxies, request logging, TLS settings, certificate reloader |
| `internal/scores` | the top-10 tables, one per difficulty, with the plausibility check that mirrors the client's score formula |
| `internal/sandbox` | Linux self-confinement after the sockets are open: user switch, `no_new_privs`, Landlock (files + network), capability drop, seccomp allow-list |
| `web` | `embed.FS` of the client; `dev/` and `test/` are not embedded |

The server keeps no game state. A game runs entirely in the browser; only
finished campaign runs are submitted.

## Client (`web/`)

Plain ES modules, no bundler and no runtime dependencies besides the
vendored three.js. The CSP forbids inline scripts and styles, `eval` and
external URLs; every picture is drawn in code.

| Module | Role |
|---|---|
| `main.js` | the `App`: boot, render loop, layout for every screen shape, layers, match flow (campaign, quick, duel, demo), input on the board, AI requests, films, run submission |
| `ui.js` | DOM screens: title (with language flags), campaign map, level info, difficulty, quick game, settings (5 tabs), help (7 tabs), top 10, pause, results, name entry; HUD, speech bubbles, banners, toasts; keyboard/gamepad navigation in menus |
| `engine.js` | the rules: variant table, geometry cache, move generation, captures (custodial, king, shieldwall), escape, edge forts, encirclement, repetition, `Game` with undo |
| `ai.js`, `ai-worker.js` | iterative-deepening alpha-beta on packed moves with make/unmake, move ordering (king runs, captures, killer moves), tafl evaluation (material, king mobility, one- and two-move escape routes, attackers around the king, corner guards); runs in a Web Worker |
| `campaign.js` | the 40 levels, AI skill ladder per level and difficulty, stats, ranks, score formula, runs |
| `board2d*.js`, `art/pieces.js` | the 2D board and figurine pieces with animations |
| `board3d*.js` | the 3D board (three.js): procedural models and textures, lights, shadows, camera presets, picking |
| `art/character.js` | runtime of a character: moods, blinking, gaze, breathing, speech, actions |
| `art/chars/*.js` | 14 character art modules (10 champions, 4 bosses) |
| `art/scenes.js`, `art/scenes/*.js` | 8 scenes with cached static layers and animated layers |
| `cinema*.js` | real-time films: intro, boss intros, victories, ending, defeat |
| `audio*.js` | procedural music (seeded composer, Norse instruments) and sound effects |
| `store.js`, `input.js`, `i18n.js`, `themes.js`, `fx.js`, `arcade.js` | settings and progress, input mapping, translations, board themes, particles, launcher integration |

The interfaces between these modules are specified in
[CONTRACTS.md](CONTRACTS.md).

### Layers

```
#bg    canvas 2D   scene background (cached) + animated layer + characters
#gl    canvas      3D board (three.js), transparent, only in 3D view
#fg    canvas 2D   2D board, scene foreground (rain, embers), particles
#bubbles #banners #hud #ui #toasts   DOM
#film  canvas 2D   films, above everything
```

### Frame

`requestAnimationFrame` → poll gamepads → adapt quality to the frame time
(three levels, also chosen in settings) → update characters, board, effects →
draw. The scene's static layer is redrawn only when the scene, mood, size or
quality changes.

### A move

1. A tap or Space picks up a piece: `engine.legalFrom` gives the targets.
2. A second tap on a target calls `App.play(from, to)`: `Game.move` returns
   the captures and the winner.
3. The board animates the walk, the strikes and the falling pieces, then
   calls back; characters react, sounds play, the boss loses health.
4. If the computer is to move, the position goes to the worker; its reply
   is delayed to a natural rhythm and played the same way.

### Translations

`web/i18n/en.json` and `sv.json` are generated from one table in
`tools/gen_i18n.py`, which keeps the keys in step. Art modules carry their
own `{en, sv}` texts.

## Arcade launcher integration

The game works on its own and inside
[arcadelauncher](https://github.com/rom/arcadelauncher):

- the launcher starts `hnefa -listen … -port … -data-dir … -arcade-mode on`
  (catalog entry in `deploy/arcade/hnefa.catalog.json`) and checks `/healthz`;
- the CSP `frame-ancestors` is set by the launcher via `-frame-ancestors`;
- in a frame (or with `-arcade-mode on`) the menus show *Exit to arcade*,
  which stops the music and posts `{source: 'arcade-bridge', type: 'exit'}`
  to the launcher; holding Esc (bridge) works at any time;
- the game reads the gamepad itself (`nativeGamepad: true`), pauses and
  mutes when the bridge reports the page hidden (boss key), and its score
  POST to `/api/scores` is what the launcher's hall of fame picks up.

## Tests

- `go test ./...`: configuration, scores, server, sandbox.
- `node --test web/test/*.test.mjs`: rules engine (captures, escapes,
  shieldwall, encirclement, random games in every variant), AI (legal
  moves everywhere, takes wins, stronger beats weaker), audio composer.
- `scripts/screenshots.mjs` drives the real game in headless Chromium and
  writes the README pictures.
