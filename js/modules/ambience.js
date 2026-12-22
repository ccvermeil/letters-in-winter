import { storyState, quality, resonance, viewState } from '../state.js';
import { reduced } from './elements.js';
import { soundWaves } from './sound-waves.js';
import { aurora } from './aurora.js';
import { winterWind } from './winter-wind.js';

const layer = document.querySelector('#ambience-layer');
const ctx = layer.getContext('2d');
const lake = document.querySelector('.note-inlet');
const draw = [null, soundWaves, aurora, winterWind];
const cursor = { x: 0, y: 0, time: -Infinity };
const trail = [];
let clearedAlbum = null;
let active = 0,
  last = -Infinity,
  start = 0;

function point(e) {
  if (!active || reduced.matches) return;
  if (active === 2 && storyState.egg !== 'letter' && storyState.storyTime - cursor.time < 800) {
    const previous = trail[trail.length - 1];
    if (!previous || cursor.time - previous.time > 55) {
      trail.push({ ...cursor });
      if (trail.length > 8) trail.shift();
    }
  }
  cursor.x = e.clientX;
  cursor.y = e.clientY;
  cursor.time = storyState.storyTime;
}
for (const name of ['pointerdown', 'pointermove']) {
  window.addEventListener(name, point, { passive: true, capture: true });
}

// 复用章节时钟，后台、首幕和减少动态效果模式不绘制。
export function updateAmbience(now, energy) {
  const act = reduced.matches || !ctx ? 0 : storyState.act;
  if (act !== active) {
    clearedAlbum = null;
    resonance.fill(0);
    trail.length = 0;
    lake.classList.remove('ambience-lake');
    cursor.time = last = -Infinity;
    start = now;
    active = act;
    layer.classList.toggle('ambience-active', !!act);
    layer.classList.remove('ambience-reading');
  }
  if (!act) return;
  const reading = storyState.egg === 'letter';
  const low = quality.qualityStep >= 2;
  if (now - last < (reading ? 240 : low ? 90 : 40)) return;
  last = now;
  const w = innerWidth,
    h = innerHeight;
  const scale = Math.min(1, (low ? 540 : 1080) / Math.max(w, h));
  const width = Math.ceil(w * scale),
    height = Math.ceil(h * scale);
  if (layer.width !== width || layer.height !== height) {
    layer.width = width;
    layer.height = height;
  }
  layer.classList.toggle('ambience-reading', reading);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  // 唱片最大光弧半径为 1.28r。进出心跳、切幕或重排时完整清屏。
  const album = act === 1 && storyState.egg !== 'pulse' ? viewState.albumBox : null;
  if (album && album === clearedAlbum) {
    const pad = album.width * .17 + 8;
    ctx.clearRect(album.left - pad, album.top - pad, album.width + pad * 2, album.width + pad * 2);
  } else ctx.clearRect(0, 0, width / scale, height / scale);
  clearedAlbum = album;
  const dark = document.documentElement.dataset.theme === 'dark';
  const age = (now - cursor.time) / 1000;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (now - start) / 900);
  draw[act](ctx, {
    w,
    h,
    t: (now - start) / 1000,
    low,
    dark,
    energy,
    cursor,
    age,
    lake,
    reading,
    halo,
    trail,
    now
  });
  ctx.restore();
}

function halo(c, x, y, r, color, power) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, 'rgba(' + color + ',' + power + ')');
  gradient.addColorStop(1, 'rgba(' + color + ',0)');
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
