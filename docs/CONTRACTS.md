# Hnefa!: module contracts (developer reference)

This file defines the interfaces between the browser modules so that they can
be developed independently. Everything in the client is plain ES modules (no
build step, no bundler, no npm at runtime). The only vendored library is
Three.js r170 at `web/vendor/three/three.module.min.js` (import it with a
path relative to the importing file, e.g. `../vendor/three/three.module.min.js`
from `web/js/`).

Content-Security-Policy is strict: `script-src 'self'`, `style-src 'self'`.
So: no inline scripts, no inline `style="..."` attributes in HTML strings
(setting `element.style.x = ...` from JS is fine), no `eval`/`new Function`,
no external URLs (fonts, images, CDNs). **All art is procedural** (Canvas 2D /
WebGL), drawn in code. There are no bitmap assets.

Fonts (already in `web/fonts`, declared in `css/style.css`):
`'Cinzel'` (700, 900: titles, carved-stone capitals), `'Metamorphous'` (400:
decorative headings), `'Alegreya Sans'` (400, 500, 700: body text). Canvas
code that draws text (films only, characters never draw text) should use
those families with a serif fallback.

## Look and feel

Viking age Scandinavia, roughly 800–1050 AD. Authentic material culture:
round shields with iron bosses, spangenhelm or plain conical helmets with
nasal guards (**no horned helmets**), mail (byrnies), padded jackets, tunics
with woven tablet-weave trim, trousers with winingas (leg wraps), cloaks
pinned with ring-pins or tortoise brooches (women: apron dress with oval
brooches and bead strings), Dane axes, seaxes, spears, bearded axes,
longships with dragon stems and striped woollen sails, turf-roofed
longhouses, rune stones with snake bands (Urnes/Ringerike style ornament),
soapstone lamps, mead horns, fur, amber, silver arm rings, hnefatafl boards.
Palette: weathered oak, tar black, wool reds/ochres/woad blues, iron grey,
bronze, amber, birch white, sea greens, northern-light teals.
Tone: epic but warm and family friendly, like a premium animated feature.
No gore: captured pieces and defeated characters fall, kneel, fade or are
knocked over, never bleed.

## Directory layout (web/)

```
web/index.html               single page
web/css/style.css            styles
web/i18n/en.json, sv.json    UI strings (flat keys "menu.play" etc.)
web/js/main.js               app bootstrap, screen flow
web/js/ui.js                 menus, HUD, dialogs, settings, help, top 10
web/js/engine.js             tafl rules for every variant (pure, no DOM)
web/js/ai.js, ai-worker.js   computer players (Web Worker)
web/js/campaign.js           40 levels, opponents, bosses, stats
web/js/themes.js             board/piece colour themes
web/js/board2d.js            2D board view (Canvas 2D)
web/js/art/pieces.js         2D piece figurines (attacker, defender, king)
web/js/board3d.js            3D board view (Three.js)
web/js/board3d-*.js          helpers of the 3D board (models, fx), optional
web/js/audio.js              music + sound effects (Web Audio, procedural)
web/js/audio-theory.js       composer (styles, songs)
web/js/audio-synth.js        instruments
web/js/audio-sfx.js          sound effects
web/js/cinema.js             film sequences (intro, boss intros, victories, ending)
web/js/cinema-*.js           helpers of the films, optional
web/js/art/character.js      Character runtime wrapper (state machine)  [exists]
web/js/art/characters.js     registry of character art modules          [exists]
web/js/art/chars/<id>.js     one file per character (art)
web/js/art/chars/_kit*.js    shared helpers of a group of character files
web/js/art/scenes.js         registry + Stage (scene renderer with caching) [exists]
web/js/art/scenes/<id>.js    one file per scene (art)
web/js/art/scenes/_kit*.js   shared helpers of a group of scene files
web/js/art/kit.js            shared drawing helpers                       [exists]
web/dev/*.html, *.js         developer preview pages (NOT embedded/shipped)
web/test/*.test.mjs          Node tests (node --test), NOT embedded
```

