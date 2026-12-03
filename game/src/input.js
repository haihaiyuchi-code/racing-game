// Ember Ridge Grand Prix — keyboard and mouse input.
//
// The game reads one object: throttle, brake, steer and the buttons that
// were just pressed. Keyboard and mouse both feed it, so a player can drive
// with WASD or arrows, steer with the mouse, or mix the two.

/** Fresh input state: nothing held, nothing just pressed. */
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseSteer: 0,
    mouseThrottle: false,
    pausePressed: false,
    restartPressed: false,
    confirmPressed: false,
    mutePressed: false,
    carSelect: -1,
    keys: new Set(),
  };
}

/** Wire the keyboard and mouse listeners onto the window and canvas. */
export function attachInput(input, canvas) {
  const downKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
  window.addEventListener('keydown', (event) => {
    if (downKeys.has(event.key)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.key.toLowerCase());
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') input.pausePressed = true;
    if (event.key === 'r' || event.key === 'R') input.restartPressed = true;
    if (event.key === 'Enter' || event.key === ' ') input.confirmPressed = true;
    if (event.key === 'm' || event.key === 'M') input.mutePressed = true;
    if (event.key === '1') input.carSelect = 0;
    if (event.key === '2') input.carSelect = 1;
    if (event.key === '3') input.carSelect = 2;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseThrottle = false;
  });
  // Mouse: moving the pointer steers toward it, holding the button floors it.
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    input.mouseSteer = Math.max(-1, Math.min(1, x * 2.4));
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      input.mouseThrottle = true;
      input.confirmPressed = true;
    }
  });
  window.addEventListener('mouseup', () => {
    input.mouseThrottle = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** Read the driving input for this frame from the held keys and mouse. */
export function readDriveInput(input) {
  const keys = input.keys;
  const up = keys.has('w') || keys.has('arrowup') || input.mouseThrottle;
  const down = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  let steer = 0;
  if (left) steer -= 1;
  if (right) steer += 1;
  if (steer === 0 && Math.abs(input.mouseSteer) > 0.12) steer = input.mouseSteer;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer,
  };
}

/** Clear the just-pressed buttons after the frame has consumed them. */
export function clearPressed(input) {
  input.pausePressed = false;
  input.restartPressed = false;
  input.confirmPressed = false;
  input.mutePressed = false;
  input.carSelect = -1;
}
