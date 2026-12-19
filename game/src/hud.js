// Heads-up display: compass ribbon, objective banner, minimap, lit
// round dials with needles, digital ALT/SPD/HDG, bars and warnings.
import { ISLANDS, RINGS, HARBOUR, RUNWAY } from './terrain.js';
import { objectiveText, objectivePoint } from './missions.js';
import { angleDiff } from './flight-model.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n) => Math.round(n).toLocaleString('en-US');

// One lit round instrument: bezel, tick ring, needle, label + value.
export function drawDial(ctx, cx, cy, r, label, unit, value, min, max, ticks) {
  const bezel = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r);
  bezel.addColorStop(0, '#3a4152'); bezel.addColorStop(0.8, '#141821'); bezel.addColorStop(1, '#05070b');
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bezel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r * 0.9);
  face.addColorStop(0, '#1d2735'); face.addColorStop(1, '#0a0f16');
  ctx.fillStyle = face; ctx.fill();

  const angleFor = (v) => Math.PI * 0.75 + ((clamp(v, min, max) - min) / (max - min)) * Math.PI * 1.5;
  ctx.fillStyle = '#ffd9a0'; ctx.strokeStyle = '#ffd9a0';
  ctx.font = `bold ${Math.max(9, r * 0.2)}px Georgia, serif`; ctx.textAlign = 'center';
  for (const t of ticks) {
    const a = angleFor(t);
    const x1 = cx + Math.cos(a) * r * 0.68, y1 = cy + Math.sin(a) * r * 0.68;
    const x2 = cx + Math.cos(a) * r * 0.82, y2 = cy + Math.sin(a) * r * 0.82;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const labelText = Math.abs(t) >= 1000 ? `${t / 1000}k` : `${t}`;
    ctx.fillText(labelText, cx + Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52 + 4);
  }
  // Minor ticks.
  ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(255,217,160,0.55)';
  for (let i = 0; i <= 20; i++) {
    const v = min + (max - min) * (i / 20);
    const a = angleFor(v);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
    ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    ctx.stroke();
  }
  // Needle + hub.
  const na = angleFor(value);
  ctx.strokeStyle = '#ffb52e'; ctx.lineWidth = Math.max(2.4, r * 0.055); ctx.lineCap = 'round';
  ctx.shadowColor = '#ffb52e'; ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * r * 0.16, cy - Math.sin(na) * r * 0.16);
  ctx.lineTo(cx + Math.cos(na) * r * 0.76, cy + Math.sin(na) * r * 0.76);
  ctx.stroke(); ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#e8d9b0'; ctx.fill();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `bold ${Math.max(8, r * 0.155)}px Georgia, serif`;
  ctx.fillText(label, cx, cy + r * 0.40);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `bold ${Math.max(9, r * 0.20)}px Georgia, serif`;
  ctx.fillText(`${fmt(value)} ${unit}`, cx, cy + r * 0.66);
}

function drawArtificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-plane.roll * Math.PI) / 180);
  const pitchPx = plane.pitch * r * 0.045;
  const sky = ctx.createLinearGradient(0, -r, 0, pitchPx);
  sky.addColorStop(0, '#3d7ab5'); sky.addColorStop(1, '#a8d4f0');
  ctx.fillStyle = sky; ctx.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 1.5 + pitchPx);
  const gnd = ctx.createLinearGradient(0, pitchPx, 0, r);
  gnd.addColorStop(0, '#a9763f'); gnd.addColorStop(1, '#5f3d22');
  ctx.fillStyle = gnd; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.5, pitchPx - 1.2, r * 3, 2.4);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,205,140,0.7)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('HORIZON', cx, cy + r + 13);
}

function bar(ctx, x, y, w, label, frac, color, text) {
  ctx.fillStyle = 'rgba(255,233,196,0.92)';
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 62, y - 6, w, 11);
  ctx.fillStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = 6;
  ctx.fillRect(x + 62, y - 6, w * clamp(frac, 0, 1), 11);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,220,170,0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 62, y - 6, w, 11);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(text, x + 68 + w, y + 4);
}

