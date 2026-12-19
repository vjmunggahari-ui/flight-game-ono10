// Caldera Dawn Patrol — boot, game loop and state machine.
// Menu (briefing over the live dawn scene) -> flying the 3-objective
// sortie -> debrief. Chase and cockpit cameras share one world render.
import { createPlane, stepFlight } from './flight-model.js';
import { drawWorld, terrainHeightFt, isOnRunway } from './terrain.js';
import { drawChaseAircraft, drawCockpit } from './aircraft.js';
import { drawHUD, drawDial } from './hud.js';
import { createMission, updateMission, debriefLines } from './missions.js';
import { createInput } from './input.js';
import { FlightAudio } from './audio.js';
import { applyShot, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = new FlightAudio();

const game = {
  plane: createPlane(),
  mission: createMission(),
  mode: 'menu', // menu | flying | paused | debrief
  camera: 'chase',
  palette: 'dawn',
  time: 0,
  best: Number(localStorage.getItem('caldera-dawn-patrol-best') || 0),
  endTimer: 0,
};

function resetSortie() {
  game.plane = createPlane();
  game.mission = createMission();
  game.palette = 'dawn';
  game.camera = 'chase';
  game.endTimer = 0;
}

function startFlying() {
  audio.ensureStarted();
  if (game.mode === 'menu' || game.mode === 'debrief') {
    resetSortie();
    game.mode = 'flying';
  } else if (game.mode === 'paused') {
    game.mode = 'flying';
  }
}

function handleToggles() {
  for (const t of input.consumeToggles()) {
    if (t === 'start') startFlying();
    else if (t === 'camera' && game.mode === 'flying') {
      game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
    } else if (t === 'gear' && game.mode === 'flying') {
      game.plane.gearDown = !game.plane.gearDown;
      audio.tone(game.plane.gearDown ? 520 : 380, 0.18, 'triangle', 0.12);
    } else if (t === 'pause') {
      if (game.mode === 'flying') game.mode = 'paused';
      else if (game.mode === 'paused') game.mode = 'flying';
    } else if (t === 'restart') {
      resetSortie();
      game.mode = 'flying';
      audio.ensureStarted();
    } else if (t === 'mute') {
      audio.ensureStarted();
      audio.toggleMute();
    }
  }
}

function step(dt) {
  game.time += dt;
  handleToggles();
  const p = game.plane;

  if (game.mode === 'menu') {
    // Gentle autopilot drift behind the briefing panel.
    p.propAngle += dt * 30;
    p.roll = Math.sin(game.time * 0.35) * 10;
    p.pitch = 2 + Math.sin(game.time * 0.5) * 1.6;
    p.heading = 83 + Math.sin(game.time * 0.11) * 7;
    return;
  }
  if (game.mode !== 'flying') return;

  const demand = input.demands();
  const groundFt = terrainHeightFt(p.x, p.z);
  const wasAirborne = !p.landed && !p.crashed;
  stepFlight(p, demand, dt, game.time, groundFt, isOnRunway(p.x, p.z));
  const event = updateMission(game.mission, p, dt, game.time);
  if (event === 'ring') audio.ringChime();
  if (event === 'phase') audio.objectiveDone();
  if (p.stalled) audio.warningBeep(game.time);
  if (wasAirborne && p.landed) audio.touchdown(p.touchdownSink < -520);
  if (wasAirborne && p.crashed) audio.crash();
  audio.update(p, true);

  // Dusk falls as the sortie wears on — landing is a twilight affair.
  if (game.mission.phase === 2) game.palette = 'dusk';

  if (p.landed || p.crashed) {
    game.endTimer += dt;
    if (game.endTimer > 2.4) {
      game.mode = 'debrief';
      if (game.mission.score > game.best) {
        game.best = game.mission.score;
        localStorage.setItem('caldera-dawn-patrol-best', String(game.best));
      }
    }
  }
}

function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(10,14,26,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
}

function drawMenu(w, h) {
  panel(w * 0.5 - 430, h * 0.10, 860, h * 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.shadowColor = 'rgba(255,150,50,0.65)'; ctx.shadowBlur = 22;
  ctx.fillText('CALDERA DAWN PATROL', w / 2, h * 0.10 + 72);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('One patrol plane, five dawn rings, a harbour waiting for supplies —', w / 2, h * 0.10 + 108);
  ctx.fillText('and runway 09 to come home to before the fuel runs dry.', w / 2, h * 0.10 + 136);

  ctx.textAlign = 'left';
  ctx.font = 'bold 19px Georgia, serif';
  const lines = [
    ['1', 'Thread 5 glowing rings over the caldera archipelago'],
    ['2', 'Make a low supply pass over the harbour beacon (below 400 ft)'],
    ['3', 'Land on runway 09 — gear down, gentle sink, fuel to spare'],
  ];
  lines.forEach(([n, text], i) => {
    const y = h * 0.10 + 186 + i * 38;
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath(); ctx.arc(w / 2 - 368, y - 7, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1408'; ctx.textAlign = 'center';
    ctx.fillText(n, w / 2 - 368, y);
    ctx.fillStyle = '#f4ecdc'; ctx.textAlign = 'left';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(text, w / 2 - 338, y);
    ctx.font = 'bold 19px Georgia, serif';
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#aee6ff';
  ctx.font = '16.5px Georgia, serif';
  ctx.fillText('Shift / Ctrl throttle · Arrows, WASD or mouse steer · Q/E rudder · B brake', w / 2, h * 0.10 + 330);
  ctx.fillText('G gear · C chase/cockpit camera · P pause · R restart · M mute', w / 2, h * 0.10 + 356);
  ctx.fillStyle = '#ff9d7a';
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillText('Beware the stall below 54 kt, the dawn crosswind, and your fuel gauge.', w / 2, h * 0.10 + 386);

  const pulse = 0.75 + Math.sin(game.time * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,211,77,${pulse})`;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('PRESS ENTER OR CLICK TO TAKE OFF', w / 2, h * 0.10 + 420);
  if (game.best > 0) {
    ctx.fillStyle = '#cfe8ff'; ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`Best sortie score: ${game.best.toLocaleString('en-US')}`, w / 2, h * 0.10 + 446);
  }
}

function drawDebrief(w, h) {
  const crashed = game.plane.crashed;
  panel(w * 0.5 - 360, h * 0.16, 720, h * 0.52, 0.84);
  ctx.textAlign = 'center';
  ctx.fillStyle = crashed ? '#ff7a5c' : '#ffd34d';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(crashed ? 'SORTIE LOST' : 'SORTIE COMPLETE', w / 2, h * 0.16 + 66);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#f4ecdc';
  debriefLines(game.mission, game.plane).forEach((line, i) => {
    const isTotal = line.startsWith('TOTAL');
    ctx.font = isTotal ? 'bold 30px Georgia, serif' : '20px Georgia, serif';
    ctx.fillStyle = isTotal ? '#ffd34d' : '#f4ecdc';
    ctx.fillText(line, w / 2, h * 0.16 + 122 + i * 40);
  });
  ctx.fillStyle = '#aee6ff'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(`Best score ${game.best.toLocaleString('en-US')} · Press R or Enter to fly again`, w / 2, h * 0.16 + h * 0.52 - 28);
}

function render() {
  const w = canvas.width, h = canvas.height;
  const view = {
    w, h, plane: game.plane, mission: game.mission,
    time: game.time, palette: game.palette, camera: game.camera,
  };
  // World banks against the roll; HUD and aircraft stay in screen space.
  ctx.save();
  ctx.translate(w / 2, h * 0.48);
  ctx.rotate((-game.plane.roll * Math.PI) / 180 * 0.88);
  ctx.translate(-w / 2, -h * 0.48);
  drawWorld(ctx, view);
  ctx.restore();

  if (game.camera === 'cockpit' && game.mode !== 'menu') {
    drawCockpit(ctx, view, drawDial);
  } else {
    drawChaseAircraft(ctx, view);
  }
  if (game.mode !== 'menu') drawHUD(ctx, view);
  if (game.mode === 'menu') drawMenu(w, h);
  if (game.mode === 'debrief') drawDebrief(w, h);
  if (game.mode === 'paused') {
    panel(w / 2 - 190, h * 0.36, 380, 120, 0.85);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText('PAUSED', w / 2, h * 0.36 + 56);
    ctx.fillStyle = '#f4ecdc'; ctx.font = '17px Georgia, serif';
    ctx.fillText('Press P to resume · R to restart', w / 2, h * 0.36 + 90);
  }
  if ((game.plane.landed || game.plane.crashed) && game.mode === 'flying') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillStyle = game.plane.crashed ? '#ff7a5c' : '#aef2b0';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12;
    ctx.fillText(game.plane.verdict, w / 2, h * 0.24);
    ctx.shadowBlur = 0;
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

// Screenshot presets freeze one perfect frame of the real game.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotMode = SHOT_NAMES.includes(shot);
if (shotMode) {
  canvas.width = 1280; canvas.height = 720;
  applyShot(shot, game);
  render();
  window.__shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__shotReady = true;
}

// Read-only state hook for headless tests.
window.__game = game;
