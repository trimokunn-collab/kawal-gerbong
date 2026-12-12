// Mouse + keyboard input. Hit-tests the region list render.js rebuilt this frame and turns
// clicks/keys into the action callbacks main.js provides. Hover is tracked so cards lift and
// buttons highlight; number keys play hand cards, Space ends the turn.
import { regions } from './render.js';
import { VIEW } from './config.js';

export function attachInput(canvas, getState, actions) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  function hit(x, y) {
    // Later regions are drawn on top, so search back to front.
    for (let i = regions.length - 1; i >= 0; i -= 1) {
      const r = regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = toLogical(event);
    const state = getState();
    state.hover = hit(x, y);
    state.mouse = { x, y };
  });

  canvas.addEventListener('click', (event) => {
    const { x, y } = toLogical(event);
    const r = hit(x, y);
    if (r) actions.onRegion(r);
    else actions.onEmptyClick();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key >= '1' && key <= '9') actions.onNumber(Number(key) - 1);
    else if (key === ' ') { event.preventDefault(); actions.onSpace(); }
    else if (key === 'Escape') actions.onEscape();
    else if (key === 'd' || key === 'D') actions.onDeckKey();
    else if (key === 'h' || key === 'H') actions.onHelpKey();
    else if (key === 'm' || key === 'M') actions.onMuteKey();
    else if (key === 'Enter') actions.onEnter();
  });
}
