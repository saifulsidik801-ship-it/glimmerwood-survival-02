// Keyboard input: WASD/arrows to move, E gather, Space swing, X eat, 1-5 craft/build,
// Shift sprint, P pause, M mute, Enter start, R restart. Edge-triggered actions (swing,
// eat, craft) fire once per press; movement and gather are held keys.

export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    x: 0,
    y: 0,
    sprint: false,
    gather: false,
    swing: false,
    eat: false,
    recipe: null,
    pause: false,
    mute: false,
    start: false,
    restart: false,
    /** Call once per frame after the game has read the edge triggers. */
    consume() {
      pressed.clear();
      input.swing = false;
      input.eat = false;
      input.recipe = null;
      input.pause = false;
      input.mute = false;
      input.start = false;
      input.restart = false;
    },
  };

  function updateHeld() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    input.x = (right ? 1 : 0) - (left ? 1 : 0);
    input.y = (down ? 1 : 0) - (up ? 1 : 0);
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.gather = keys.has('KeyE');
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Space') { input.swing = true; event.preventDefault(); }
    if (event.code === 'KeyX') input.eat = true;
    if (event.code === 'KeyP') input.pause = true;
    if (event.code === 'KeyM') input.mute = true;
    if (event.code === 'Enter') input.start = true;
    if (event.code === 'KeyR') input.restart = true;
    if (event.code >= 'Digit1' && event.code <= 'Digit5') {
      input.recipe = ['campfire', 'torch', 'wall', 'shelter', 'bandage'][Number(event.code.slice(-1)) - 1];
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    updateHeld();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    updateHeld();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { keys.clear(); updateHeld(); });
  return input;
}