function drawCompass(ctx, view) {
  const { w, plane } = view;
  const cw = 430, cx = w / 2, y = 14;
  ctx.fillStyle = 'rgba(10,14,24,0.84)';
  ctx.beginPath(); ctx.roundRect(cx - cw / 2, y, cw, 40, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  for (let d = 0; d < 360; d += 15) {
    const off = angleDiff(d, plane.heading);
    if (Math.abs(off) > 58) continue;
    const x = cx + off * (cw / 124);
    ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = d % 45 === 0 ? 2.2 : 1.1;
    ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x, y + (d % 45 === 0 ? 24 : 29)); ctx.stroke();
    if (names[d]) {
      ctx.fillStyle = d === 90 ? '#ffd34d' : '#ffe9c4';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillText(names[d], x, y + 19);
    }
  }
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 40); ctx.lineTo(cx + 7, y + 40); ctx.lineTo(cx, y + 30);
  ctx.closePath(); ctx.fill();
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`HDG ${String(Math.round(plane.heading)).padStart(3, '0')}°`, cx, y + 58);
}

function drawMinimap(ctx, view) {
  const { w, plane, mission } = view;
  const mw = 176, mh = 140, x0 = w - mw - 16, y0 = 14;
  ctx.fillStyle = 'rgba(12,26,44,0.78)';
  ctx.beginPath(); ctx.roundRect(x0, y0, mw, mh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
  const px = (wx) => x0 + mw / 2 + (wx / 11800) * (mw / 2);
  const pz = (wz) => y0 + mh / 2 + 8 + (wz / 10500) * (mh / 2);
  for (const isl of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(px(isl.x), pz(isl.z), (isl.rx / 11800) * (mw / 2), (isl.rz / 10500) * (mh / 2), 0, 0, Math.PI * 2);
    ctx.fillStyle = isl.volcano ? '#8a6a52' : '#3f7d46'; ctx.fill();
    ctx.strokeStyle = 'rgba(232,201,143,0.8)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Runway, harbour, rings.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(px(RUNWAY.x0), pz(0)); ctx.lineTo(px(RUNWAY.x1), pz(0)); ctx.stroke();
  ctx.fillStyle = '#7dffbe';
  ctx.beginPath(); ctx.arc(px(HARBOUR.x), pz(HARBOUR.z), 3.4, 0, Math.PI * 2); ctx.fill();
  RINGS.forEach((ring, i) => {
    if (mission && i < mission.ringsDone) return;
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), i === (mission?.ringsDone ?? 0) ? 5 : 3.4, 0, Math.PI * 2);
    ctx.strokeStyle = i === (mission?.ringsDone ?? 0) ? '#ffd34d' : 'rgba(110,220,255,0.85)';
    ctx.lineWidth = 2; ctx.stroke();
  });
  // Aircraft arrow.
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate((plane.heading * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffd34d'; ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 8; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#cfe8ff'; ctx.font = 'bold 9.5px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('CALDERA ARCHIPELAGO', x0 + 8, y0 + 14);
  ctx.fillStyle = '#ffe9c4'; ctx.textAlign = 'right';
  ctx.fillText('N↑', x0 + mw - 7, y0 + 14);
}

function drawObjective(ctx, view) {
  const { plane, mission, time } = view;
  if (!mission) return;
  ctx.fillStyle = 'rgba(10,14,24,0.84)';
  ctx.beginPath(); ctx.roundRect(16, 14, 392, 64, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 14.5px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(objectiveText(mission), 30, 40);
  const mins = Math.floor(mission.elapsed / 60);
  const secs = Math.floor(mission.elapsed % 60).toString().padStart(2, '0');
  ctx.fillStyle = '#eaf4ff'; ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`SCORE ${fmt(mission.score)}    TIME ${mins}:${secs}    ${plane.gearDown ? 'GEAR DOWN' : 'GEAR UP'}`, 30, 64);

  // Bearing arrow + distance to the objective point.
  const target = objectivePoint(mission);
  const dx = target.x - plane.x, dz = target.z - plane.z;
  const dist = Math.hypot(dx, dz);
  const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const rel = angleDiff(bearing, plane.heading);
  const cx = view.w / 2, cy = 104;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rel * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(10, 9); ctx.lineTo(0, 3); ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fillStyle = '#ffd34d'; ctx.shadowColor = '#ffb52e'; ctx.shadowBlur = 12; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`${target.label} ${(dist / 1000).toFixed(1)} km`, cx, cy + 34);

  if (mission.message && time < mission.messageUntil) {
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillStyle = 'rgba(10,14,24,0.55)';
    const tw = ctx.measureText(mission.message).width;
    ctx.beginPath(); ctx.roundRect(view.w / 2 - tw / 2 - 20, view.h * 0.185, tw + 40, 44, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(mission.message, view.w / 2, view.h * 0.185 + 31);
  }
}

function drawWarnings(ctx, view) {
  const { w, h, plane, time } = view;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', '#ff5a4d']);
  else if (plane.speedKt < 68 && !plane.onGround) warnings.push(['LOW SPEED', '#ffb52e']);
  if (plane.fuel < 22 && plane.fuel > 0) warnings.push(['FUEL LOW', '#ffb52e']);
  if (plane.fuel <= 0) warnings.push(['ENGINE STARVED — GLIDE TO RUNWAY 09', '#ff5a4d']);
  if (!plane.gearDown && plane.altFt < 650 && plane.vsiFpm < -250) warnings.push(['GEAR UP — PRESS G', '#ff5a4d']);
  if (plane.hull < 55) warnings.push(['AIRFRAME DAMAGED', '#ff7a33']);
  warnings.slice(0, 2).forEach(([text, color], i) => {
    if (Math.floor(time * 2.4) % 2 === 1 && i === 0) return; // blink
    ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(text).width;
    const y = h * 0.30 + i * 40;
    ctx.fillStyle = 'rgba(30,8,8,0.62)';
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 16, y - 26, tw + 32, 36, 9); ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, y);
  });
}

