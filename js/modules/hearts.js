import { pair, connect } from './elements.js';
import { storyState } from '../state.js';

const hearts = [...pair.querySelectorAll('.lights-heart-tap')];
export function syncHearts(reset = false) {
  if (reset) {
    pair.dataset.side = '';
    for (const heart of hearts) heart.setAttribute('aria-pressed', 'false');
  }
  const unlit = hearts.filter(heart => heart.getAttribute('aria-pressed') !== 'true');
  connect.disabled = unlit.length > 0;
  pair.classList.toggle('left-on', !unlit.includes(hearts[0]));
  pair.classList.toggle('right-on', !unlit.includes(hearts[1]));
  const hint = unlit.length === 2 ? '点亮两颗心，再轻点菱形' :
    unlit.length ? '再' + unlit[0].getAttribute('aria-label') :
    '轻点菱形，接通心跳';
  connect.title = hint;
  connect.setAttribute('aria-label', hint);
  if (storyState.act === 1) document.getElementById('story-cue').textContent = hint;
}

// 三指与演播复用手动入口的点亮和接通流程。
export function performHeartbeat() {
  if (storyState.act !== 1) return;
  for (const heart of hearts) if (heart.getAttribute('aria-pressed') !== 'true') heart.click();
  connect.click();
}
