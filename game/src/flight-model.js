// Flight model: throttle / pitch / bank physics with stall, energy
// bleed in climbs, fuel burn, crosswind gusts, ground contact and a
// landing verdict. Units: position metres (x east, z south), altitude
// feet, speed knots, heading degrees (0 = north, 90 = east).
export const STALL_KT = 54;
const FT_PER_M = 3.28084;

export function createPlane() {
  return {
    x: -2600, z: 650, altFt: 1500, heading: 84, pitch: 2, roll: 6,
    speedKt: 112, throttle: 0.72, vsiFpm: 0, fuel: 100, hull: 100,
    gearDown: false, onGround: false, stalled: false, crashed: false,
    landed: false, verdict: '', touchdownSink: 0, touchdownKt: 0,
    propAngle: 0, buffet: 0,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const headingRad = (p) => (p.heading * Math.PI) / 180;
export function forwardVec(p) { const h = headingRad(p); return { x: Math.sin(h), z: -Math.cos(h) }; }
export function rightVec(p) { const h = headingRad(p); return { x: Math.cos(h), z: Math.sin(h) }; }
export function angleDiff(a, b) { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }

// One physics step. `groundFt` is terrain height under the aircraft,
// `onRunway` whether the contact patch is the runway strip.
export function stepFlight(p, demand, dt, time, groundFt, onRunway) {
  if (p.crashed || p.landed) { p.propAngle += dt * (p.crashed ? 2 : 18); return; }

  // Throttle lever.
  if (demand.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (demand.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;
  p.fuel = Math.max(0, p.fuel - dt * (0.10 + p.throttle * 0.42));

  // Control surfaces answer at every speed, but mushier when slow.
  const authority = clamp(p.speedKt / 95, 0.35, 1.15);
  // Pitch is rate-commanded: set a climb/descent attitude and it holds,
  // with only gentle longitudinal stability easing it back toward level.
  if (demand.pitch) p.pitch += demand.pitch * 27 * authority * dt;
  else p.pitch += (0 - p.pitch) * Math.min(1, dt * 0.12);
  const rollTarget = demand.roll * 58;
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.2 * authority);
  if (!demand.roll) p.roll += (0 - p.roll) * Math.min(1, dt * 1.1); // wings level themselves

  // Stall: below stall speed lift gives up, nose drops, airframe buffets.
  p.stalled = !p.onGround && p.speedKt < STALL_KT;
  if (p.stalled) {
    p.pitch -= dt * 26;
    p.buffet = Math.min(1, p.buffet + dt * 4);
  } else {
    p.buffet = Math.max(0, p.buffet - dt * 3);
  }
  p.pitch = clamp(p.pitch, -26, 24);

  // Energy: throttle drives speed, climbing bleeds it, diving gains it.
  const drag = p.gearDown ? 9 : 0;
  const targetKt = 34 + p.throttle * 148 - p.pitch * 2.35 - Math.abs(p.roll) * 0.16 - drag
    - (demand.brake ? 26 : 0);
  p.speedKt += (targetKt - p.speedKt) * Math.min(1, dt * 0.42);
  p.speedKt = clamp(p.speedKt, 0, 215);

  // Bank turns the nose; rudder yaws it a little on its own.
  const turnRate = Math.tan((p.roll * Math.PI) / 180) * clamp(120 / Math.max(45, p.speedKt), 0.55, 1.7) * 13;
  p.heading = (p.heading + (turnRate + demand.rudder * 4.5) * dt + 360) % 360;

  // Vertical speed from pitch and airspeed; stall adds a heavy sink.
  const climbFpm = Math.sin((p.pitch * Math.PI) / 180) * p.speedKt * 101.3;
  // Ground effect cushions the last feet: it trims sink, never reverses it.
  const cushion = p.altFt - groundFt < 80 && climbFpm < 0 ? Math.min(130, -climbFpm * 0.35) : 0;
  p.vsiFpm = climbFpm - (p.stalled ? 1500 : 0) + cushion;
  p.altFt += (p.vsiFpm / 60) * dt;

  // Move over the ground, with a dawn crosswind gusting from the north.
  const fwd = forwardVec(p);
  const ms = p.speedKt * 0.5144;
  const gust = Math.sin(time * 0.7) * 2.2 + Math.sin(time * 1.9) * 1.1;
  p.x += (fwd.x * ms + gust * 0.35) * dt;
  p.z += (fwd.z * ms - 3.2 - gust * 0.2) * dt;
  p.propAngle += dt * (14 + p.throttle * 46);

  // Ground / water contact.
  p.onGround = false;
  if (p.altFt <= groundFt + 4) {
    p.altFt = groundFt + 4;
    p.onGround = true;
    const sink = p.vsiFpm;
    const aligned = Math.abs(angleDiff(p.heading, 90)) < 28 || Math.abs(angleDiff(p.heading, 270)) < 28;
    if (onRunway && p.gearDown && aligned && sink > -950 && p.speedKt < 118) {
      p.landed = true;
      p.touchdownSink = Math.round(sink);
      p.touchdownKt = Math.round(p.speedKt);
      p.verdict = sink > -240 ? 'Greased it — smooth landing'
        : sink > -520 ? 'Firm touchdown, well held'
        : 'Hard arrival — the gear took it';
      if (sink <= -520) p.hull = Math.max(0, p.hull - 18);
    } else if (sink < -750 || p.speedKt > 135 || Math.abs(p.roll) > 34) {
      p.crashed = true;
      p.hull = 0;
      p.verdict = groundFt <= 2 ? 'Ditched in the sea' : 'Crashed into the island';
    } else {
      // Rough-field rollout: survivable, but the airframe complains.
      p.hull = Math.max(0, p.hull - dt * 9);
      p.speedKt = Math.max(0, p.speedKt - dt * 34);
      if (p.speedKt < 16) {
        p.landed = true;
        p.touchdownSink = Math.round(sink);
        p.touchdownKt = Math.round(p.speedKt);
        p.verdict = onRunway && !p.gearDown ? 'Belly landing — gear was up!'
          : 'Rough-field stop, aircraft bent but whole';
      }
    }
    if (p.vsiFpm < 0) p.vsiFpm = 0;
  }
  // Soft ceiling so the patrol stays over the archipelago.
  if (p.altFt > 9500) { p.altFt = 9500; p.pitch = Math.min(p.pitch, 0); }
  return p;
}

export const altMetres = (p) => p.altFt / FT_PER_M;
