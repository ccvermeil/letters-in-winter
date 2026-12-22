import { storyState, viewState, cinema } from '../state.js';
import { CONFIG } from '../config.js';
import { TAU } from '../utils.js';

const flakes = Array.from({ length: 120 }, (_, i) => ({
  x: (i * 0.618034) % 1,
  y: (i * 0.41387) % 1,
  z: (i * 0.7337) % 1,
  phase: i * 2.41
}));

export function winterWind(c, { w, h, t, low, dark, cursor, age, halo }) {
  const reach = Math.min(w, h) * 0.19;
  const push = Math.exp(-age * 1.8);
  const count = low ? 44 : 120;
  c.fillStyle = dark ? '#e9f9ff' : '#537da5';
  const fade = c.globalAlpha;
  for (let i = 0; i < count; i++) {
    const f = flakes[i];
    const y = ((f.y * (h + 16) + t * (14 + 43 * f.z)) % (h + 16)) - 8;
    const gust = Math.sin(t * 0.64 + y * 0.006) * 0.65 + Math.sin(t * 0.96 + f.phase) * 0.35;
    const x = f.x * w + gust * reach * (0.11 + 0.4 * f.z);
    const dx = x - cursor.x,
      dy = y - cursor.y;
    const offset = push * Math.max(0, 1 - Math.hypot(dx, dy) / reach) ** 2 * 2.7;
    c.globalAlpha = fade * (0.17 + 0.48 * f.z);
    c.beginPath();
    c.arc(x + (dx - dy * 0.35) * offset, y + (dy + dx * 0.35) * offset, 0.85 + 1.65 * f.z ** 3, 0, TAU);
    c.fill();
  }
  c.globalAlpha = fade;
  const tree = storyState.tree;
  if (!tree || storyState.egg !== 'tree') return;
  const timing = CONFIG.tree;
  const start = timing.introMs + timing.gatherMs;
  const elapsed = tree.last - start;
  if (!(elapsed > 0)) return;
  const flash = elapsed - timing.lightsMs - timing.spiralMs;
  const lift = Math.min(1, Math.max(0, (flash - timing.starMs - (cinema.phase === 'playing' ? 300 : timing.dedicationMs)) / 1760));
  const unit = viewState.firScale * (1 - lift) + viewState.lastFirScale * lift;
  const mid = viewState.firMid * (1 - lift) + viewState.lastFirMid * lift;
  const peak = mid - unit * 0.872;
  const gold = '255,202,115';
  c.fillStyle = '#ffdf97';
  for (let i = 0; i < (low ? 18 : 44); i++) {
    const u = (flakes[i].x + elapsed * 0.00014) % 1;
    const x = w / 2 + Math.cos(u * 13 + elapsed * 0.001 + i * 0.17) * unit * (0.57 - 0.49 * u);
    const y = peak + unit * 1.74 * (1 - u);
    c.globalAlpha = fade * Math.sin(u * Math.PI) * Math.min(1, elapsed / 1300);
    if (!low) halo(c, x, y, 9, gold, 0.34);
    c.beginPath();
    c.arc(x, y, 1.6, 0, TAU);
    c.fill();
  }
  if (flash <= 0) return;
  c.globalAlpha = fade * Math.min(1, flash / 800);
  halo(c, w / 2, peak, unit * 0.33, gold, 0.32);
  const ring = (flash - 550) / 1050;
  if (ring > 0 && ring < 1) {
    c.strokeStyle = 'rgba(255,214,146,' + 0.34 * Math.sin(Math.PI * ring) * (1 - ring) + ')';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(w / 2, peak, unit * 0.7 * (1 - (1 - ring) ** 2), 0, TAU);
    c.stroke();
  }
}
