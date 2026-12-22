import { root, canvas, stillSnow, lightTree } from './elements.js';
import { setup } from './renderer.js';
import { pointers } from './buffers.js';
import { resize } from './viewport.js';
import { request } from './frames.js';
import { resetTap, stopRotation } from './interaction.js';
import { exitEgg } from './eggs.js';
import { freezeTree, resumeTree } from './wishing-tree.js';
import { endAir } from './camera.js';
import { quality, storyState, renderState, inputState, resetBudget } from '../state.js';

function staticMode(active) {
  root.classList.toggle('particle-static-snow', active);
  stillSnow.hidden = !active;
  if (active) {
    if (quality.airMode) endAir();
    if (storyState.tree) exitEgg();
    lightTree.disabled = true;
    lightTree.removeAttribute('title');
  } else {
    lightTree.title = '轻点，让雪长成一棵树';
    lightTree.disabled = storyState.act !== 3 || !!storyState.tree?.final;
  }
  resize();
}
function boot() {
  try {
    setup();
    staticMode(false);
    resumeTree();
  } catch (err) {
    renderState.ok = false;
    console.warn('静态雪晶', err);
    staticMode(true);
  }
}
function pause() {
  freezeTree();
  cancelAnimationFrame(renderState.frame);
  renderState.last = renderState.frame = 0;
  resetBudget();
  resetTap();
  pointers.clear();
  inputState.stroke = inputState.hover = null;
  stopRotation();
}

export { boot };

export function bindFallback() {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderState.ok = false;
    pause();
    staticMode(true);
  });
  canvas.addEventListener('webglcontextrestored', boot);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else {
      resumeTree();
      request();
    }
  });
}
