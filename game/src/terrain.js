// The archipelago: island heightfield, runway, dawn rings, harbour —
// and the pseudo-3D renderer (sky, sun, ocean, projected terrain).
import { forwardVec, rightVec, angleDiff } from './flight-model.js';

export const ISLANDS = [
  { name: 'Home Island', x: 0, z: 0, rx: 3100, rz: 1950, peakFt: 430, seed: 3 },
  { name: 'Caldera', x: 2600, z: -5300, rx: 2450, rz: 1950, peakFt: 2150, seed: 7, volcano: true },
  { name: 'Harbour Isle', x: -2700, z: 3900, rx: 1950, rz: 1450, peakFt: 540, seed: 11 },
  { name: 'East Isle', x: 6400, z: -1500, rx: 2250, rz: 1550, peakFt: 920, seed: 5 },
  { name: 'West Isle', x: -6700, z: -2700, rx: 2100, rz: 1500, peakFt: 760, seed: 13 },
  { name: 'South Isle', x: 5000, z: 4400, rx: 2400, rz: 1650, peakFt: 680, seed: 17 },
  { name: 'North Isle', x: -4400, z: -6400, rx: 2300, rz: 1600, peakFt: 1050, seed: 19 },
];
export const RUNWAY = { x0: -950, x1: 950, z: 0, halfWidth: 34, heading: 90, altFt: 32 };
export const RINGS = [
  { x: 2150, z: -950, altFt: 1900 },
  { x: 3400, z: -3350, altFt: 2650 },
  { x: 1950, z: -5650, altFt: 3050 },
  { x: -950, z: -6050, altFt: 2550 },
  { x: -3450, z: -3650, altFt: 2050 },
];
export const HARBOUR = { x: -2350, z: 3350 };

export function terrainHeightFt(x, z) {
  if (Math.abs(x) < 1150 && Math.abs(z) < 200) return RUNWAY.altFt; // airfield plateau
  let h = 0;
  for (const isl of ISLANDS) {
    const d = ((x - isl.x) / isl.rx) ** 2 + ((z - isl.z) / isl.rz) ** 2;
    if (d < 1) h = Math.max(h, isl.peakFt * Math.pow(1 - d, 1.35));
  }
  return h;
}
export const isOnRunway = (x, z) => x >= RUNWAY.x0 && x <= RUNWAY.x1 && Math.abs(z - RUNWAY.z) <= RUNWAY.halfWidth;

// Deterministic pseudo-random from an integer seed (stable scenery).
function rand(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

const PALETTES = {
  dawn: {
    skyTop: '#2b3a6b', skyMid: '#7a5f9e', skyLow: '#f2a65a', skyHorizon: '#ffd9a0',
    sun: '#fff3c4', sunGlow: 'rgba(255,190,90,0.55)', seaTop: '#e8906a', seaMid: '#3e6f96', seaDeep: '#1d3f63',
    ridgeFar: '#5b5480', ridgeNear: '#3c3f63', sand: '#e8c98f', grass: '#4d8f4e', grassDark: '#2f6b3c',
    hill: '#3a7a4a', rock: '#6b5a52', cloud: 'rgba(255,230,220,0.85)', cloudShade: 'rgba(190,150,190,0.5)',
  },
  dusk: {
    skyTop: '#1c2347', skyMid: '#5c4470', skyLow: '#d96f4e', skyHorizon: '#f7b267',
    sun: '#ffe3b3', sunGlow: 'rgba(255,150,80,0.45)', seaTop: '#c97a5e', seaMid: '#2f5578', seaDeep: '#152c49',
    ridgeFar: '#463f66', ridgeNear: '#2e3050', sand: '#d9b47e', grass: '#3f7d46', grassDark: '#265434',
    hill: '#31663e', rock: '#584a46', cloud: 'rgba(255,214,196,0.8)', cloudShade: 'rgba(150,115,160,0.5)',
  },
};

// Camera projection: world point -> screen, or null when behind us.
function makeProjector(view) {
  const p = view.plane;
  const fwd = forwardVec(p), right = rightVec(p);
  const focal = view.w * 0.72;
  const horizon = view.h * 0.44 + p.pitch * 7;
  const camAltFt = p.altFt + 26;
  const toCam = (x, z, altFt) => {
    const dx = x - p.x, dz = z - p.z;
    return { right: dx * right.x + dz * right.z, fwd: dx * fwd.x + dz * fwd.z, altFt };
  };
  const projectCam = (c) => ({
    x: view.w / 2 + (c.right / c.fwd) * focal,
    y: horizon + ((camAltFt - c.altFt) / 3.28084 / c.fwd) * focal,
    fwd: c.fwd,
  });
  const project = (x, z, altFt) => {
    const c = toCam(x, z, altFt);
    return c.fwd < 24 ? null : projectCam(c);
  };
  // Polygon clipped against the near plane in camera space, then projected.
  const projectPolygon = (points) => {
    let poly = points.map((pt) => toCam(pt.x, pt.z, pt.altFt));
    const clipped = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const aIn = a.fwd >= 40, bIn = b.fwd >= 40;
      if (aIn) clipped.push(a);
      if (aIn !== bIn) {
        const t = (40 - a.fwd) / (b.fwd - a.fwd);
        clipped.push({
          right: a.right + (b.right - a.right) * t,
          fwd: 40,
          altFt: a.altFt + (b.altFt - a.altFt) * t,
        });
      }
    }
    poly = clipped;
    return poly.length < 3 ? null : poly.map(projectCam);
  };
  return { project, projectPolygon, horizon, focal };
}

