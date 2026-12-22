import { pair, connect } from './elements.js';
import { storyState } from '../state.js';

export function syncHearts() {
  pair.dataset.side = '';
  const joined = storyState.egg === 'pulse';
  const label = joined ? '断开心跳' : '接通心跳';
  connect.title = label;
  connect.setAttribute('aria-label', label);
  connect.setAttribute('aria-pressed', String(joined));
  if (storyState.act === 1) document.getElementById('story-cue').textContent = '轻点菱形，' + label;
}

export function performHeartbeat() {
  if (storyState.act === 1) connect.click();
}
