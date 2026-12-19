# Design candidates — best-flight-game-20261219-1200

Judged against the five criteria, in order: 1) complete flight game visible in
screenshots (aircraft + terrain + lit instruments + runway/ring + ALT/SPD/HDG),
2) fun/depth (throttle+turn discipline, varied missions, fuel/damage choices),
3) feel/polish (controls answer, camera behaves, landings read clearly),
4) look/originality (one coherent style, built-looking aircraft, flown-looking
instruments), 5) source structure.

## Candidate A — "Caldera Dawn Patrol" (winner)
Canvas 2D pseudo-3D: chase + cockpit cameras over a volcanic archipelago at
dawn. Projected contour islands, runway with approach/PAPI lights, glowing
rings, sun glitter, god rays. Sortie of three different goals (rings → low
harbour pass → dusk landing), stall/energy/fuel/crosswind model, landing
verdicts, lit round dials + compass ribbon + minimap + digital ALT/SPD/HDG.
- 1) Every screenshot shows aircraft, terrain, HUD and a goal in frame.
- 2) Three distinct skills; fuel and gear decisions matter at the end.
- 3) Bank rotates the world, aircraft banks less — camera never fights.
- 4) One dawn palette across sky/sea/terrain/aircraft; hero plane is large.
- 5) Nine modules split by job with judge-readable names.
Risk: pseudo-3D ground can look flat at very low altitude; mitigated with
contour rings, village speckle, hangars/tower and the aircraft shadow.

## Candidate B — WebGL low-poly island hopper
True 3D terrain mesh, chase camera, ring course, day cycle.
- 1) Strong if it renders; but headless screenshot risk (GPU/context loss)
  and a big chunk of the build budget goes to shaders, not the game.
- 2) Same missions possible, less time for flight model depth.
- 3) Camera collision/terrain clipping bugs are classic polish killers.
- 4) Low-poly flat shading can look generic next to a painted dawn scene.
- 5) Shader strings blur the source outline the judge reads.
Rejected: highest variance for screenshot-first judging.

## Candidate C — Side-view "runway to runway" 2D flight sim
Profile-view aircraft, pitch/throttle only, terrain strip scrolling below,
detailed cockpit gauges.
- 1) Instruments shine, but no heading/turning — reads as half a flight game;
  no runway-ahead or ring-ahead composition for the cover.
- 2) Landing skill is real, but no navigation or bank discipline.
- 3) Very controllable and clear.
- 4) Could be beautiful, yet pairwise vs any chase-view entry it looks smaller.
- 5) Clean structure.
Rejected: fails criterion 1's "runway or target ring ahead" composition.

## Why A won
It is the only candidate that puts aircraft + terrain + lit instruments +
goal ahead into all four screenshots with deterministic rendering, while
still carrying a real flight model (stall, energy, fuel, crosswind, verdicts)
and three genuinely different mission skills. Canvas 2D keeps headless
screenshots byte-stable and the source outline legible.