function islandOutline(isl, scale, altFt) {
  const pts = [];
  const n = 42;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wobble = 1 + (rand(isl.seed * 100 + i) - 0.5) * 0.16 + Math.sin(a * 3 + isl.seed) * 0.05;
    pts.push({
      x: isl.x + Math.cos(a) * isl.rx * scale * wobble,
      z: isl.z + Math.sin(a) * isl.rz * scale * wobble,
      altFt,
    });
  }
  return pts;
}

function fillPoly(ctx, pts, style) {
  if (!pts) return;
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawSkyAndSea(ctx, view, proj, pal) {
  const { w, h, plane, time } = view;
  const horizon = proj.horizon;
  const sky = ctx.createLinearGradient(0, -h * 0.4, 0, horizon + 4);
  sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.45, pal.skyMid);
  sky.addColorStop(0.8, pal.skyLow); sky.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(-w * 0.5, -h * 0.6, w * 2, horizon + h * 0.6 + 4);

  // Sun disc + glow + god-ray bands, placed by relative bearing.
  const sunAz = view.palette === 'dusk' ? 262 : 97;
  const sunDx = angleDiff(sunAz, plane.heading) * (w / 62);
  const sunX = w / 2 + sunDx;
  const sunY = horizon - (view.palette === 'dusk' ? 34 : 92);
  if (Math.abs(sunDx) < w) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 340);
    glow.addColorStop(0, pal.sunGlow); glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 340, sunY - 340, 680, 680);
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#ffe9bb';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + i * 190 - 42, horizon + 6);
      ctx.lineTo(sunX + i * 190 + 42, horizon + 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fillStyle = pal.sun; ctx.fill();
    ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,240,200,0.65)'; ctx.lineWidth = 3; ctx.stroke();
  }

  // Distant mountain ridges, parallaxed by heading, rim-lit at dawn.
  for (const [base, amp, color, speed] of [
    [horizon + 2, 92, pal.ridgeFar, 5.2],
    [horizon + 8, 56, pal.ridgeNear, 9.5],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, base + 30);
    for (let sx = -w * 0.5; sx <= w * 1.5; sx += 26) {
      const u = (sx + plane.heading * speed) / 130;
      const peak = Math.abs(Math.sin(u * 1.7)) * 0.65 + Math.abs(Math.sin(u * 4.3 + 2)) * 0.35;
      ctx.lineTo(sx, base - peak * amp);
    }
    ctx.lineTo(w * 1.5, base + 30);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,130,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  }

  // Ocean below the horizon with a glitter path under the sun.
  const sea = ctx.createLinearGradient(0, horizon, 0, h * 1.35);
  sea.addColorStop(0, pal.seaTop); sea.addColorStop(0.16, pal.seaMid); sea.addColorStop(1, pal.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(-w * 0.5, horizon, w * 2, h * 1.4);
  ctx.save();
  for (let row = 0; row < 46; row++) {
    const y = horizon + 6 + row * row * 0.42;
    if (y > h * 1.25) break;
    const spread = 26 + row * 7;
    for (let k = 0; k < 7; k++) {
      const r = rand(row * 31 + k * 7 + Math.floor(time * 2));
      const x = sunX + (r - 0.5) * 2 * spread;
      ctx.globalAlpha = 0.16 + r * 0.4;
      ctx.fillStyle = '#ffdca8';
      ctx.fillRect(x, y, 8 + r * 26, 2);
    }
    // General wave sparkle away from the sun path.
    for (let k = 0; k < 5; k++) {
      const r = rand(row * 57 + k * 13 + Math.floor(time * 1.5));
      ctx.globalAlpha = 0.05 + r * 0.12;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(-w * 0.4 + r * w * 1.8, y + 3, 14 + r * 30, 1.6);
    }
  }
  ctx.restore();
}

