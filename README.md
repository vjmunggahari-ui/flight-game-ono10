# flight-game-ono10

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/vjmunggahari-ui/flight-game-ono10/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/vjmunggahari-ui/flight-game-ono10/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

## Caldera Dawn Patrol

A complete flight game in the browser: one red-and-cream patrol plane over a volcanic island archipelago at dawn. Thread five glowing rings over the caldera, make a low supply pass over the harbour beacon, then land on runway 09 as dusk falls — before the fuel runs dry.

Chase and cockpit cameras share one pseudo-3D world: gradient dawn sky with god rays, sun glitter on the ocean, contour-modelled islands, a smoking crater, lit runway with approach and PAPI lights, drifting clouds and a skein of birds. The instrument panel is flown, not faked — round dials with needles for airspeed, altitude and vertical speed, an artificial horizon, compass ribbon, minimap, and big digital ALT / SPD / HDG readouts.

The flight model has teeth: throttle and pitch trade speed for height, banked turns bleed energy, below 54 kt the wing stalls and the nose drops, a dawn crosswind pushes you off the centreline, fuel burns with throttle, and every touchdown is judged — greased, firm, hard, belly landing or crash — with sink rate and touchdown speed in the debrief.

## How to play

| Control | Action |
|---|---|
| Shift / Ctrl | Throttle up / down |
| Arrow keys or WASD | Pitch and bank |
| Mouse | Steer (offset from centre) |
| Q / E | Rudder |
| B | Air brake |
| G | Landing gear |
| C | Chase / cockpit camera |
| P | Pause |
| R | Restart sortie |
| M | Mute |

**The sortie:** 1) thread the 5 dawn rings, 2) low pass over the harbour beacon below 400 ft, 3) land on runway 09. Score rewards rings, the supply drop, fuel and airframe remaining, and a smooth touchdown. Best score is kept in localStorage. Sound is synthesized live with WebAudio — engine hum tracks throttle, wind tracks airspeed, rings chime, the stall warns.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only, zero network requests, no build step. Source is split by job under `game/src/`: `flight-model.js` (physics, stall, landing verdict), `terrain.js` (archipelago + pseudo-3D renderer), `aircraft.js` (chase plane + cockpit), `hud.js` (dials, compass, minimap), `missions.js` (sortie goals + scoring), `audio.js`, `input.js`, `shots.js` (deterministic screenshot presets), `main.js` (loop + state machine).

<sub>Entered on [make.fun](https://make.fun/?ref=ono10&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