Files whose names start with `_` are embedded too (`all:js`). Helpers
shared inside one group of files go in that group's own `_kit<Name>.js`
so that groups do not collide.

`web/js/art/kit.js` exports: `TAU rng(seed) clamp lerp smooth easeOut easeIn
easeInOut easeOutBack easeOutElastic bump noise1(x, seed) hex2rgb rgb2hex
mix(hexA, hexB, t) shade(hex, amt) rgba(hex, a) ellipse circle roundRect
blob(ctx, pts, tension) curve limb(ctx, ax, ay, bx, by, w0, w1, bend)
volume(ctx, x, y, r, base, light, dark) vgrad hgrad contactShadow glow
fillStroke eye brow mouth MOOD_FACE`. Read the file for signatures.

Developer preview pages in `web/dev/` are opened from the running server at
`/dev/...`? **No**: dev/ is not embedded. Serve them for development with
`python3 -m http.server -d web 8099` and open
`http://localhost:8099/dev/<page>.html`. Use Playwright (pre-installed:
`require('playwright')` works, `chromium.launch()`) to take screenshots and
look at them yourself to check the quality of your work.

## Localised text inside art modules

Art modules carry their own names and lines as `{ en: '...', sv: '...' }`
objects. The UI resolves them with `tr(obj)` from `i18n.js`. Swedish must be
natural, idiomatic Swedish (å ä ö), not a word-by-word translation.

## Engine (web/js/engine.js)

Pieces: `EMPTY = 0, ATT = 1` (attacker), `DEF = 2` (defender), `KING = 3`.
Sides: `ATTACKERS = 1`, `DEFENDERS = 2` (the king belongs to the defenders).
Square index `i = y * n + x`, `x` left→right, `y` top→bottom, `n` = board size.

```js
import { VARIANTS, VARIANT_IDS, Game } from './engine.js';
VARIANTS.copenhagen = {
  id, n,                 // board size (7, 9, 11, 13, 19)
  name: {en, sv}, desc: {en, sv},
  layout: [...strings],  // n rows, '.' empty, 'a' attacker, 'd' defender, 'k' king
  escape: 'corner'|'edge',
  throne: true,          // centre square is the throne (restricted)
  corners: true,         // corner squares are restricted (when escape is 'corner')
  kingArmed: true,       // the king takes part in captures
  kingCapture: 'four' | 'two' | 'throne4' (4 on/next to the throne, else 2),
  edgeKingSafe: false,   // king cannot be captured against the board edge
  throneHostile: 'always'|'empty'|'attackers',  // to whom the empty throne is hostile
  shieldwall: false, edgeForts: false, encircle: false, // Copenhagen extras
  first: ATTACKERS,      // who moves first
  repetition: 'draw'|'defenders-lose'|'attackers-lose',
  moveLimit: 0,          // 0 = none, else draw after that many moves
}
const g = new Game('copenhagen');      // or new Game(specObject)
g.n, g.board (Int8Array n*n), g.turn (1|2), g.winner (0|1|2|3 draw), g.reason
g.kingPos, g.history, g.moveNo
g.isThrone(i), g.isCorner(i), g.isRestricted(i)
g.legalMoves() -> [{from, to}]          g.legalFrom(i) -> [to...]
g.move(from, to) -> { from, to, piece, captures: [idx], winner, reason } | null
g.undo()
g.clone()
```

Win reasons (`g.reason`): `'escape'` (king reached a corner/edge),
`'capture'` (king captured), `'encircled'`, `'no-moves'`, `'repetition'`,
`'all-captured'`, `'move-limit'` (draw), `'resign'`.

## Board views (2D and 3D share this interface)

