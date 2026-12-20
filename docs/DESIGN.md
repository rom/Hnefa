# Hnefa!: game design

Hnefa! is a single-player (and two-player hot-seat) web game of
**hnefatafl**, the "king's table" of the Vikings, wrapped in a 40-level
saga with characters, bosses, film sequences and music. This document
describes what the game is and why it works the way it does. For the code,
see [ARCHITECTURE.md](ARCHITECTURE.md); for running it, [INSTALL.md](INSTALL.md)
and [USAGE.md](USAGE.md).

## 1. Goals

- **A faithful tafl game first.** The rules engine implements the common
  modern reconstructions exactly, including the subtle parts (hostile
  squares, the armed king, shieldwalls, edge forts, encirclement,
  repetition), and is covered by tests.
- **A game, not only a board.** The board is the stage of a story: every
  level has an opponent who talks, reacts and celebrates, a place, a mood
  and its own music. Bosses get films.
- **Looks like a premium animated feature.** All art is procedural and
  drawn in code at any resolution, so it is as sharp on a 4K TV as on a
  phone, and the whole game is one small binary.
- **Plays anywhere.** Mouse, touch, keyboard and gamepad; phones in
  portrait, tablets, laptops and TVs; English and Swedish; inside the
  [arcade launcher](https://github.com/rom/arcadelauncher) or on its own.

## 2. The rules

The board is square (7×7 to 19×19). In the middle stands the **king**
(hnefi) on his **throne**, surrounded by his **defenders**. Around the
edges wait twice as many **attackers**.

| Rule | Detail |
|---|---|
| Movement | Every piece moves like a chess rook: any number of empty squares in a straight line. |
| Restricted squares | Only the king may stop on the throne and, with corner escape, on the four corners. Whether other pieces may *pass over* the empty throne depends on the rule set. |
| Custodial capture | A piece is captured when the moving enemy closes it in between two enemies (or an enemy and a hostile square) in a row or a column. Only the moving side captures, so stepping between two enemies is safe. |
| Hostile squares | Corners are hostile to everyone. The empty throne is hostile to everyone; the occupied throne is hostile to attackers (the king's seat helps his men). |
| Armed king | In most rule sets the king takes part in captures. |
| King capture | `four`: attackers on all four sides (the empty throne counts); `two`: like any other piece; `throne4`: four on or next to the throne, two elsewhere. A king that needs four cannot be captured against the board edge. |
| Shieldwall | (Copenhagen, Grand) a row of two or more pieces along the edge, each faced by an enemy, is captured when the enemy brackets both ends. The king is never taken this way. |
| Edge fort | (Copenhagen, Grand) the defenders win when the king sits on the edge, can still move, and is enclosed by defenders that cannot be captured. |
| Encirclement | (Copenhagen, Grand) the attackers win when they ring in the king and every defender so that none can reach the edge. |
| End | Defenders win by escape (corner or edge) or an edge fort; attackers by capturing the king or encirclement. A side without a legal move loses. A position repeated three times is a draw (Copenhagen: the defenders lose). A move limit ends endless games in a draw. |

### The eight rule sets

| Id | Name | Board | Escape | King captured by | Armed king | Extras |
|---|---|---|---|---|---|---|
| `copenhagen` | Copenhagen Hnefatafl | 11×11 | corner | four | yes | shieldwall, edge forts, encirclement, repetition loses for the defenders |
| `fetlar` | Fetlar Hnefatafl | 11×11 | corner | four | yes | only the king crosses the throne |
| `tablut` | Tablut (Linnaeus, 1732) | 9×9 | edge | four at the throne, else two | yes | |
| `brandubh` | Brandubh | 7×7 | corner | four at the throne, else two | yes | |
| `ardri` | Ard Rí | 7×7 | edge | four | no | |
| `tawlbwrdd` | Tawlbwrdd | 11×11 | edge | two | yes | |
| `grand` | Grand Hnefatafl | 13×13 | corner | four | yes | Copenhagen extras |
| `alea` | Alea Evangelii | 19×19 | corner | four | yes | |

Players can turn on **custom rules** for quick games and change the
escape, the king's arms and capture, passing the throne, shieldwall, edge
forts, encirclement and who moves first, on top of any layout.

## 3. Modes

- **Campaign (the saga).** 40 levels in four chapters. A run is played at
  one difficulty, starts with a number of *shields* (lives) and ends when
  they are gone or level 40 is won; its score then goes to the top 10 of
  that difficulty.
- **Quick game.** Any rule set, side, difficulty, opponent, place and
  weather.
- **Two players.** Hot-seat on one screen.
- **Demo.** Two computer champions play each other in a random place;
  starts by itself after a minute on the title screen (configurable) or
  with `-demo`. Any input ends it.

## 4. The campaign

Each level fixes the opponent, the rule set, which side the player
commands, the place and the weather. The board size grows from 7×7 to
19×19 over the saga, and the player alternates between defending the king
and leading the raiders.

| Chapter | Levels | Places | Boss |
|---|---|---|---|
| 1. The Village and the Sea | 1–10 | village, longship, tent camp | **Draugr**, barrow-wight king of Iceland (level 10, Tablut, Iceland at night) |
| 2. Raids and Fire Isles | 11–20 | raid beach, Iceland, fjord | **The Fjord Troll** (level 20, Fetlar, fjord in a storm) |
| 3. The Sea-King's Hall | 21–30 | mead hall, camp, village, longship | **Jarl Hrafn the Sea-King** (level 30, Copenhagen, longship in a storm) |
| 4. The Road to Valhalla | 31–40 | everywhere, Valhalla | **Fenrir** the wolf (level 40 megaboss, Copenhagen, Valhalla at Ragnarök) |

Ten regular champions (Sigrid, Ulf, Thora, Eirik, Gunnar, Halla, Orm,
Hild, Knut, Bersi) each have a home scene, a personality, and lines for
greeting, taunting, worrying, losing and winning in both languages.

**Bosses** have a health bar. Every capture by the player hurts them
(more with strength) and they visibly crack, tear and dim. Boss levels
open with a film; beating a boss plays a victory film, and level 40 the
ending.

### Stats

| Stat | Gained per win | Effect |
|---|---|---|
| XP | 50 + 10 × level (×2 for bosses, × difficulty) | rank: thrall, karl, drengr, housecarl, hersir, jarl, king, einherji, legend of the North |
| Stamina | +2 (+5 for bosses) | shields per run: 3 + (stamina − 10) / 20, at most 6; undos per level: 1 + stamina / 25 |
| Strength | +2 (+5 for bosses) | hints per level: 1 + strength / 25; damage to bosses: 1 + (strength − 10) / 30 |

### Score

A won level is worth

    round(mult × ((200 + 40 × level) × (boss ? 2 : 1)
                  + 150 × share of own pieces left
                  + 4 × max(0, 60 − own moves)
                  + 15 × min(20, captures)
                  + 25 × shields left))

with `mult` 0.5, 0.75, 1, 1.5, 2, 3 from Super Easy to Insane. The server
cannot replay a run, so it accepts only scores that the formula allows for
the levels claimed (`internal/scores`).

### Difficulty

The computer player is an alpha-beta search; difficulty sets its depth,
its time budget, random noise on the scores and an occasional deliberate
blunder. In the campaign the strength rises with the level and bosses get
a bonus, so every difficulty has a curve:

| Difficulty | Search |
|---|---|
| Super Easy | 1 ply, big noise, frequent blunders |
| Easy | 1 ply, noise, occasional blunders |
| Normal | 2 plies, small noise |
| Hard | 3 plies |
| Super Hard | 4 plies |
| Insane | up to 6 plies, no mistakes |

## 5. Art direction

Viking age Scandinavia, 800–1050: round shields, spangenhelms (no horned
helmets), mail, tablet-weave trims, tortoise brooches, longships with
dragon stems, turf-roofed longhouses, rune stones with snake bands.
Family friendly: captured pieces topple and fade, nobody bleeds.

- **Characters** are layered vector illustrations with rim light, fur and
  braid strokes, mail patterns and per-mood faces, animated every frame
  (breathing, blinking, gaze, lip flap, cloaks, beards, actions).
- **Scenes**: longship at sea, village, raid landing, tent camp, Iceland,
  fjord, mead hall, Valhalla, each in six moods (day, dusk, night, storm,
  boss, Ragnarök).
- **Pieces are characters too**: raiders, housecarls and the crowned king
  as living figurines that idle, walk square by square, strike and fall.
- **2D and 3D**: a carved board drawn on canvas, or a Three.js board with
  modelled figurines, soft shadows and camera presets.
- **Themes**: oak & bone, rune stone, walrus ivory & jet, amber & silver,
  iron & bronze, frost & obsidian, with player-chosen colours.
- **Music**: a procedural composer with a Norse style per scene (lyre,
  bowed tagelharpa, bone flute, lur horns, frame drums, choir), a
  different song for each of the 40 levels, heavier for bosses.

## 6. Accessibility

Keyboard play everywhere (all keys remappable), gamepads, large touch
targets, a UI scale for TVs, a high-contrast menu style, reduced motion
(also from the OS setting), optional move markers and coordinates, and
text in two languages, switchable from the title screen with the flags.
