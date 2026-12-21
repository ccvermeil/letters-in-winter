import { reduced, instructions, overlays, pages, dots } from './elements.js';
import { pointers } from './buffers.js';
import { post } from './composer.js';
import { music } from './player.js';
import { CONFIG } from '../config.js';
import { clamp, abs } from '../utils.js';
import { storyState, inputState } from '../state.js';

let navigate;
function bindNavigation(callback) {
  navigate = callback;
}
const switches = pages.map((page, i) => {
  (i === 3 ? overlays[3] : page).querySelector('h2').textContent = CONFIG.chapters[i];
  const button = document.createElement('button');
  button.type = 'button';
  button.title = String.fromCharCode(65 + i) + ' · ' + CONFIG.chapters[i];
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-current', String(i === 0));
  button.innerHTML =
    '<svg class="story-arc" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>';
  button.onclick = () => navigate(i);
  dots.append(button);
  return button;
});
const arcs = switches.map((b) => b.querySelector('circle'));
let lastArc = -1,
  lastAct = -1;
function arcTick() {
  if (reduced.matches) return;
  const amount = Math.floor(180 * clamp(storyState.elapsedAct / CONFIG.actDurations[storyState.act], 0, 1));
  if (lastArc === amount && lastAct === storyState.act) return;
  lastArc = amount;
  lastAct = storyState.act;
  arcs[storyState.act].style.strokeDashoffset = 1 - amount / 180;
}
// 切幕手势只绑定圆点栏，旋转区与双指缩放完全独立。

dots.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  inputState.skipClick = 0;
  inputState.railTouch = e.isPrimary && !pointers.size ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  if (inputState.railTouch) e.target.setPointerCapture(e.pointerId);
});
dots.addEventListener('pointercancel', () => (inputState.railTouch = null));
dots.addEventListener('pointerup', (e) => {
  const p = inputState.railTouch;
  inputState.railTouch = null;
  if (!p || p.id !== e.pointerId) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  if (Math.hypot(dx, dy) < CONFIG.mobile.dragPx) return;
  inputState.skipClick = performance.now() + 420;
  if (abs(dx) >= CONFIG.mobile.swipePx && abs(dx) > 1.6 * abs(dy)) {
    music.first(e);
    navigate(storyState.act + (dx < 0 ? 1 : -1));
  }
});
dots.addEventListener(
  'click',
  (e) => {
    if (e.detail && performance.now() < inputState.skipClick) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
window.addEventListener('keydown', (e) => {
  if (
    !instructions.hidden ||
    post.open ||
    e.defaultPrevented ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    !['ArrowLeft', 'ArrowRight'].includes(e.key)
  )
    return;
  e.preventDefault();
  music.first(e);
  navigate(storyState.act + (e.key === 'ArrowRight' ? 1 : -1));
  if (dots.contains(document.activeElement)) switches[storyState.act].focus({ preventScroll: true });
});

export { bindNavigation, switches, arcTick };