```js
const view = new Board2D()             // draws into the main 2D context
const view = new Board3D(glCanvas)     // renders its own WebGL canvas
view.setVariant(spec)        // VARIANTS[id] (size, throne, corners, escape)
view.layout(rect)            // {x, y, w, h} CSS px area for the board; also given screen {W, H}
view.setTheme(theme)         // see Themes below
view.sync(state)             // board state, see below (after every move, undo, new game)
view.animateMove(m, done)    // m = result of Game.move (from, to, piece, captures, winner)
                             // walk/slide the piece, then capture animations, then done()
view.setSelection(i, targets) // selected square (-1 none) and its legal target squares
view.setCursor(i)            // keyboard cursor (-1 = hidden)
view.setHover(i)
view.setHint(from, to)       // show a hint arrow (-1, -1 hides)
view.celebrate(side, reason) // end of game: king escapes / king captured / draw
view.pick(px, py)            // CSS px -> square index or -1
view.update(dt)              // advance animations
view.draw(ctx, t)            // 2D only: draw into the main context (already DPR-scaled)
view.render(t)               // 3D only: render its own canvas
view.resize(W, H, dpr)       // canvas size in CSS px
view.setQuality(q)           // 0 low, 1 medium, 2 high
view.dispose()
view.busy                    // true while a move animation runs
```

Board state for `sync`: `{ n, board: Int8Array, turn, lastMove: {from, to} | null,
kingPos, winner, escape, throne: idx, corners: [idx] }`.

The **pieces are characters**: little carved/painted figurines that come alive.
Attackers are raiders (dark cloaks, axes, round shields with the
attacker colour), defenders are the king's hird (housecarls with spears and
kite/round shields in the defender colour), the king (hnefi) is bigger, with
a crown/circlet, a fur cloak, a sword and the best shield. They idle (breath,
glance around, shift weight, shield bump), turn to face the direction they
move, walk/stride or march with the board (not teleport-slide), a captured
piece is struck (the capturers make a short attack motion) and then falls,
kneels or topples and fades. Selection lifts the piece. The king's escape
gets a triumphant effect; the king's capture a dramatic one.

## Themes (web/js/themes.js)

```js
theme = {
  id, name: {en, sv},
  board: { base, light, dark, line, throne, corner, edge, accent, carve },
           // wood/stone tones, special-square colours, rune carving colour
  material: 'wood'|'stone'|'ivory'|'amber'|'iron'|'ice', // drives textures/shaders
  att:  { body, trim, cloth, shield, metal },   // attackers
  def:  { body, trim, cloth, shield, metal },   // defenders
  king: { body, trim, cloth, shield, metal, crown },
  ui: { accent, panel, ink },
}
```

## Characters (web/js/art/chars/<id>.js)

```js
export default {
  id: 'sigrid',
  name: { en: 'Sigrid Shieldmaiden', sv: 'Sigrid sköldmö' },
  title: { en: 'Guardian of the Village', sv: 'Byns väktare' },
  bio: { en: 'two sentences', sv: 'två meningar' },
  // short speech-bubble lines, 4-6 each, playful, in character, family friendly
  lines: {
    greet:  { en: [...], sv: [...] },
    taunt:  { en: [...], sv: [...] },   // the character makes a capture / good move
    worried:{ en: [...], sv: [...] },   // the player captures / threatens
    lose:   { en: [...], sv: [...] },   // the character is defeated
    win:    { en: [...], sv: [...] },   // the player loses
  },
  color: '#b03a2e',      // signature colour (UI accents, speech bubble border)
  boss: false,           // true for bosses
  height: 400,           // approx. drawn height in local units (regular 380-420, bosses 520-700)
  width: 300,            // approx. drawn width in local units
  head: { x: 0, y: -330, r: 60 }, // head centre & radius in local units (portrait framing)
  draw(ctx, s) { ... },
};
```

`draw(ctx, s)` draws the character in a **local coordinate system**: centred
horizontally on x = 0, **feet on y = 0**, extending upwards (negative y). The
caller has already translated and scaled the context; the drawing must not
depend on the canvas size and must restore any state it changes
(save/restore). Characters face the viewer (3/4 or front). The caller mirrors
with `scale(-1, 1)` when needed, so characters never draw text.

State `s` (read-only for the art module; all fields always present):

