// Starlight Cartographer — keyboard + mouse input, one job: turn presses into a plain object.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, onNavClick) {
  const keys = new Set();
  let actions = 0;
  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    if (e.key === ' ' || e.key === 'Enter') actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'Escape') actions |= ACTION_PAUSE;
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    onNavClick(e.clientX - rect.left, e.clientY - rect.top);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  function direction() {
    return {
      thrust: keys.has('w') || keys.has('arrowup'),
      brake: keys.has('s') || keys.has('arrowdown'),
      left: keys.has('a') || keys.has('arrowleft'),
      right: keys.has('d') || keys.has('arrowright'),
      scan: keys.has('e'),
    };
  }
  function takeActions() { const a = actions; actions = 0; return a; }
  return { direction, takeActions };
}
