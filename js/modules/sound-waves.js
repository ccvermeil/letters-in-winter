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
  const phase = t * 0.28;
  const warm = dark ? '255,205,139' : '145,65,28';
  const ice = dark ? '164,217,255' : '28,89,145';
  resonance.set([x, y, space, phase]);
  for (let i = -1; i < 5; i++) {
    const r = (i + 0.5 + (phase % 1)) * space;
    if (r <= 0) continue;
    const intensity = Math.min(1, r / space) * Math.max(0, 1 - r / (space * 4.45));
    ring(c, x, y, r, ice, intensity * (0.23 + 0.19 * energy), 1.5);
    ring(c, x, y, r + 4, warm, intensity * (0.045 + 0.12 * energy), 9);
  }
  if (age < 1.65) {
    const r = 8 + age * space * 0.65;
    ring(c, cursor.x, cursor.y, r, warm, 0.52 * (1 - age / 1.65), 1.8);
    ring(c, cursor.x, cursor.y, r, warm, 0.13 * (1 - age / 1.65), 9);
  }
  if (storyState.egg === 'pulse') {
    const b = hearts.getBoundingClientRect();
    const pulse = (t % 1.4) / 1.4;
    c.save();
    c.translate(b.left + b.width / 2, b.top + b.height / 2);
    c.scale(1, 0.23);
    ring(c, 0, 0, space * 1.42 * pulse, warm, 0.85 * (1 - pulse), 6);
    c.restore();
  }
}