| field | meaning |
|---|---|
| `t` | seconds since creation (continuous, for idle loops: breathing, sway, hair, braids, beards, cloaks, fur, fire light...) |
| `mood` | `'idle' 'think' 'happy' 'sad' 'angry' 'taunt' 'surprised' 'win' 'lose'` |
| `moodT` | seconds since the mood changed (for transitions) |
| `prevMood` | previous mood |
| `blink` | 0..1 eyelid closure (0 open, 1 closed), driven by the wrapper |
| `look` | `{x, y}` gaze direction, each -1..1 (pupils / head tilt follow it) |
| `talk` | 0..1 mouth openness while a speech bubble is shown (lip flap) |
| `breath` | -1..1 breathing phase (chest/shoulder rise) |
| `action` | `null` or `'place'` (commands a piece: points, raises weapon, gestures at the board), `'hit'` (flinch, loses a piece), `'attack'` (boss power move), `'cheer'` (celebration: raise weapon, shout), `'enter'` (entrance), `'defeat'` (collapse / kneel) |
| `actionT` | 0..1 progress of the action (ease it yourself) |
| `hp` | 0..1 remaining health (bosses show damage: cracks, torn cloak, dimmed glow, sparks) |
| `quality` | 0..2 detail level (0 low: skip expensive details; 2 high) |

**Quality bar: these are the stars of the game.** Rich, polished illustration
in the style of a premium animated feature / high-end mobile game: layered
gradients for volume, rim light, soft contact shadow on the floor (ellipse at
y = 0), outlines with varying weight, cloth folds, fur texture (many short
strokes), braided hair and beards with strands, mail rings hinted with
pattern, metal with specular highlights, wood grain on shields and hafts,
tablet-weave trims with small repeating patterns, jewellery (brooches, arm
rings, bead strings) that swings. Expressive faces (eyebrows, eyelids, pupils
with highlights, mouth shapes per mood). Secondary motion (hair, beard,
braids, cloak, fur, shield straps, belt pouches). Every mood must read clearly
from across the room. Performance: one character draws in < 3 ms at quality
2 on a laptop (avoid `ctx.filter`; shadowBlur sparingly; prefer gradients).

Character ids (home scene in brackets):

Regular: `sigrid` (village), `ulf` (longship), `thora` (camp), `eirik`
(greathall), `gunnar` (village), `halla` (iceland), `orm` (raid), `hild`
(fjord), `knut` (fjord), `bersi` (raid).

Bosses: `draugr` (level 10, iceland at night: an undead barrow-wight king in
rotted finery, glowing eyes, frost), `troll` (level 20, fjord in a storm: a
huge mossy mountain troll with a tree-trunk club, stones and lichen),
`hrafn` (level 30, longship in a storm: Jarl Hrafn the Sea-King, raven
banner, ravens on his shoulders, black mail, gold), `fenrir` (level 40
megaboss, valhalla in ragnarok mood: the giant wolf Fenrir, broken chain
Gleipnir, burning eyes, cosmic/fiery fur).

The runtime wrapper `Character` (art/character.js) owns the state above
(timers, blinking, smoothing, bubbles). Art modules are pure drawing.

## Scenes (web/js/art/scenes/<id>.js)

```js
export default {
  id: 'fjord',
  name: { en: 'Fjord', sv: 'Fjorden' },
  palette: { bg: '#1a2430', accent: '#e0a94a', ink: '#fff' }, // UI tinting
  musicStyle: 'fjord',   // audio style id (see Audio)
  drawBack(ctx, w, h, o) { ... },  // static layer, cached by the Stage
  drawAnim(ctx, w, h, t, o) { ... }, // animated layer, every frame, cheap (< 2 ms)
  drawFront(ctx, w, h, t, o) { ... }, // optional foreground (vignette, snow, rain, embers) over characters + board
};
```

`w, h` are the canvas size in CSS pixels (the context is already scaled for
devicePixelRatio). Every aspect ratio must look good: phone portrait
(390×844), tablet (1024×768), laptop (1440×900), ultra-wide (2560×1080) and
4K TV (3840×2160). Use "cover" composition: anchor key elements relative to
min(w, h) and extend sky/sea/ground procedurally to fill. The ground line
where characters stand is `y = h * 0.88`. The centre of the screen is
covered by the board, so put the interest at the sides, the top and in depth;
keep the centre calm.

