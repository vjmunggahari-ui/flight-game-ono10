// The aircraft itself: a detailed chase-view patrol plane (banking,
// prop blur, nav lights, ailerons) and the lit cockpit dashboard.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Chase view from behind-above. `cx, cy` is the fuselage centre; the
// plane is drawn large because it is the hero of every screenshot.
export function drawChaseAircraft(ctx, view) {
  const { w, h, plane, time } = view;
  const cx = w / 2;
  const cy = h * 0.652 - plane.pitch * 3.2;
  const scale = Math.min(w / 1280, h / 720) * 1.0;
  const rollRad = (plane.roll * Math.PI) / 180;

  // Soft shadow on the ground far below, shrinking with altitude.
  const groundGap = clamp(1 - (plane.altFt - 40) / 4200, 0.12, 0.85);
  ctx.save();
  ctx.globalAlpha = 0.30 * groundGap + 0.06;
  ctx.fillStyle = '#0c1c2c';
  ctx.beginPath();
  ctx.ellipse(cx + plane.roll * 1.6, h * 0.635 + 120 * groundGap + 60,
    240 * groundGap * scale, 34 * groundGap * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rollRad * 0.82);
  ctx.scale(scale, scale * 0.93);
  const buffetX = plane.buffet ? Math.sin(time * 47) * 3.2 * plane.buffet : 0;
  ctx.translate(buffetX, plane.buffet ? Math.cos(time * 53) * 2.4 * plane.buffet : 0);

  const aileron = clamp(plane.roll / 58, -1, 1) * 13;
  const elevator = clamp(plane.pitch / 20, -1, 1) * 8;

  // --- Main wing (behind fuselage), tapered, dawn-lit top surface ---
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, '#7d2e35'); wingGrad.addColorStop(0.28, '#c84b4b');
  wingGrad.addColorStop(0.5, '#e8e2d4'); wingGrad.addColorStop(0.72, '#c84b4b');
  wingGrad.addColorStop(1, '#7d2e35');
  ctx.beginPath();
  ctx.moveTo(-332, 26); ctx.lineTo(-96, -34); ctx.lineTo(96, -34); ctx.lineTo(332, 26);
  ctx.lineTo(318, 52); ctx.lineTo(104, 8); ctx.lineTo(-104, 8); ctx.lineTo(-318, 52);
  ctx.closePath();
  ctx.fillStyle = wingGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(40,16,20,0.65)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Wing panel lines + cream cheatline stripes.
  ctx.strokeStyle = 'rgba(70,26,30,0.5)'; ctx.lineWidth = 1.6;
  for (const sx of [-250, -175, 175, 250]) {
    ctx.beginPath(); ctx.moveTo(sx, sx < 0 ? 2 : 2); ctx.lineTo(sx * 0.96, 34); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,238,200,0.85)';
  ctx.fillRect(-330, 20, 66, 7); ctx.fillRect(264, 20, 66, 7);
  // Ailerons deflect against the bank.
  ctx.fillStyle = '#8f343c';
  ctx.beginPath();
  ctx.moveTo(-316, 52); ctx.lineTo(-196, 30); ctx.lineTo(-196, 44 + aileron); ctx.lineTo(-306, 66 + aileron);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(316, 52); ctx.lineTo(196, 30); ctx.lineTo(196, 44 - aileron); ctx.lineTo(306, 66 - aileron);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Roundels on the wings.
  for (const sx of [-238, 238]) {
    ctx.beginPath(); ctx.ellipse(sx, 12, 30, 13, sx < 0 ? -0.14 : 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#274b73'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx, 12, 19, 8, sx < 0 ? -0.14 : 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#f2ead8'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx, 12, 9, 4, sx < 0 ? -0.14 : 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#d98a2b'; ctx.fill();
  }
  // Nav lights: red port, green starboard, white strobe blink.
  const nav = (x, y, color) => {
    ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 20; ctx.fill(); ctx.shadowBlur = 0;
  };
  nav(-330, 30, '#ff4444');
  nav(330, 30, '#38ff7a');
  if (Math.floor(time * 1.6) % 2 === 0) nav(0, 118, '#ffffff');

  // --- Tailplane + fin (closest to camera, drawn over the wing root) ---
  ctx.beginPath();
  ctx.moveTo(-138, 108); ctx.lineTo(-30, 82); ctx.lineTo(30, 82); ctx.lineTo(138, 108);
  ctx.lineTo(128, 128 + elevator); ctx.lineTo(-128, 128 - elevator);
  ctx.closePath();
  ctx.fillStyle = '#b8434a'; ctx.fill();
  ctx.strokeStyle = 'rgba(40,16,20,0.65)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,238,200,0.85)';
  ctx.fillRect(-136, 104, 44, 6); ctx.fillRect(92, 104, 44, 6);

  // --- Fuselage: tapered body running away to the prop ---
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, '#8f343c'); body.addColorStop(0.3, '#d65a52');
  body.addColorStop(0.52, '#f6e8d2'); body.addColorStop(0.74, '#d65a52');
  body.addColorStop(1, '#8f343c');
  ctx.beginPath();
  ctx.moveTo(0, -168);                       // nose
  ctx.bezierCurveTo(30, -150, 44, -96, 47, -38);
  ctx.bezierCurveTo(49, 22, 40, 84, 24, 122);
  ctx.bezierCurveTo(14, 140, -14, 140, -24, 122);
  ctx.bezierCurveTo(-40, 84, -49, 22, -47, -38);
  ctx.bezierCurveTo(-44, -96, -30, -150, 0, -168);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(40,16,20,0.7)'; ctx.lineWidth = 2.6; ctx.stroke();
  // Spine cheatline + exhaust stains.
  ctx.beginPath(); ctx.moveTo(0, -160); ctx.quadraticCurveTo(4, -20, 0, 128);
  ctx.strokeStyle = 'rgba(122,44,48,0.75)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = 'rgba(60,40,36,0.35)';
  ctx.beginPath(); ctx.ellipse(-38, -88, 9, 30, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(38, -88, 9, 30, -0.25, 0, Math.PI * 2); ctx.fill();

  // Vertical fin rising toward camera with dawn flash + registration.
  ctx.beginPath();
  ctx.moveTo(-7, 44); ctx.lineTo(7, 44); ctx.lineTo(11, 138); ctx.lineTo(-11, 138);
  ctx.closePath();
  const finGrad = ctx.createLinearGradient(0, 40, 0, 140);
  finGrad.addColorStop(0, '#e8e2d4'); finGrad.addColorStop(0.55, '#c84b4b'); finGrad.addColorStop(1, '#8f343c');
  ctx.fillStyle = finGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(40,16,20,0.7)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.save();
  ctx.translate(0, 96); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff6e0'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('DP-09', 0, 5);
  ctx.restore();

  // --- Canopy with dawn glint ---
  const canopy = ctx.createLinearGradient(-30, -96, 30, -20);
  canopy.addColorStop(0, '#bfe6ff'); canopy.addColorStop(0.4, '#3d6f9e');
  canopy.addColorStop(0.75, '#16283e'); canopy.addColorStop(1, '#2c4a6b');
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.bezierCurveTo(27, -92, 33, -52, 28, -18);
  ctx.bezierCurveTo(18, 2, -18, 2, -28, -18);
  ctx.bezierCurveTo(-33, -52, -27, -92, 0, -104);
  ctx.closePath();
  ctx.fillStyle = canopy; ctx.fill();
  ctx.strokeStyle = '#20242c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-11, -66, 8, 26, -0.32, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,244,214,0.75)'; ctx.fill();
  // Pilot silhouette under the glass.
  ctx.beginPath(); ctx.arc(0, -38, 11, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,22,32,0.85)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -16, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Canopy frame bars.
  ctx.strokeStyle = 'rgba(20,24,32,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-29, -44); ctx.quadraticCurveTo(0, -34, 29, -44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -104); ctx.lineTo(0, -6); ctx.stroke();

  // --- Propeller: translucent blur disc + two blade ghosts + spinner ---
  const propY = -172;
  ctx.save();
  ctx.globalAlpha = 0.16 + plane.throttle * 0.14;
  ctx.beginPath(); ctx.ellipse(0, propY, 96, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e9eef2'; ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#f6f9fb'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, propY, 96, 21, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(0, propY);
  ctx.rotate(plane.propAngle);
  ctx.scale(1, 0.22);
  ctx.fillStyle = 'rgba(28,30,38,0.72)';
  ctx.beginPath(); ctx.ellipse(0, -58, 10, 62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 58, 10, 62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(-9, -118, 18, 12); ctx.fillRect(-9, 106, 18, 12);
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, propY, 17, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d98a2b'; ctx.fill();
  ctx.strokeStyle = 'rgba(60,32,8,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-5, propY - 4, 6, 3.6, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,246,220,0.9)'; ctx.fill();

  // Landing gear legs when down.
  if (plane.gearDown) {
    ctx.strokeStyle = '#2c3038'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const sx of [-86, 86]) {
      ctx.beginPath(); ctx.moveTo(sx * 0.7, 26); ctx.lineTo(sx, 74); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(sx, 84, 15, 19, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1c1f26'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx, 84, 6.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#c8ccd2'; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, -120); ctx.lineTo(0, -84); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -76, 9, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1f26'; ctx.fill();
  }
  ctx.restore();
}

// Cockpit view: windshield frame, glareshield, lit round instruments,
// control yoke that moves with the pilot's demands.
export function drawCockpit(ctx, view, drawDial) {
  const { w, h, plane } = view;
  // Windshield pillars + top frame.
  ctx.fillStyle = '#14171f';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w * 0.16, 0); ctx.lineTo(w * 0.055, h * 0.62); ctx.lineTo(0, h * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w * 0.84, 0); ctx.lineTo(w * 0.945, h * 0.62); ctx.lineTo(w, h * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.04);
  ctx.fillRect(w * 0.493, 0, w * 0.014, h * 0.17); // centre post
  // Sun visors, tucked up out of the HUD's way.
  ctx.fillStyle = 'rgba(20,23,31,0.88)';
  ctx.fillRect(w * 0.20, h * 0.04, w * 0.105, h * 0.05);
  ctx.fillRect(w * 0.695, h * 0.04, w * 0.105, h * 0.05);
  // Nose cowling hint below the windshield.
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h * 0.665);
  ctx.quadraticCurveTo(w * 0.5, h * 0.585, w * 0.64, h * 0.665);
  ctx.lineTo(w * 0.64, h * 0.70); ctx.lineTo(w * 0.36, h * 0.70);
  ctx.closePath();
  const cowl = ctx.createLinearGradient(w * 0.36, 0, w * 0.64, 0);
  cowl.addColorStop(0, '#8f343c'); cowl.addColorStop(0.5, '#e0c9a8'); cowl.addColorStop(1, '#8f343c');
  ctx.fillStyle = cowl; ctx.fill();

  // Instrument panel.
  const panelY = h * 0.665;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, '#232833'); panel.addColorStop(0.25, '#171b24'); panel.addColorStop(1, '#0d1017');
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, panelY + 26);
  ctx.quadraticCurveTo(w * 0.5, panelY - 34, w, panelY + 26);
  ctx.lineTo(w, h); ctx.closePath();
  ctx.fillStyle = panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,120,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelY + 26);
  ctx.quadraticCurveTo(w * 0.5, panelY - 34, w, panelY + 26);
  ctx.stroke();
  // Panel screws + placard.
  ctx.fillStyle = '#4a5160';
  for (let i = 0; i < 12; i++) {
    ctx.beginPath(); ctx.arc(40 + i * (w - 80) / 11, panelY + 34 - Math.sin(i / 11 * Math.PI) * 22, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8d9b0'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('CALDERA DAWN PATROL · DP-09', w / 2, panelY + 26);

  // Six-pack of lit dials (drawDial supplied by hud.js).
  const dialR = h * 0.082;
  const rowY = panelY + h * 0.145;
  const cols = [0.16, 0.30, 0.44, 0.58, 0.72, 0.86];
  drawDial(ctx, w * cols[0], rowY, dialR, 'AIRSPEED', 'kt', plane.speedKt, 0, 220, [0, 54, 100, 150, 200]);
  drawDial(ctx, w * cols[1], rowY, dialR, 'ALTIMETER', 'ft', plane.altFt % 1000, 0, 1000, [0, 200, 400, 600, 800]);
  drawDial(ctx, w * cols[2], rowY, dialR, 'HEADING', 'deg', plane.heading, 0, 360, [0, 90, 180, 270]);
  drawDial(ctx, w * cols[3], rowY, dialR, 'VERT SPEED', 'fpm', plane.vsiFpm, -2000, 2000, [-2000, -1000, 0, 1000, 2000]);
  drawDial(ctx, w * cols[4], rowY, dialR, 'FUEL', '%', plane.fuel, 0, 100, [0, 25, 50, 75, 100]);
  drawDial(ctx, w * cols[5], rowY, dialR, 'THROTTLE', '%', plane.throttle * 100, 0, 100, [0, 25, 50, 75, 100]);

  // Warning lamps row.
  const lamps = [
    ['STALL', plane.stalled, '#ff4444'],
    ['GEAR', plane.gearDown, '#38ff7a'],
    ['FUEL LOW', plane.fuel < 22, '#ffb52e'],
    ['HULL', plane.hull < 55, '#ff7a33'],
  ];
  lamps.forEach(([label, lit, color], i) => {
    const x = w * (0.335 + i * 0.11), y = panelY + h * 0.262;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = lit ? color : '#2a2f3a';
    if (lit) { ctx.shadowColor = color; ctx.shadowBlur = 16; }
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? '#ffe9c4' : '#7c8494';
    ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 24);
  });

  // Yoke, tilted with roll and pushed/pulled with pitch.
  ctx.save();
  ctx.translate(w / 2, h * 1.07);
  ctx.rotate((plane.roll * Math.PI) / 180 * 0.55);
  ctx.translate(0, plane.pitch * 1.6);
  ctx.strokeStyle = '#0c0e13'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * 0.115); ctx.stroke();
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-w * 0.085, -h * 0.155);
  ctx.quadraticCurveTo(0, -h * 0.095, w * 0.085, -h * 0.155);
  ctx.stroke();
  ctx.fillStyle = '#1c2029';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.118, 30, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,150,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#e8d9b0'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('DP-09', 0, -h * 0.118 + 4);
  ctx.restore();
}
