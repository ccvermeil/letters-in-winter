import { canvas, reduced, photoHit, resumeShow, pair } from './elements.js';
import { pointers } from './buffers.js';
import { resize } from './viewport.js';
import { enterEgg, exitEgg } from './eggs.js';
import { tide, waterWord } from './tide.js';
import { warm, thaw } from './frost.js';
import { storyState, viewState } from '../state.js';
import { CONFIG } from '../config.js';

function winterEgg() {
  if (storyState.act !== 0) return;
  if (storyState.egg) {
    exitEgg();
    return;
  }
  photoHit.setAttribute('aria-pressed', 'true');
  enterEgg('frost');
  resumeShow.hidden = false;
  storyState.lastWord = storyState.storyTime - 2100;
  waterWord(viewState.ox, viewState.oy, viewState.ox - 12, viewState.oy, true);
  tide.drop(0.5, 0.5, storyState.storyTime);
  storyState.idle = storyState.storyTime - CONFIG.frostIdleMs - 1000;
  resize();
}

function movement(e) {
  storyState.idle = storyState.storyTime;
  if (storyState.act === 0) {
    warm(e.clientX, e.clientY);
    if (e.pointerType === 'touch' && e.target === canvas && pointers.size === 1 && !reduced.matches)
      thaw(e.clientX, e.clientY);
  }
  if (storyState.act === 1 && !storyState.egg && e.pointerType !== 'touch')
    pair.dataset.side = e.clientX < viewState.W / 2 ? 'left' : 'right';
}

export { winterEgg };

export function bindFirstSnow() {
  photoHit.onclick = winterEgg;
  const photo = document.querySelector('.snow-print .snow-cabin');
  if (photo) photoHit.addEventListener('pointermove', e => {
    if (reduced.matches || storyState.act !== 0) return;
    const box = photoHit.getBoundingClientRect();
    if (box.width) photo.style.setProperty('--glint-x', Math.round(12 + 76 * (e.clientX - box.left) / box.width) + '%');
  }, {passive:true});
  window.addEventListener('pointermove', movement, { passive: true });
  window.addEventListener('pointerdown', movement, { passive: true });
  window.addEventListener('wheel', () => (storyState.idle = storyState.storyTime), { passive: true });
}
