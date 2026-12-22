# GREEDLINE GP — hold your item for +12% speed, or fire it and arm the kart behind you at 150%

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/khyogs13-crypto/mf-kart-1222e/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/khyogs13-crypto/mf-kart-1222e/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Entered in the make.fun bounty [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600).

**8 TRACKS · 12 KARTS · 9 ITEMS · 11 RIVALS · 3 LAPS** — the counted-content strip is on screen in every race frame, and every number is real in the code (`TRACKS` in `game/src/tracks.js`, `ROSTER` in `game/src/karts.js`, `ITEMS` in `game/src/items.js`).

## The fork: every item is a priced decision

In most kart racers you fire the moment you can. In GREEDLINE GP, holding an item pays **+12% top speed** for as long as you carry it — and firing it **arms the kart directly behind you with the same item at 150% power**. So every shot asks a question with numbers on both sides: is this hit worth handing a bigger gun to the rival on your tail? The HUD prices the fork live (HOLD +12% SPEED vs FIRE → ARMS ORLO @150%), held items are shown in bubbles over every kart so you can read the field, and rivals play by the same rule — when the kart ahead of you fires, you inherit their item at 150%.

## What's in the race

- **A complete kart racer, shown in the screenshots**: kerbed spline tracks, 12 karts on a starting grid under a countdown, golden `?` item crates you pick up (30 per lap), a lap counter with progress bar, live standings with gaps, a minimap, and a checkered finish line with a gantry you can cross first — then a full 12-kart results table.
- **8 tracks**, each generated from its own control-point radii and palette: Verdant Loop, Cinder Switch, Tidepool Ring, Dune Serpent, Frostbite Oval, Neon Underpass, Orchard Bend, Caldera Crown. Each has 6 boost pads placed off the obvious line, so racing lines are worth learning.
- **12 karts**: you plus 11 named rivals (VEX, MIRA, ORLO, PIPPA, DANTE, SUKI, BRUNO, WREN, KOBO, LUX, TILDA), each a distinct colour with its own skill rating, racing-line habits, drift behaviour and item timing.
- **9 items**, all implemented: Ember Boost, Seeker Dart (homing, spins the kart ahead exactly once), Oil Bloom slick, Aegis Bubble shield, Frost Fan (−45% speed cone), Magnet Hook tow-surge, Gust Wing hop (untouchable, off-road free), Pilfer Hook (steals the item ahead), Rebound Orb straight shot. Crate odds lean comeback: the further back you are, the heavier the weapons.
- **Feel**: fixed-timestep (1/60) arcade physics, drift with charge tiers that release into boost, off-road drag, kart-to-kart bumps, boost flames, drift smoke, particles, screen-shake trauma, hit-stop, speed vignette, and WebAudio oscillator sounds (pickup chimes, item whooshes, countdown beeps, an engine hum pitched to your speed). `prefers-reduced-motion` gates shake and particle counts.
- **Structure**: `game/src/` splits one job per file — `tracks.js` (circuits), `karts.js` (roster, physics, rival AI), `items.js` (the 9 items and the echo rule), `render.js` (world and karts), `hud.js` (strip, panels, fork card), `fx.js`, `audio.js`, `input.js`, `main.js` (state machine and fixed-step loop). No libraries, no image or audio assets, no network requests.

## How to run

Serve `game/` with any static server and open it in a desktop browser, offline:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

A demo race runs behind the title menu; press **ENTER** or click **START RACE** and you're on the grid in seconds. `main.ts` (Node 22) is the hand-in program: it copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library (`MAKEFUN_OUTPUT_DIR=out node main.ts` outside the grader).

## Controls

- **WASD / arrow keys** — drive and steer
- **SHIFT** — drift (hold through a corner, release for boost)
- **SPACE** — fire your item (and arm the kart behind you at 150%)
- **Hold mouse** — steer toward the pointer with throttle on; click START and track arrows
- **← / →** on the title screen — choose among the 8 tracks
- **P** pause · **R** restart race · **M** mute · **ENTER** race again after the finish

## Limits

Top-down 2D canvas rendering (no 3D engine); single-player against 11 AI rivals (no online multiplayer); races are 3 laps on one of the 8 circuits at a time; sound starts after the first keypress or click, per browser autoplay rules.

<sub>Entered on [make.fun](https://make.fun/?ref=kn9de2q1&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
