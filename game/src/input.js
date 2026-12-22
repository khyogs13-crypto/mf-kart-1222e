// input.js — keyboard (WASD/arrows, Space fires, Shift drifts) and mouse
// (hold to steer toward the pointer, click buttons; Space or a tap fires).

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys, mouseX: 0, mouseY: 0, mouseDown: false, clicked: null, pressed: new Set(),
    steer() {
      let s = 0;
      if (keys.has('arrowleft') || keys.has('a')) s -= 1;
      if (keys.has('arrowright') || keys.has('d')) s += 1;
      return s;
    },
    throttle() { return (keys.has('arrowup') || keys.has('w')) ? 1 : 0; },
    brake() { return keys.has('arrowdown') || keys.has('s'); },
    drift() { return keys.has('shift'); },
    consume(code) { const had = input.pressed.has(code); input.pressed.delete(code); return had; },
  };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) input.pressed.add(k === ' ' ? 'space' : k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointermove', (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; });
  canvas.addEventListener('pointerdown', (e) => {
    input.mouseDown = true; input.mouseX = e.clientX; input.mouseY = e.clientY;
    input.clicked = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });
  return input;
}
