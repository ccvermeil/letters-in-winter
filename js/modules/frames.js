import { renderState } from '../state.js';

let drawFrame;
function bindFrame(callback) {
  drawFrame = callback;
}
function request() {
  if (renderState.ok && !renderState.frame && !document.hidden)
    renderState.frame = requestAnimationFrame(drawFrame);
}

export { bindFrame, request };
