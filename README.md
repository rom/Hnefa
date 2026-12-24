# Hnefa!

**Hnefatafl, the board game of the Vikings, as a saga you play in the
browser.** Lead the king's shield-ring to safety, or close the ring of
raiders around him, across forty levels: on a longship at sea, in a
village, on a raid, in a tent camp, on Iceland's lava plains, beside a
Norwegian fjord, in a mead hall and finally in Valhalla, where Fenrir waits.

![Title screen](docs/images/title.jpg)

| | |
|---|---|
| ![Copenhagen on a longship, 2D](docs/images/game-2d-longship.jpg) | ![Copenhagen in the great hall, 3D](docs/images/game-3d.jpg) |
| ![Tablut in the village at dusk](docs/images/game-2d-village.jpg) | ![Fetlar on Iceland at night](docs/images/game-2d-iceland.jpg) |
| ![The campaign map](docs/images/campaign.jpg) | ![A boss fight: the troll](docs/images/boss.jpg) |
| ![The landing raid in a storm](docs/images/game-2d-raid.jpg) | ![Ard Rí in the war camp at night](docs/images/game-2d-camp.jpg) |
| ![Grand Tafl in Valhalla, 3D](docs/images/game-3d-valhalla.jpg) | ![Brandubh by the fjord](docs/images/game-2d-fjord.jpg) |
| ![The opening film](docs/images/film-intro.jpg) | ![Fenrir's film](docs/images/film-boss.jpg) |
| ![The ending film](docs/images/film-ending.jpg) | ![Demo mode](docs/images/demo.jpg) |
| ![Svenska: titelskärmen](docs/images/title-sv.jpg) | ![Rules for every variant in the help](docs/images/help.jpg) |
| ![Settings: key bindings](docs/images/settings.jpg) | ![Quick game setup](docs/images/quick-setup.jpg) |

## Features

- **Eight rule sets**: Copenhagen (11×11), Fetlar (11×11), Tablut (9×9),
  Brandubh (7×7), Ard Rí (7×7), Tawlbwrdd (11×11), Grand Tafl (13×13) and
  Alea Evangelii (19×19), plus custom rules (edge or corner escape, armed
  king, king captured by two or four, hostile throne, shield-wall
  captures, edge forts, encirclement, repetition, move limit).
- **A 40-level campaign** with ten opponents, each with a home place,
  a voice and a temper; **bosses at levels 10, 20 and 30** (the draugr,
  the troll, Hrafn the raven-jarl) and the **megaboss Fenrir at 40**.
  Every won level raises your **XP, stamina and strength** (more
  shields, undos and hints; harder blows against bosses) and your rank,
  from thrall to legend.
- **Six difficulties**: super easy, easy, normal, hard, super hard and
  insane. A computer opponent with iterative-deepening alpha-beta search
  runs in a Web Worker.
- **2D and 3D views**: a carved 2D board with painted figurines, and a
  Three.js board with orbit camera, presets, lighting per weather, and
  animated pieces. Switch with V at any time.
- **Hand-drawn (procedural) characters** with idle breathing, blinking,
  eye tracking, talking, cheering, grief, taunts and attacks, **eight
  animated scenes** with moods (day, dusk, night, storm, boss, Ragnarök)
  and **film sequences** for the opening, every boss and the ending.
- **Music for every level** (generated live in the style of each place:
  drones, frame drums, lyre, tagelharpa, horns, choirs) and sound effects.
- **English and Swedish**, picked with the flags in the top right corner of
  every menu and in Settings.
- **Demo mode**, **built-in help** (how to play, the rules, every variant,
  the campaign, controls, history), and a **Top 10** per difficulty.
- **Settings** for language, key bindings (keyboard and gamepad),
  piece and board colours, board themes (oak, runestone, ivory, amber,
  iron, frost), UI themes, scale, quality, animation speed, volumes,
  scenes, films and more.
- **Responsive** from phones in portrait to tablets and 4K TVs; touch,
  mouse, keyboard and gamepad.
- **A small Go server**: one static binary with the client embedded,
  configured by flags, a JSON config file or `HNEFA_*` variables
  (including the port), TLS (self-signed or Let's Encrypt) and a
  shared high-score table.
- **Hardened for Linux**: Landlock, seccomp, dropped capabilities and
  no-new-privs in the binary; a locked-down systemd unit; SELinux and
  AppArmor policies.
- **Works with [arcadelauncher](https://github.com/rom/arcadelauncher)**:
  it starts in arcade mode, takes the launcher's keys and gamepad, sends
  its scores, and exits cleanly back to the launcher.

| Phone | Tablet (svenska) | 4K TV |
|---|---|---|
| ![Phone](docs/images/phone.jpg) | ![Tablet](docs/images/tablet-sv.jpg) | ![4K](docs/images/tv-4k.jpg) |

## Quick start

```bash
make build
```

```bash
./bin/hnefa -port 8080
```

Open <http://localhost:8080/>. `make run` does both, and `make demo`
starts in demo mode. Everything is in [docs/INSTALL.md](docs/INSTALL.md)
(build, options, TLS, systemd, SELinux, arcade) and
[docs/USAGE.md](docs/USAGE.md) (playing, keys, settings).

Common options:

```bash
./bin/hnefa -port 9000 -variant fetlar -side attackers -difficulty hard -scenario fjord
```

```bash
./bin/hnefa -config /etc/hnefa/hnefa.json
```

```bash
./scripts/gen-selfsigned.sh -o tls/hnefa && ./bin/hnefa -tls -tls-cert tls/hnefa/fullchain.pem -tls-key tls/hnefa/privkey.pem -port 8443
```

## Documentation

- [docs/DESIGN.md](docs/DESIGN.md): the game, rules, campaign, art and sound
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): server, client, engine, AI, rendering
- [docs/USAGE.md](docs/USAGE.md): how to play, controls, settings, demo, help
- [docs/INSTALL.md](docs/INSTALL.md): building, configuration, TLS, deployment, arcade
- [docs/SECURITY.md](docs/SECURITY.md): the hardening layers

## Development

```bash
make test
```

runs `go vet`, the Go tests and the JavaScript tests (rules engine, AI,
2D board, audio)
with Node's test runner. `scripts/screenshots.mjs` regenerates the pictures
above from a running server with Playwright (`./bin/hnefa -port 8080
-sandbox=false &` then `node scripts/screenshots.mjs`). The `web/dev/`
pages preview the characters, scenes, boards, audio and films on their
own; they are not built into the binary.

## Licence

Code: see [LICENSE](LICENSE). Fonts (Cinzel, Metamorphous, Alegreya
Sans) are under the SIL Open Font License; Three.js is MIT. All art,
music and sound in the game are generated in code.
