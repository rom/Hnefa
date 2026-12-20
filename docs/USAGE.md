# Hnefa!: playing and using the game

## Start

```bash
make run
```

Open <http://localhost:8080/>. The first visit shows the title with
**Begin the saga**, which plays the opening film (it can be skipped, and
turned off in Settings). Pick a language at any time with the **flags** in
the top-right corner of the title screen, in the game's top bar and in the
pause menu; the same choice is in **Settings → General → Language**.

## The title screen

| Entry | What it does |
|---|---|
| Continue the saga | resumes the current campaign run at its level |
| Campaign | the map of the 40 levels: stars, bosses, your rank and stats; start a new saga at a difficulty |
| Quick game | choose a rule set (with a picture of its starting position), your side, difficulty, opponent, place and weather; optional custom rules |
| Two players | the same, for two people on one screen |
| Demo | two computer champions play; any key or tap ends it |
| Top 10 | the best sagas per difficulty (from the server, or this device when offline) |
| Help | how to play, the rules, all rule sets, campaign and stats, controls, history, about |
| Settings | see below |
| Exit / Exit to arcade | only shown inside the arcade launcher or when `-exit-url` is set |

## Playing

Tap or click one of your pieces: the squares it can reach light up. Tap
one to move. Tap the piece again (or press X) to put it back.

The top bar shows the level and your shields, whose turn it is, the
pieces left on each side, a boss's health, and buttons for hint (💡),
undo (↶), 2D/3D, the 3D camera, sound, help, language and the pause menu.

In 3D, drag to orbit the camera, use the wheel or pinch to zoom, and press
C (or the 🎥 button) to cycle the camera presets.

### Keys (defaults, all changeable in Settings → Controls)

| Action | Keys |
|---|---|
| Move the cursor | Arrows, WASD |
| Pick up / move | Space, Enter |
| Cancel the selection | X, Delete |
| Hint | H |
| Undo | U, Backspace |
| 2D / 3D | V |
| 3D camera | C |
| Pause menu | Esc, P |
| Sound on / off | M |
| Full screen | F |
| Help | F1, / |

### Gamepad

D-pad or left stick: cursor · A: pick up / move · B: cancel · X: hint ·
Y: 2D/3D · LB: undo · RB: camera · LT: help · Start or Back: pause.

## Settings

| Tab | Contents |
|---|---|
| General | language, your name (for the top 10), default difficulty, your champion (the character at your side), opponent tempo, animation speed, speech bubbles, films, skip the opening film |
| Display | 2D/3D, board and piece theme (oak & bone, rune stone, walrus ivory & jet, amber & silver, iron & bronze, frost & obsidian), menu style (saga, parchment, northern night, high contrast), attacker / defender / accent colours, place for quick games, text and button size (for TVs), graphics quality, coordinates, move markers, reduced motion, frame rate |
| Sound | volume, music, sound effects, mute |
| Controls | two keys per action, reset to defaults |
| Data | reset progress, reset settings |

Settings and progress are kept in the browser (`localStorage`). The
server's configuration only provides the defaults for new players.

## Command line and configuration file

Every option has a flag, a JSON key and an environment variable; see
[INSTALL.md](INSTALL.md#configuration) for the full table. Some examples:

```bash
./bin/hnefa -port 9000
```

```bash
./bin/hnefa -config /etc/hnefa/config.json -language sv -view 3d
```

```bash
./bin/hnefa -demo -skip-intro
```

```bash
./bin/hnefa -unlock-all -difficulty insane -variant alea -theme frost
```

```bash
HNEFA_PORT=9100 HNEFA_DATA_DIR=/tmp/hnefa ./bin/hnefa
```

```bash
./bin/hnefa -print-config
```

## URL parameters (for kiosks, links and testing)

| Parameter | Effect |
|---|---|
| `?lang=sv` | language for this visit |
| `?view=3d` | start in 3D |
| `?demo=1` | start the demo |
| `?skipintro=1` | skip the title's story prompt |
| `?level=12` | start campaign level 12 (`&skipfilm=1` skips a boss film) |
| `?quick=tablut` | start a quick game of that rule set |
| `?screen=help` | open a screen: `campaign`, `quick`, `duel`, `settings`, `help`, `top10` |
| `?film=boss-40` | play a film, then show the title |
| `?arcade=1` | behave as inside the arcade launcher |

## In the arcade launcher

Add `deploy/arcade/hnefa.catalog.json` to the launcher's catalog (its
`configs/arcade.json`) and copy a 960×600 cover picture as `hnefa.jpg` to
the launcher's `web/img/covers/`; `scripts/build-games.sh hnefa` then
builds and installs the game. Inside the launcher:

- hold **Esc** (or Select + Start on a gamepad) to return to the arcade at
  any time, or use **Exit to arcade** in the title, pause and result menus;
- the boss key (F8) freezes and mutes the game;
- finished sagas appear in the launcher's hall of fame.
