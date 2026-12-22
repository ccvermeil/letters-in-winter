import { resonance, storyState, viewState } from '../state.js';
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
let cycle = 0;
let presence = 0;
let crest = 0;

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
  const box = viewState.albumBox || disc.getBoundingClientRect();
  const radius = box.width / 2;
  if (!radius) {
    resonance.fill(0);
    return;
  }
  const x = box.left + radius,
    y = box.top + radius;
  const space = Math.min(w, h) * 0.28;
  const silver = dark ? '202,235,255' : '48,109,151';
  const tint = dark ? '194,222,250' : '64,98,136';
  const compact = w <= 600 || h <= 490 || low;
  const playing = document.documentElement.classList.contains('player-playing');
  const level = playing ? Math.min(1, energy) : 0;
  const reset = t === 0 || t < lastTime || t - lastTime > 1;
  const dt = reset ? 0 : t - lastTime;
  if (reset) { cycle = .12; presence = 0; crest = 0; accent = 0; }
  const phase = sample(t, level);
  const swell = playing && phase < 1 ? accent * Math.sin(Math.PI * phase) ** 2 : 0;
  // 平滑显示和隐去各层，避免响度越过阈值时跳变。
  presence += ((playing ? 1 : 0) - presence) * (1 - Math.exp(-dt * 4));
  crest += (Math.min(1, Math.max(0, (level - .62) * 4 + .48 * swell)) - crest) * (1 - Math.exp(-dt * 5));
  cycle = (cycle + dt * (.29 + .14 * level + .07 * swell)) % 1;
  const breath = .5 - .5 * Math.cos(t * 1.16);
  const angle = 3.91 + .22 * Math.sin(t * .53);
  const rim = radius * (1.026 + presence * (.014 * breath + .016 * level));
  const width = Math.max(1.4, radius * .012, low ? Math.max(w,h) / 540 : 0);
  const gain = presence * (compact ? .80 : 1);
  const range = .15 + .13 * Math.min(1, level + .24 * swell);
  const front = radius * (1.03 + (range - .03) * phase * (2 - phase));
  resonance[0] = x; resonance[1] = y; resonance[2] = front; resonance[3] = .085 * swell;
  glimmer(c,x,y,rim,angle,1.09,'245,222,170',.17 + gain * (.32 + .12 * breath + .2 * level),width);
  if (gain > .01) {
    glimmer(c,x,y,rim,angle+.17,.56,'255,241,208',gain * (.19 + .55 * swell),width * 1.22);
    if (!compact) glimmer(c,x,y,rim,angle,1.19,'189,136,72',gain * (.08 + .08 * level),radius * .073);
    // 两道相错的弧线。高潮时第三道光从上缘掠过，避开下方曲名。
    const count = compact ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const mix = i === 0 ? 1 : i === count - 1 ? crest : Math.min(1,Math.max(0,(level-.14)*4 + .42*swell));
      if (mix < .015) continue;
      const u = (cycle + (i === 1 ? .5 : i === 2 ? .24 : 0)) % 1;
      const r = radius * (1.035 + (range - .035) * u * (2 - u));
      const power = gain * mix * Math.sin(Math.PI * u) * (1 - .42*u);
      const a = angle + (i === 1 ? -.26 : i === 2 ? .43 : 0) + .12*u;
      const span = 1.08 - .25*u - .10*i;
      glimmer(c,x,y,r,a,span,'221,183,115',power * (.68 + .30*swell),width * .96);
      if (!compact) glimmer(c,x,y,r,a,span,'189,136,72',power * .105,radius*.049);
      if (i === 2) {
        for (let j=0; j<4; j++) {
          const theta = a + (j-1.5)*.32;
          const size = (.95 + .65*Math.sin(12*u+j*4)) * power;
          c.fillStyle = '#fff1d0';
          c.beginPath();
          c.arc(x + r*Math.cos(theta),y + r*Math.sin(theta),size,0,TAU);
          c.fill();
        }
      }
    }
  }
  // 指针只点亮靠近它的一小段盘沿。
  if (age < 1.4 && Math.hypot(cursor.x - x, cursor.y - y) < radius * 1.42) {
    const direction = Math.atan2(cursor.y - y, cursor.x - x);
    const fade = (1 - age / 1.4) ** 2;
    glimmer(c,x,y,rim+radius*.01,direction,.34+.35*age,'255,241,208',.68*fade,width*1.55);
  }
  if (storyState.egg === 'pulse') {
    const b = hearts.getBoundingClientRect();
    const pulse = (t % 2.45) / 2.45;
    c.save();
    c.translate(b.left + b.width / 2, b.top + b.height / 2);
    c.scale(1, 0.23);
    ring(c, 0, 0, space * 0.94 * pulse, silver, 0.24 * Math.sin(Math.PI * pulse), 3);
    c.restore();
  }
}