function drawIslands(ctx, view, proj, pal) {
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - view.plane.x, b.z - view.plane.z) - Math.hypot(a.x - view.plane.x, a.z - view.plane.z));
  for (const isl of sorted) {
    const dist = Math.hypot(isl.x - view.plane.x, isl.z - view.plane.z);
    if (dist > 26000) continue;
    // Concentric contour rings read as a raised, modelled island.
    fillPoly(ctx, proj.projectPolygon(islandOutline(isl, 1.05, 0)), pal.sand);
    fillPoly(ctx, proj.projectPolygon(islandOutline(isl, 0.97, isl.peakFt * 0.10)), pal.grass);
    fillPoly(ctx, proj.projectPolygon(islandOutline(isl, 0.72, isl.peakFt * 0.42)), pal.hill);
    fillPoly(ctx, proj.projectPolygon(islandOutline(isl, 0.46, isl.peakFt * 0.74)),
      isl.volcano ? pal.rock : pal.grassDark);
    fillPoly(ctx, proj.projectPolygon(islandOutline(isl, 0.24, isl.peakFt)), isl.volcano ? '#4c3f3d' : pal.hill);
    if (isl.volcano) {
      const crater = proj.project(isl.x, isl.z, isl.peakFt + 30);
      if (crater && crater.fwd > 300) {
        const r = Math.max(3, (340 / crater.fwd) * proj.focal * 0.28);
        ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ff7a33'; ctx.shadowColor = '#ff8c42'; ctx.shadowBlur = 24; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r * 0.55, r * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffc46b'; ctx.fill();
      }
    }
    // Village lights + trees speckle on the home island.
    if (isl.name === 'Home Island') {
      for (let i = 0; i < 90; i++) {
        const a = rand(i * 3 + 1) * Math.PI * 2, rr = 0.25 + rand(i * 5 + 2) * 0.68;
        const x = isl.x + Math.cos(a) * isl.rx * rr, z = isl.z + Math.sin(a) * isl.rz * rr;
        if (Math.abs(z) < 150 && Math.abs(x) < 1200) continue;
        const pt = proj.project(x, z, terrainHeightFt(x, z) + 24);
        if (!pt || pt.fwd < 120 || pt.fwd > 9000) continue;
        const s = Math.max(1.4, 900 / pt.fwd);
        ctx.fillStyle = i % 5 === 0 ? '#ffd98a' : 'rgba(24,74,38,0.9)';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, s, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawRunway(ctx, view, proj, pal) {
  const { x0, x1, z, halfWidth, altFt } = RUNWAY;
  const strip = [
    { x: x0, z: z - halfWidth, altFt }, { x: x1, z: z - halfWidth, altFt },
    { x: x1, z: z + halfWidth, altFt }, { x: x0, z: z + halfWidth, altFt },
  ];
  fillPoly(ctx, proj.projectPolygon(strip), '#33383f');
  // Threshold piano keys + centreline dashes.
  ctx.fillStyle = '#f4f6f8';
  for (const endX of [x0 + 26, x1 - 26]) {
    for (let i = -2; i <= 2; i++) {
      const bar = [
        { x: endX - 34, z: z + i * 12 - 3.4, altFt: altFt + 2 },
        { x: endX + 34, z: z + i * 12 - 3.4, altFt: altFt + 2 },
        { x: endX + 34, z: z + i * 12 + 3.4, altFt: altFt + 2 },
        { x: endX - 34, z: z + i * 12 + 3.4, altFt: altFt + 2 },
      ];
      fillPoly(ctx, proj.projectPolygon(bar), '#f4f6f8');
    }
  }
  for (let x = x0 + 130; x < x1 - 90; x += 150) {
    const dash = [
      { x, z: z - 2.2, altFt: altFt + 2 }, { x: x + 72, z: z - 2.2, altFt: altFt + 2 },
      { x: x + 72, z: z + 2.2, altFt: altFt + 2 }, { x, z: z + 2.2, altFt: altFt + 2 },
    ];
    fillPoly(ctx, proj.projectPolygon(dash), '#ffffff');
  }
  // Edge + approach lights: amber jewels guiding the final.
  const light = (x, lz, color, r = 3.2) => {
    const pt = proj.project(x, lz, altFt + 9);
    if (!pt || pt.fwd > 12000) return;
    const s = Math.max(1.1, Math.min(5, (r / Math.max(60, pt.fwd)) * proj.focal * 0.16));
    ctx.beginPath(); ctx.arc(pt.x, pt.y, s, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0;
  };
  for (let x = x0; x <= x1; x += 158) { light(x, z - halfWidth - 7, '#ffb84d'); light(x, z + halfWidth + 7, '#ffb84d'); }
  for (let i = 1; i <= 6; i++) light(x0 - i * 150, z, '#e8f4ff', 3.8); // approach centreline
  for (let i = 0; i < 4; i++) light(x0 + 120, z - halfWidth - 26 - i * 4, i < 2 ? '#ff5a4d' : '#ffffff', 3.4); // PAPI
  // Hangars + tower beside the strip.
  for (const [hx, hz, hw, hh, color] of [[-260, -320, 190, 80, '#8a5a44'], [180, -340, 230, 92, '#6e7f8c'], [620, -310, 150, 68, '#97714f']]) {
    // Front wall as a true projected quad, plus a pitched roof quad.
    const wall = proj.projectPolygon([
      { x: hx - hw / 2, z: hz, altFt: 40 }, { x: hx + hw / 2, z: hz, altFt: 40 },
      { x: hx + hw / 2, z: hz, altFt: 40 + hh }, { x: hx - hw / 2, z: hz, altFt: 40 + hh },
    ]);
    fillPoly(ctx, wall, color);
    const roof = proj.projectPolygon([
      { x: hx - hw / 2 - 14, z: hz + 10, altFt: 40 + hh }, { x: hx + hw / 2 + 14, z: hz + 10, altFt: 40 + hh },
      { x: hx, z: hz - 70, altFt: 40 + hh + 46 },
    ]);
    fillPoly(ctx, roof, '#4c3a34');
    const door = proj.project(hx, hz, 40 + hh * 0.42);
    if (door) {
      ctx.fillStyle = 'rgba(255,226,168,0.9)';
      const ds = Math.max(1.6, 2600 / door.fwd);
      ctx.fillRect(door.x - ds, door.y - ds * 1.4, ds * 2, ds * 2.8);
    }
  }
  const towerTop = proj.project(-560, -330, 620);
  const towerBase = proj.project(-560, -330, 60);
  if (towerTop && towerBase) {
    ctx.strokeStyle = '#d8dee6'; ctx.lineWidth = Math.max(2, 2600 / towerBase.fwd);
    ctx.beginPath(); ctx.moveTo(towerBase.x, towerBase.y); ctx.lineTo(towerTop.x, towerTop.y); ctx.stroke();
    ctx.fillStyle = '#ffe2a8'; ctx.shadowColor = '#ffcf7a'; ctx.shadowBlur = 16;
    const s = Math.max(3, 5200 / towerTop.fwd);
    ctx.fillRect(towerTop.x - s, towerTop.y - s * 0.7, s * 2, s * 1.1);
    ctx.shadowBlur = 0;
  }
}

function drawRingsAndBeacon(ctx, view, proj) {
  const m = view.mission;
  RINGS.forEach((ring, i) => {
    if (m && i < m.ringsDone) return;
    const pt = proj.project(ring.x, ring.z, ring.altFt);
    if (!pt || pt.fwd > 16000) return;
    const isNext = !m || i === m.ringsDone;
    const r = Math.max(7, (150 / pt.fwd) * proj.focal);
    const pulse = 1 + Math.sin(view.time * 3.2) * 0.035;
    ctx.save();
    ctx.strokeStyle = isNext ? '#ffd34d' : 'rgba(110,220,255,0.75)';
    ctx.lineWidth = Math.max(2.4, r * 0.075);
    ctx.shadowColor = isNext ? '#ffb52e' : '#4dc9ff';
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, r * 0.028);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r * 0.9, r * 0.83, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (r > 26) {
      ctx.fillStyle = isNext ? '#ffe9a8' : 'rgba(190,235,255,0.9)';
      ctx.font = `bold ${Math.max(12, Math.min(21, r * 0.2))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`RING ${i + 1}`, pt.x, pt.y - r - 12);
    }
  });
  if (m && m.phase === 1) {
    const pt = proj.project(HARBOUR.x, HARBOUR.z, 60);
    if (pt) {
      const beamH = Math.max(50, (900 / pt.fwd) * proj.focal * 0.22);
      const grad = ctx.createLinearGradient(0, pt.y - beamH, 0, pt.y);
      grad.addColorStop(0, 'rgba(120,255,190,0)');
      grad.addColorStop(1, 'rgba(120,255,190,0.75)');
      ctx.fillStyle = grad;
      ctx.fillRect(pt.x - 5, pt.y - beamH, 10, beamH);
      const rr = 26 + Math.sin(view.time * 4) * 7;
      ctx.strokeStyle = '#7dffbe'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y, rr * 1.9, rr * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#d8ffe9'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('HARBOUR — LOW PASS', pt.x, pt.y - beamH - 10);
    }
  }
}

function drawCloudsAndBirds(ctx, view, proj, pal) {
  const p = view.plane;
  for (let i = 0; i < 46; i++) {
    const cx = (rand(i * 7 + 1) - 0.5) * 24000;
    const cz = (rand(i * 11 + 2) - 0.5) * 24000;
    const alt = 2500 + rand(i * 13 + 3) * 1900;
    const drift = view.time * 14;
    const pt = proj.project(cx + drift % 600, cz, alt);
    if (!pt || pt.fwd < 2600 || pt.fwd > 20000) continue;
    const s = Math.min(150, (300 / pt.fwd) * proj.focal * (0.7 + rand(i * 17) * 0.8));
    if (s < 14) continue;
    ctx.save();
    for (const [ox, oy, rr, style] of [
      [0, 0, 1, pal.cloud], [-0.75, 0.14, 0.68, pal.cloud], [0.78, 0.12, 0.72, pal.cloud],
      [-0.3, -0.3, 0.62, pal.cloud], [0.35, -0.26, 0.58, pal.cloud], [0, 0.3, 0.9, pal.cloudShade],
    ]) {
      ctx.beginPath();
      ctx.ellipse(pt.x + ox * s, pt.y + oy * s * 0.42, s * rr, s * rr * 0.36, 0, 0, Math.PI * 2);
      ctx.fillStyle = style; ctx.fill();
    }
    ctx.restore();
  }
  // A skein of dawn birds crossing the frame.
  ctx.strokeStyle = 'rgba(30,32,52,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = ((view.time * 26 + i * 67) % (view.w + 300)) - 150;
    const by = view.h * 0.24 + Math.sin(view.time * 1.4 + i) * 14 + (i % 3) * 17;
    const flap = Math.sin(view.time * 7 + i * 1.3) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }
  void p;
}

// Full world render. Caller applies the bank rotation around screen centre.
export function drawWorld(ctx, view) {
  const pal = PALETTES[view.palette] || PALETTES.dawn;
  const proj = makeProjector(view);
  drawSkyAndSea(ctx, view, proj, pal);
  drawIslands(ctx, view, proj, pal);
  drawRunway(ctx, view, proj, pal);
  drawCloudsAndBirds(ctx, view, proj, pal);
  drawRingsAndBeacon(ctx, view, proj);
  return proj;
}
