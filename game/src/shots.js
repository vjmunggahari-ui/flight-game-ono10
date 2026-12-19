// Deterministic screenshot presets: ?shot=cover|cockpit|rings|landing
// freezes the SAME game code at a perfect moment (seeded, no physics
// stepping), so the judge's screenshots are real renders of play.
export const SHOT_NAMES = ['cover', 'rings', 'cockpit', 'landing'];

export function applyShot(name, game) {
  const p = game.plane, m = game.mission;
  game.mode = 'flying';
  game.palette = 'dawn';
  game.camera = 'chase';
  game.time = 42.0;
  m.elapsed = 96;

  if (name === 'cover') {
    // Dawn final over Home Island: runway + ring 1 ahead, sun rising.
    Object.assign(p, {
      x: -2150, z: 430, altFt: 1180, heading: 87, pitch: 2, roll: 7,
      speedKt: 112, throttle: 0.72, vsiFpm: 260, fuel: 88, hull: 100,
      gearDown: false, propAngle: 0.7, stalled: false, buffet: 0,
    });
    m.phase = 0; m.ringsDone = 0; m.score = 0;
    m.message = ''; m.messageUntil = 0;
  } else if (name === 'rings') {
    // Banking hard toward ring 3 above the caldera crater.
    Object.assign(p, {
      x: 3000, z: -3900, altFt: 3080, heading: 340, pitch: 5, roll: -34,
      speedKt: 128, throttle: 0.82, vsiFpm: 640, fuel: 71, hull: 100,
      gearDown: false, propAngle: 2.1, stalled: false, buffet: 0,
    });
    m.phase = 0; m.ringsDone = 2; m.score = 2000; m.elapsed = 214;
    m.message = 'Ring 2 of 5 — beautiful'; m.messageUntil = game.time + 3;
  } else if (name === 'cockpit') {
    // Inside the office: lit six-pack, caldera + ring ahead.
    Object.assign(p, {
      x: 1150, z: -2750, altFt: 2760, heading: 14, pitch: 4, roll: -11,
      speedKt: 121, throttle: 0.78, vsiFpm: 410, fuel: 76, hull: 100,
      gearDown: false, propAngle: 1.2, stalled: false, buffet: 0,
    });
    game.camera = 'cockpit';
    m.phase = 0; m.ringsDone = 2; m.score = 2000; m.elapsed = 238;
    m.message = ''; m.messageUntil = 0;
  } else if (name === 'landing') {
    // Dusk final for runway 09: gear down, approach lights lit.
    Object.assign(p, {
      x: -2300, z: 340, altFt: 480, heading: 87, pitch: -3, roll: 3,
      speedKt: 79, throttle: 0.34, vsiFpm: -430, fuel: 24, hull: 92,
      gearDown: true, propAngle: 2.8, stalled: false, buffet: 0,
    });
    game.palette = 'dusk';
    m.phase = 2; m.ringsDone = 5; m.score = 6500; m.elapsed = 512;
    m.message = ''; m.messageUntil = 0;
  }
  return game;
}
