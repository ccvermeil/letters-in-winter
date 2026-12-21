import { reduced } from './elements.js';
import { cos, sin, min, TAU } from '../utils.js';
import { storyState, viewState } from '../state.js';
import { CONFIG } from '../config.js';

// 四角以分段笔触生长。已完成的笔触不再重绘，指针热区仅擦去附近的细枝。
const corners = [...document.querySelectorAll('#snow-rime canvas')].map((el, i) => {
  el.width = 520;
  el.height = 345;
  const c = el.getContext('2d');
  const twigs = [];
  function feather(x, y, angle, len, width, start, level) {
    const n = level === 0 ? 34 : level === 1 ? 13 : 4;
    for (let j = 0; j < n; j++) {
      const f = j / n;
      angle += (Math.random() - 0.5) * (level ? 0.16 : 0.08);
      const X = x + (cos(angle) * len) / n,
        Y = y + (sin(angle) * len) / n,
        t = start + f * len * 14;
      twigs.push([x, y, X, Y, width * (1 - 0.65 * f), t]);
      if (level === 2 && j === 2 && len > 4 && Math.random() < 0.48) {
        const b = angle + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.75),
          r = len * 0.44;
        twigs.push([X, Y, X + r * cos(b), Y + r * sin(b), 0.42, t + 120]);
      }
      if (level < 2 && j > 0 && j < n - 1) {
        const side = j % 2 ? 1 : -1,
          l = len * (0.09 + Math.random() * 0.17) * (1 - f * 0.67);
        feather(X, Y, angle + side * (0.54 + Math.random() * 0.4), l, width * 0.56, t, level + 1);
      }
      x = X;
      y = Y;
    }
  }
  for (const a of [0.026, 0.115, 0.24, 0.44, 0.77, 1.16, 1.42, 1.55]) {
    const len = (a < 0.2 ? 464 : a > 1 ? 295 : 165) * (0.7 + Math.random() * 0.29);
    feather(-3, -1, a + (Math.random() - 0.5) * 0.07, len, 2.3, Math.random() * 1000, 0);
  }
  twigs.sort((a, b) => a[5] - b[5]);
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(251,255,255,.82)';
  return { el, c, twigs, count: 0, index: i, holes: [] };
});
let grown = 0,
  frostTime = 0;
function resetFrost() {
  grown = 0;
  for (const f of corners) {
    f.count = f.restoreAt = f.regrow = 0;
    f.holes.length = 0;
    f.c.clearRect(0, 0, 520, 345);
  }
}
function frost(now) {
  if (reduced.matches || now - storyState.idle < CONFIG.frostIdleMs || now - frostTime < 60) return;
  grown += min(90, now - frostTime);
  frostTime = now;
  for (const f of corners) {
    const { c, twigs } = f;
    while (f.count < twigs.length && twigs[f.count][5] < grown) {
      const [x, y, X, Y, w] = twigs[f.count++];
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    }
    if (f.holes.length) {
      // 擦除处从早先的笔触重新生长。
      if (!f.regrow) f.regrow = now;
      const limit = min(f.count, Math.floor(((now - f.regrow) * f.count) / 4200));
      c.save();
      c.beginPath();
      for (const [x, y] of f.holes) {
        c.moveTo(x + 69, y);
        c.arc(x, y, 69, 0, TAU);
      }
      c.clip();
      for (let j = f.restoreAt || 0; j < limit; j++) {
        const [x, y, X, Y, w] = twigs[j];
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(X, Y);
        c.stroke();
      }
      c.restore();
      f.restoreAt = limit;
      if (limit >= f.count) {
        f.holes.length = 0;
        f.regrow = f.restoreAt = 0;
      }
    }
  }
}
function warm(x, y) {
  if (!grown) return;
  const scale = 520 / min(viewState.W * 0.32, viewState.H * 0.45);
  for (const f of corners) {
    const k = viewState.W / viewState.H <= 0.8 ? 520 / (viewState.W * 0.4) : scale;
    const X = (f.index % 2 ? viewState.W - x : x) * k,
      Y = (f.index >= 2 ? viewState.H - y : y) * k;
    if (X > 590 || Y > 415) continue;
    const c = f.c;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    const grad = c.createRadialGradient(X, Y, 15, X, Y, 68);
    grad.addColorStop(0, '#000');
    grad.addColorStop(1, '#0000');
    c.fillStyle = grad;
    c.fillRect(X - 68, Y - 68, 136, 136);
    c.restore();
    const prev = f.holes[f.holes.length - 1];
    if (!prev || Math.hypot(prev[0] - X, prev[1] - Y) > 20) {
      if (f.holes.length > 100) f.holes.shift();
      f.holes.push([X, Y]);
    }
    f.regrow = f.restoreAt = 0;
  }
}
// 最多复用 10 个局部径向光斑。融霜仍直接擦除原始霜枝。
const warmth = [],
  rimeEl = document.getElementById('snow-rime');
let heatIndex = 0,
  lastHeat = -100;
function thaw(x, y) {
  if (storyState.storyTime - lastHeat < 48) return;
  lastHeat = storyState.storyTime;
  const i = heatIndex++ % 10;
  let dot = warmth[i];
  if (!dot) {
    dot = warmth[i] = document.createElement('i');
    dot.className = 'snow-thaw';
    rimeEl.append(dot);
  }
  const pos = 'translate(' + (x - 38) + 'px,' + (y - 38) + 'px) ';
  dot.animate(
    [
      { transform: pos + 'scale(.58)', opacity: 0.86 },
      { transform: pos + 'scale(1.2)', opacity: 0 }
    ],
    { duration: 465, easing: 'ease-out' }
  );
}

export { resetFrost, frost, warm, thaw };
