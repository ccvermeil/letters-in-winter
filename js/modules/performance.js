import { canvas, reduced, tablet, pocket } from './elements.js';
import { preset, N, D, F, uniforms, first, copies } from './buffers.js';
import { gl } from './gpu.js';
import { vertexCount } from './particles.js';
import { holidayCount } from './tree-geometry.js';
import { quality, viewState, renderState, resetBudget } from '../state.js';
import { CONFIG } from '../config.js';
import { min, sqrt, max, clamp } from '../utils.js';

// 调整绘制倍率和粒子索引，保留原有坐标、网格与构图。

const ratios = [1, 0.85, 0.7, 0.6];
function resolution() {
  quality.compactDraw = desiredCount() < N;
  if (quality.lightMesh && quality.lightMesh.count !== desiredCount()) {
    gl.deleteBuffer(quality.lightMesh.handle);
    quality.lightMesh = null;
  }
  const profile = tablet.matches ? CONFIG.tablet : pocket.matches ? CONFIG.mobile : null;
  const cap = min(
    quality.airMode ? quality.airDpr : Infinity,
    profile ? profile.maxDpr : Infinity,
    devicePixelRatio || 1,
    preset.pixelRatio,
    sqrt((profile?.pixelBudget || 4300000) / (viewState.W * viewState.H))
  );
  viewState.dpr = quality.airMode
    ? cap
    : profile
      ? min(cap, profile.ratios[quality.qualityStep])
      : min(cap, max(CONFIG.adaptive.floor, cap * ratios[quality.qualityStep]));
  const w = max(1, Math.round(viewState.W * viewState.dpr)),
    h = max(1, Math.round(viewState.H * viewState.dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  if (renderState.ok) {
    gl.viewport(0, 0, w, h);
    gl.uniform1f(uniforms.Dpr, viewState.dpr);
  }
}
function adapt(dt) {
  const c = CONFIG.adaptive;
  if (!c.enabled || reduced.matches || document.hidden) return;
  if (quality.cooldown > 0) {
    quality.cooldown -= dt;
    return;
  }
  quality.average += (min(dt * 1000, 80) - quality.average) * (1 - Math.exp(-dt * 3));
  quality.slowFor = quality.average > c.slowMs ? quality.slowFor + dt : 0;
  quality.fastFor = quality.average < c.fastMs ? quality.fastFor + dt : 0;
  if (quality.airMode) {
    // 手势独立预算，2 秒降一档，6 秒才回升。保持普通模式原有的自适应档位。
    const g = CONFIG.gestures,
      delta = quality.slowFor >= c.downSec ? -1 : quality.fastFor >= c.upSec ? 1 : 0;
    if (delta) {
      const value = clamp(Math.round((quality.airDpr + delta * 0.05) * 100) / 100, g.minDpr, g.dpr);
      if (value !== quality.airDpr) {
        quality.airDpr = value;
        resetBudget();
        quality.cooldown = c.cooldown;
        resolution();
      }
    }
    return;
  }
  let step = quality.qualityStep;
  if (quality.slowFor >= c.downSec) step = min(step + 1, ratios.length - 1);
  if (quality.fastFor >= c.upSec) step = max(step - 1, 0);
  if (step !== quality.qualityStep) {
    quality.qualityStep = step;
    quality.slowFor = quality.fastFor = 0;
    quality.average = 16.67;
    quality.cooldown = c.cooldown;
    resolution();
  }
}
// 低档索引只在开启时创建，保留原顶点、弹簧与形态进度。
function desiredCount() {
  if (quality.airMode) return min(N, CONFIG.particlePresets.low.count);
  const profile = tablet.matches ? CONFIG.tablet : pocket.matches ? CONFIG.mobile : null;
  if (profile) return min(N, profile.counts[quality.qualityStep]);
  return Math.round(N * CONFIG.adaptive.desktopCounts[quality.qualityStep]);
}
function thinScene() {
  const low = CONFIG.particlePresets.low,
    ids = new Uint16Array(holidayCount || vertexCount);
  let n = 0,
    seed = 2512;
  function take(start, length, count) {
    count = min(length, count);
    for (let k = 0; k < count; k++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const i = start + Math.floor(((k + seed / 4294967296) * length) / count);
      for (let j = 0; j < copies[i]; j++) ids[n++] = first[i] + j;
    }
  }
  take(N, F, low.snow);
  take(N + F, D, low.dust);
  take(0, N, desiredCount());
  const normal = n;
  for (let i = vertexCount; i < holidayCount; i++) ids[n++] = i;
  const handle = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, handle);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ids.subarray(0, n), gl.STATIC_DRAW);
  return { handle, normal, festive: n, count: desiredCount() };
}

export { resolution, adapt, desiredCount, thinScene };
