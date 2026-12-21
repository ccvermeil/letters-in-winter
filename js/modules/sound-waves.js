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

// 用短期响度与慢速平均值的差识别乐句起音，避免每帧重复触发。
let baseline = 0;
let lastTime = 0;
let onset = -Infinity;
let accent = 0;

function sample(t, energy) {
  if (t === 0 || t < lastTime || t - lastTime > 1) {
    baseline = energy;
    lastTime = t;
    onset = -Infinity;
  }
  const rise = energy - baseline;
  baseline += rise * (1 - Math.exp((lastTime - t) * 1.7));
  lastTime = t;
  if (rise > 0.045 && t - onset > 1.75) {
    onset = t;
    accent = Math.min(1, rise * 6);
  }
  return Math.min(1, (t - onset) / 1.75);
}

// 渐隐弧光只沿盘沿出现，留出唱片下方曲名的位置。
function glimmer(c, x, y, radius, angle, span, color, strength, width) {
  const dx = -Math.sin(angle) * radius * Math.sin(span);
  const dy = Math.cos(angle) * radius * Math.sin(span);
  const gradient = c.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
  gradient.addColorStop(0, `rgba(${color},0)`);
  gradient.addColorStop(0.5, `rgba(${color},${strength})`);
  gradient.addColorStop(1, `rgba(${color},0)`);
  c.strokeStyle = gradient;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, radius, angle - span, angle + span);
  c.stroke();
}

export function soundWaves(c, { w, h, t, energy, dark, cursor, age, low }) {
  const box = disc.getBoundingClientRect();
  const radius = box.width / 2;
  if (!radius) {
    resonance.fill(0);
    return;
  }
  const x = box.left + radius,
    y = box.top + radius;
  const space = Math.min(w, h) * 0.28;
  const warm = dark ? '255,211,148' : '145,65,28';
  const tint = dark ? '194,222,250' : '64,98,136';
  const level = Math.min(1, energy);
  const phase = sample(t, level);
  const swell = phase < 1 ? accent * Math.sin(Math.PI * phase) ** 2 : 0;
  const breath = 0.5 - 0.5 * Math.cos(t * 1.16);
  const rim = radius * (1.045 + 0.022 * breath + 0.036 * level);
  const front = radius * (1.055 + 0.34 * (1 - (1 - phase) ** 2));
  const strength = 0.085 * swell;
  resonance.set([x, y, front, strength]);

  // 常驻的冷光贴近外缘，随音乐增强的暖光沿左上缘缓慢移动。
  const angle = 3.86 + 0.27 * Math.sin(t * 0.53);
  const width = Math.max(1.4, radius * 0.013);
  glimmer(c, x, y, rim, angle, 1.19, tint, 0.14 + 0.07 * breath + 0.15 * level, width);
  glimmer(c, x, y, rim, angle + 0.18, 0.65, warm, 0.08 + 0.26 * level, width * 1.25);
  if (!low) {
    glimmer(c, x, y, rim, angle, 1.3, tint, 0.04 + 0.04 * level, radius * 0.095);
  }
  if (strength > 0) {
    glimmer(c, x, y, front, angle, 1.25, warm, strength * 1.65, width);
    glimmer(c, x, y, front, angle, 1.25, tint, strength * 0.68, radius * 0.12);
  }

  // 指尖扫过时只照亮相应方向的纹路，不在指针下画整圈。
  const distance = Math.hypot(cursor.x - x, cursor.y - y);
  if (age < 1.4 && distance < radius * 1.42) {
    const direction = Math.atan2(cursor.y - y, cursor.x - x);
    const fade = (1 - age / 1.4) ** 2;
    glimmer(c, x, y, rim + radius * 0.1 * age, direction, 0.35 + age * 0.45, warm, 0.5 * fade, width * 1.6);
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
