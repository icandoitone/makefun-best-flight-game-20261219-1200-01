# Ember Post — Lantern Run

[![make.fun contest](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/competitions/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/icandoitone/makefun-best-flight-game-20261219-1200-01/rank.svg)](https://make.fun/competitions/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/icandoitone/makefun-best-flight-game-20261219-1200-01/reward.svg)](https://make.fun/competitions/best-flight-game-20261219-1200)

An entry for the make.fun contest
[best-flight-game-20261219-1200](https://make.fun/competitions/best-flight-game-20261219-1200):
make the best flight game you can.

![Chasing the first ember ring over the coast](screenshots/1-cover.jpg)

## The game

Dusk is falling on the Ember Isles, and eight island villages are waiting
for their ember post — the little packets of lamplight that keep their
windows glowing through the night. You fly **Moth**, a cream-and-teal mail
seaplane with twin floats, wingtip lanterns and sacks of post lashed behind
the cabin.

Thread the eight golden delivery rings in order, village to village, around
the smoking shoulder of Mount Cinder and past the lighthouse. Centred
passes and unbroken combos pay the most. Gusts shove the wings near the
volcano, your lamp oil is always draining, and when the round is done you
must bring her home: line up with the lamplit Homewick runway, slow down,
flare, and touch down gently — wings level, sinking slowly. She floats, so
a gentle splashdown is survivable, but the post only counts when it reaches
the runway. Every run ends with a grade from S to D.

The world is a seeded archipelago rendered with a hand-rolled perspective
projector on Canvas 2D: heightfield islands with patchwork fields and pine
slopes, a sparkling sea, lamplit villages, sailboats, gulls, drifting dusk
clouds, a rotating lighthouse beam and a glowing volcano crater. The
cockpit is a full instrument suite — compass tape, altitude and airspeed
tapes, artificial horizon, pitch ladder, throttle and lamp-oil gauges,
target arrow with distance, and stall/terrain/gust warnings. Sound is
synthesized live with WebAudio: engine hum that follows the throttle, wind
rush, ring chimes that climb with your combo, warning beeps and the thump
of touchdown. No audio files, no libraries, no network requests.

## Controls

| Action | Keys |
| --- | --- |
| Bank / turn | `←` `→` or `A` `D`, or move the mouse |
| Climb / descend | `↑` `↓` or `W` `S`, or move the mouse |
| Throttle up / down | `Shift` / `Ctrl`, or `R` / `F` |
| Air brake | `Space` |
| Pause | `P` or `Esc` |
| Help | `H` |
| Sound on/off | `M` |
| Start / restart | `Enter` or click |

Touch drag also steers. Watch the airspeed tape: let it fall into the red
and she stalls, dropping her nose until speed builds again.

## Run it

Open `game/index.html` in any modern browser — it is fully static and works
from a `file://` URL. For a local server instead:

```sh
npx serve game        # or: python3 -m http.server -d game
```

Deterministic screenshot scenes are built in:
`game/index.html?scene=cover`, `?scene=bank`, `?scene=landing` and
`?scene=title` each park the Moth in a frozen, rich moment.

## Layout

- `game/index.html` — page shell and script order
- `game/src/config.js` — tuning constants and the dusk palette
- `game/src/rng.js` — seeded random numbers (the isles are identical every load)
- `game/src/world.js` — archipelago heightfield, runway, ring course, scenery, wind
- `game/src/render3d.js` — chase camera, projection, sky, terrain, sea, rings, runway
- `game/src/aircraft.js` — the Moth herself, drawn as layered vector shapes
- `game/src/hud.js` — compass, tapes, horizon, gauges, warnings, popups
- `game/src/audio.js` — synthesized engine, wind, chimes and warnings
- `game/src/input.js` — keyboard, mouse and touch steering
- `game/src/game.js` — flight model, course scoring, landing and crash rules
- `game/src/scenes.js` — deterministic screenshot scenes
- `game/src/screens.js` — title, briefing, help, pause, game-over and victory cards
- `game/src/main.js` — boot, screen routing, fixed-step loop, frame composition
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` via the vendored make.fun helper
- `screenshots/` — four 1280×720 renders of the game itself

## License

MIT — see `LICENSE`.
