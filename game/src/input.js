// Keyboard and pointer input. Held keys give steering and pedals; one-shot
// presses (start, nitro, pause, restart, mute) are queued as bit flags and
// taken once by the loop, so a press between frames is never lost or double
// counted. The mouse steers by holding and dragging left/right, and a click
// confirms on menus.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_NITRO = 8;
export const ACTION_MUTE = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let mouseSteer = 0;
  let mouseDown = false;
  let mouseX = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (RESTART.has(event.code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else if (MUTE.has(event.code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => { up = down = left = right = false; mouseDown = false; mouseSteer = 0; });
  canvas.addEventListener('pointerdown', (event) => {
    mouseDown = true;
    mouseX = event.clientX;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!mouseDown) return;
    mouseSteer = Math.max(-1, Math.min(1, (event.clientX - mouseX) / 160));
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; mouseSteer = 0; });

  return {
    pedals() {
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0) + mouseSteer,
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    queueNitro() { actions |= ACTION_NITRO; },
  };
}
