// Sortie structure: thread the dawn rings, make a low supply pass over
// the harbour beacon, then land on runway 09 before the fuel runs dry.
import { RINGS, HARBOUR } from './terrain.js';

export function createMission() {
  return {
    phase: 0, // 0 rings, 1 harbour pass, 2 land, 3 complete
    ringsDone: 0,
    score: 0,
    elapsed: 0,
    message: '',
    messageUntil: 0,
    prevRingDist: null,
  };
}

export function objectiveText(m) {
  if (m.phase === 0) return `OBJECTIVE 1/3 · Thread the dawn rings  ${m.ringsDone} / ${RINGS.length}`;
  if (m.phase === 1) return 'OBJECTIVE 2/3 · Low pass over harbour beacon (<400 ft)';
  if (m.phase === 2) return 'OBJECTIVE 3/3 · Land on runway 09 — gear down (G)';
  return 'SORTIE COMPLETE';
}

// Distance in metres to the current objective point, for the HUD arrow.
export function objectivePoint(m) {
  if (m.phase === 0) { const r = RINGS[m.ringsDone]; return { x: r.x, z: r.z, altFt: r.altFt, label: `RING ${m.ringsDone + 1}` }; }
  if (m.phase === 1) return { x: HARBOUR.x, z: HARBOUR.z, altFt: 300, label: 'HARBOUR' };
  return { x: 0, z: 0, altFt: 60, label: 'RWY 09' };
}

// Returns an event string ('ring' | 'phase' | null) for sound/score hooks.
export function updateMission(m, plane, dt, time) {
  if (m.phase >= 3 || plane.crashed) return null;
  m.elapsed += dt;
  let event = null;

  if (m.phase === 0) {
    const ring = RINGS[m.ringsDone];
    const dx = plane.x - ring.x, dz = plane.z - ring.z;
    const dist = Math.hypot(dx, dz);
    const altOk = Math.abs(plane.altFt - ring.altFt) < 330;
    // Count the pass when we cross from outside to inside the hoop.
    if (dist < 190 && altOk && (m.prevRingDist === null || m.prevRingDist >= 190)) {
      m.ringsDone += 1;
      m.score += 1000;
      event = 'ring';
      if (m.ringsDone >= RINGS.length) {
        m.phase = 1;
        m.message = 'All rings threaded — supplies to the harbour!';
        event = 'phase';
      } else {
        m.message = `Ring ${m.ringsDone} of ${RINGS.length} — beautiful`;
      }
      m.messageUntil = time + 3.2;
    }
    m.prevRingDist = dist;
  } else if (m.phase === 1) {
    const dist = Math.hypot(plane.x - HARBOUR.x, plane.z - HARBOUR.z);
    if (dist < 320 && plane.altFt < 430 && !plane.onGround) {
      m.phase = 2;
      m.score += 1500;
      m.message = 'Supplies away! Now bring her home to runway 09';
      m.messageUntil = time + 3.6;
      event = 'phase';
    }
  } else if (m.phase === 2 && plane.landed) {
    m.phase = 3;
    const fuelBonus = Math.round(plane.fuel) * 12;
    const hullBonus = Math.round(plane.hull) * 8;
    const smoothBonus = plane.touchdownSink > -240 ? 800 : plane.touchdownSink > -520 ? 350 : 0;
    m.score += 2000 + fuelBonus + hullBonus + smoothBonus;
    m.bonusLines = [
      `Landing on runway 09 ......... 2000`,
      `Fuel remaining ${Math.round(plane.fuel)}% ......... ${fuelBonus}`,
      `Airframe intact ${Math.round(plane.hull)}% ....... ${hullBonus}`,
      `Touchdown ${plane.touchdownSink} fpm at ${plane.touchdownKt} kt ... ${smoothBonus}`,
    ];
    event = 'phase';
  }
  return event;
}

export function debriefLines(m, plane) {
  const mins = Math.floor(m.elapsed / 60);
  const secs = Math.floor(m.elapsed % 60).toString().padStart(2, '0');
  if (plane.crashed) {
    return [
      plane.verdict,
      `Rings threaded: ${m.ringsDone} of ${RINGS.length}`,
      `Sortie time ${mins}:${secs} · Score ${m.score}`,
      'The patrol boat will fish you out. Fly again?',
    ];
  }
  return [
    plane.verdict,
    ...(m.bonusLines || []),
    `Sortie time ${mins}:${secs}`,
    `TOTAL SCORE  ${m.score}`,
  ];
}
