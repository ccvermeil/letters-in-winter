import { reduced, lines } from './elements.js';
import { CONFIG } from '../config.js';
import { max, clamp, smooth } from '../utils.js';

const captions = CONFIG.poem.map((str) => {
  const el = document.createElement('p');
  // 按逗号分行，末尾标点留在原句中。
  for (const part of str.match(/[^，]+，?/g) || [str]) {
    const phrase = document.createElement('span');
    phrase.className = 'lights-phrase';
    phrase.textContent = part;
    el.append(phrase);
  }
  lines.append(el);
  return el;
});
const opacity = new Float64Array(captions.length).fill(-1);
let travel = 0, previousY;
function measurePoem() {
  travel = max(0, lines.offsetHeight - lines.parentElement.clientHeight + 8);
}
function verses(ms) {
  const t = ms / CONFIG.actDurations[1];
  const pos = clamp((t - 0.31) / 0.57, 0, 1);
  const y = -travel * smooth(pos);
  if (previousY !== y) lines.style.transform = 'translateY(' + y + 'px)';
  previousY = y;
  captions.forEach((p, i) => {
    const f = reduced.matches
      ? 1
      : smooth(clamp((t - (i * 0.68) / max(1, captions.length - 1) - 0.018) / 0.11, 0, 1));
    if (opacity[i] === f) return;
    opacity[i] = f;
    p.style.opacity = f;
    p.style.transform = 'translateY(' + (1 - f) * 7 + 'px)';
  });
}
window.addEventListener('load', () => document.fonts.ready.then(measurePoem));

export { measurePoem, verses };
