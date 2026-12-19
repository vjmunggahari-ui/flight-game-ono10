// Keyboard + mouse input. Held keys steer the aircraft; one-shot keys
// (camera, gear, pause...) are queued as toggles the main loop consumes.
export function createInput(canvas) {
  const held = new Set();
  const toggles = [];
  const mouse = { x: 0.5, y: 0.5, active: false, down: false };

  const steerKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  addEventListener('keydown', (e) => {
    if (steerKeys.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    const oneShot = {
      KeyC: 'camera', KeyG: 'gear', KeyP: 'pause', KeyR: 'restart',
      KeyM: 'mute', Enter: 'start', Space: 'start',
    }[e.code];
    if (oneShot) toggles.push(oneShot);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => { mouse.down = true; toggles.push('start'); });
  addEventListener('pointerup', () => { mouse.down = false; });

  const down = (...codes) => codes.some((c) => held.has(c));

  return {
    mouse,
    consumeToggles() { return toggles.splice(0, toggles.length); },
    // Normalised pilot demands for one frame: -1..1 each.
    demands() {
      let pitch = (down('ArrowUp', 'KeyW') ? 1 : 0) - (down('ArrowDown', 'KeyS') ? 1 : 0);
      let roll = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
      // Mouse steer: offset from centre banks and pitches gently.
      if (mouse.active && !down('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight')) {
        roll += Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.4));
        pitch += Math.max(-1, Math.min(1, (0.5 - mouse.y) * 2.0));
      }
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        roll: Math.max(-1, Math.min(1, roll)),
        throttleUp: down('ShiftLeft', 'ShiftRight', 'Equal'),
        throttleDown: down('ControlLeft', 'ControlRight', 'Minus'),
        rudder: (down('KeyE') ? 1 : 0) - (down('KeyQ') ? 1 : 0),
        brake: down('KeyB'),
      };
    },
  };
}
