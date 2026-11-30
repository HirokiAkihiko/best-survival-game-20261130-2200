// Keyboard + mouse state, kept apart from the game logic.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false, rightDown: false };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      keys.add(k);
      pressed.add(k);
    }
    if (k === ' ') keys.add('space');
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyName(e));
    if (e.key === ' ') keys.delete('space');
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
    if (e.button === 2) mouse.rightDown = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
    if (e.button === 2) mouse.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys,
    mouse,
    down(...names) {
      return names.some((n) => keys.has(n));
    },
    // True once for the keypress, even a tap shorter than one frame.
    pressed(...names) {
      for (const n of names) {
        if (pressed.has(n)) {
          pressed.delete(n);
          return true;
        }
      }
      return false;
    },
    // True once for the frame after a click; the game clears it each tick.
    consumeClick() {
      const was = mouse.clicked;
      mouse.clicked = false;
      return was;
    },
    axis() {
      let x = 0;
      let y = 0;
      if (this.down('a', 'ArrowLeft')) x -= 1;
      if (this.down('d', 'ArrowRight')) x += 1;
      if (this.down('w', 'ArrowUp')) y -= 1;
      if (this.down('s', 'ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= 0.7071;
        y *= 0.7071;
      }
      return { x, y };
    },
  };
}