export function drawHUD(ctx, view) {
  const { w, h, plane } = view;
  drawCompass(ctx, view);
  drawMinimap(ctx, view);
  drawObjective(ctx, view);
  drawWarnings(ctx, view);
  if (view.camera === 'cockpit') return; // dashboard carries the dials

  // Bottom glass instrument panel.
  const panelY = h - 122;
  const grad = ctx.createLinearGradient(0, panelY, 0, h);
  grad.addColorStop(0, 'rgba(16,20,30,0.88)'); grad.addColorStop(1, 'rgba(8,11,18,0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, panelY, w, 122);
  ctx.fillStyle = 'rgba(255,196,120,0.75)';
  ctx.fillRect(0, panelY, w, 2.4);

  drawDial(ctx, 86, panelY + 61, 52, 'AIRSPEED', 'kt', plane.speedKt, 0, 220, [0, 54, 100, 150, 200]);
  drawDial(ctx, 212, panelY + 61, 52, 'ALTITUDE', 'ft', plane.altFt % 1000, 0, 1000, [0, 200, 400, 600, 800]);
  drawArtificialHorizon(ctx, w - 212, panelY + 56, 47, plane);
  drawDial(ctx, w - 86, panelY + 61, 52, 'VERT SPEED', 'fpm', plane.vsiFpm, -2000, 2000, [-2000, -1000, 0, 1000, 2000]);

  // Big digital readouts, centre stage.
  const digits = [
    [`ALT ${fmt(plane.altFt)}`, 'FT'],
    [`SPD ${fmt(plane.speedKt)}`, 'KT'],
    [`HDG ${String(Math.round(plane.heading)).padStart(3, '0')}°`, ''],
  ];
  ctx.textAlign = 'center';
  digits.forEach(([big, unit], i) => {
    const x = w / 2 + (i - 1) * 196;
    ctx.fillStyle = 'rgba(20,32,48,0.9)';
    ctx.beginPath(); ctx.roundRect(x - 88, panelY + 13, 176, 50, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(120,210,255,0.55)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#aee6ff';
    ctx.font = 'bold 29px Georgia, serif';
    ctx.shadowColor = '#4dc9ff'; ctx.shadowBlur = 9;
    ctx.fillText(unit ? `${big} ${unit}` : big, x, panelY + 48);
    ctx.shadowBlur = 0;
  });

  bar(ctx, w / 2 - 338, panelY + 88, 108, 'THROTTLE', plane.throttle, '#ffb52e', `${Math.round(plane.throttle * 100)}%`);
  bar(ctx, w / 2 - 112, panelY + 88, 108, 'FUEL', plane.fuel / 100, plane.fuel < 22 ? '#ff5a4d' : '#38d977', `${Math.round(plane.fuel)}%`);
  bar(ctx, w / 2 + 112, panelY + 88, 92, 'HULL', plane.hull / 100, plane.hull < 55 ? '#ff7a33' : '#4dc9ff', `${Math.round(plane.hull)}%`);
  ctx.fillStyle = 'rgba(220,232,245,0.75)';
  ctx.font = '12.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Shift/Ctrl throttle · Arrows / WASD / mouse steer · Q/E rudder · B brake · G gear · C camera · P pause · R restart · M mute',
    w / 2, panelY + 112);
}