`o` options: `{ mood, seed, quality }`, `mood` one of
`'day' 'dusk' 'night' 'storm' 'boss' 'ragnarok'`. Every scene supports all
moods ('day' default; 'dusk' = golden-hour; 'night' = dark with torch/fire
light and stars or northern lights; 'storm' = rain/sleet/wind/lightning
flashes in drawAnim/drawFront; 'boss' = dramatic red/violet lighting, smoke,
crows; 'ragnarok' = fiery sky, falling ash and embers, burning horizon, a
cracked sun/moon). Use the seed for deterministic randomness
(`kit.rng(seed)`), never `Math.random()` in drawBack.

Scene ids: `longship` (aboard a longship at sea: dragon prow, sail,
oars, shields along the rail), `village` (a Viking village: longhouses with
turf roofs, smoke, fences, livestock, a smithy), `raid` (a raid party landing on
a beach: beached ships, warriors wading ashore, banners, a burning-free
coastal monastery tower far off), `camp` (a tent village: A-frame Viking
tents with carved gable ends, camp fires, cauldrons, horses), `iceland`
(Icelandic outdoors: black lava fields, moss, glacier, waterfall, steaming
geysers, basalt columns), `fjord` (Scandinavian fjord: steep cliffs, pine
forest, a waterfall, a boathouse and jetty, reflective water), `greathall`
(inside a mead hall: long hearth fire, carved pillars, shields on the walls,
benches, tapestries, smoke hole light shafts), `valhalla` (the hall of the
slain in the sky: golden shield roof, spear rafters, Yggdrasil branches,
valkyries in the distance, clouds below).

## Audio (web/js/audio.js)

```js
import { audio } from './audio.js';
audio.unlock()                   // from the first user gesture
audio.setVolumes({ master, music, sfx }) ; audio.setMuted(bool)
audio.playTrack(id)              // TRACK_IDS: 'title' 'menu' 'victory' 'defeat' 'ending' 'film-intro' 'film-boss' 'demo'
audio.playLevel(level, style, boss) // music for a campaign level (each level has its own song)
audio.playStyle(style, seed)     // quick games: music in a scene's style
audio.stopMusic(fade)
audio.setIntensity(0..1)         // tension (king near escape, few pieces left)
audio.sfx(name, { pan, pitch, volume })
```

Style ids (one per scene): `longship village raid camp iceland fjord
greathall valhalla`. Norse instrumentation: lyre (plucked), tagelharpa /
bowed lyre (drone, fiddle), bone/wooden flute, lur / cow-horn calls,
frame drum, hand drum, stamping and clapping, low male choir pads
("ooh/aah" formant pads), throat-ish drone, waves/wind ambience. Modes:
aeolian, dorian, mixolydian, phrygian for bosses. Bosses: heavier drums,
war horns. Megaboss: epic, choir.

SFX names (must all exist): `click select move-a move-d move-k step capture
capture-king shield-hit axe sword horn horn-low win lose draw escape
king-danger hint undo boss-attack boss-hit boss-roar wolf-howl raven thunder
waves wind fire-crackle cheer page unlock levelup coin error confetti`.

## Films (web/js/cinema.js)

```js
import { FILMS, playFilm, filmDuration } from './cinema.js';
FILMS = ['intro', 'boss-10', 'boss-20', 'boss-30', 'boss-40', 'victory-10',
         'victory-20', 'victory-30', 'ending', 'defeat'];
await playFilm(id, host, opts)
// host: { canvas, ctx, size: () => ({w, h, dpr}), audio, lang: () => 'en'|'sv',
//         signal (AbortSignal: skip), reducedMotion, playerName }
// opts: { start (seek seconds), freeze (hold frame), onFrame(t), music: false }
```

Films are rendered in real time into `host.ctx` (Canvas 2D), using the scene
and character art modules plus their own effects (camera moves, parallax,
light, particles, letterboxing, subtitles in the current language). Each
film 15–40 s; skippable via the signal. The intro tells the story: the
player is a young thrall-born tafl prodigy who must play their way from the
village to Valhalla, beating ten champions and four bosses, to stop Fenrir
breaking free at Ragnarök.
