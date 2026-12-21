import { resonance, storyState } from '../state.js';
import { TAU } from '../utils.js';

const disc = document.querySelector('.player-album');
const hearts = document.querySelector('#lights-connect');
function ring(c, x, y, r, color, alpha, line) {
  c.strokeStyle = 'rgba(' + color + ',' + alpha + ')';
  c.lineWidth = line;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
}

export function soundWaves(c, { w, h, t, energy, dark, cursor, age }) {
  const box = disc.getBoundingClientRect();
  const x = box.left + box.width / 2,
    y = box.top + box.width / 2;
  const space = Math.min(w, h) * 0.28;
  const radius = box.width / 2;
  const phase = (t / 5.8) % 1;
  const warm = dark ? '255,205,139' : '145,65,28';
  const tint = dark ? '220,231,242' : '69,99,125';
  // 单道漫反光只沿唱片外缘扩散，起止处渐隐。
  const front = radius * (1.02 + 0.58 * phase);
  const strength = Math.sin(Math.PI * phase) ** 2 * (0.057 + 0.038 * Math.min(1, energy));
  resonance.set([x, y, front, strength]);
  if (radius > 0) {
    const reach = front + radius * 0.14;
    const light = c.createRadialGradient(x, y, front - radius * 0.14, x, y, reach);
    for (const [stop, alpha] of [[0, 0], [0.48, strength], [1, 0]]) {
      light.addColorStop(stop, 'rgba(' + tint + ',' + alpha + ')');
    }
    c.fillStyle = light;
    c.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  }
  if (age < 1.4 && Math.hypot(cursor.x - x, cursor.y - y) < radius * 1.6) {
    const r = 6 + age * radius * 0.24;
    ring(c, cursor.x, cursor.y, r, warm, 0.1 * (1 - age / 1.4), 3);
  }
  if (storyState.egg === 'pulse') {
    const b = hearts.getBoundingClientRect();
    const pulse = (t % 1.4) / 1.4;
    c.save();
    c.translate(b.left + b.width / 2, b.top + b.height / 2);
    c.scale(1, 0.23);
    ring(c, 0, 0, space * 0.94 * pulse, warm, 0.32 * (1 - pulse), 4);
    c.restore();
  }
}
