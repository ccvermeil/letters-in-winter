import { root, menu, reduced } from './elements.js';
import {
  N,
  D,
  F,
  total,
  first,
  copies,
  kicks,
  strips,
  offset,
  strand,
  bend,
  braid,
  phase,
  size,
  spring,
  drag,
  CELL,
  next,
  px,
  py,
  dx,
  dy,
  vx,
  vy,
  seeds,
  pendingRot,
  velocity,
  pointers
} from './buffers.js';
import { ice } from './snowflake.js';
import { request } from './frames.js';
import { waterWord } from './tide.js';
import { floats, smooth, DEG, clamp, min, abs, max, sin, cos, sqrt } from '../utils.js';
import { storyState, motion, viewState, renderState } from '../state.js';
import { CONFIG } from '../config.js';

const weights = floats(7),
  from = floats(7);
weights[0] = 1;
function choose(id) {
  if (storyState.tree) return;
  if (id === motion.target) return;
  from.set(weights);
  motion.scatterStart = motion.scatter;
  // 限位立即生效，超出的视觉倾角随变形平滑归零。
  const oldAngle = motion.pitch + motion.returnPitch * (1 - smooth(motion.progress));
  const bound = (id < 3 ? CONFIG.pitchDegrees.snow : CONFIG.pitchDegrees.ribbon) * DEG;
  motion.pitch = clamp(oldAngle, -bound, bound);
  motion.returnPitch = oldAngle - motion.pitch;
  motion.target = id;
  motion.progress = 0;
  root.classList.toggle('particle-silk', id >= 3);
  if (id >= 3) motion.settling = null;
  motion.settleArmed = id < 3;
  if (id < 3) motion.lastSnow = id;
  else motion.lastSilk = id - 3;
  menu.childNodes.forEach((el, i) => el.setAttribute('aria-pressed', String(i === id)));
  request();
}
function morph(dt) {
  if (motion.progress === 1) return;
  motion.progress = reduced.matches ? 1 : min(1, motion.progress + (dt * 1000) / CONFIG.morphMs);
  const f = smooth(motion.progress);
  for (let j = 0; j < 7; j++) weights[j] = from[j] * (1 - f) + (j === motion.target ? f : 0);
  motion.scatter =
    (1 - f) * motion.scatterStart +
    4 * f * (1 - f) * (motion.target < 3 || from[0] + from[1] + from[2] > 0.01 ? 0.11 : 0.012);
}
const activeIds = new Int32Array(total),
  awake = new Uint8Array(total);
function integrate(dt) {
  for (let n = motion.activeCount - 1; n >= 0; n--) {
    const i = activeIds[n],
      k = spring[i],
      d = drag[i];
    vx[i] -= (k * dx[i] + d * vx[i]) * dt;
    vy[i] -= (k * dy[i] + d * vy[i]) * dt;
    dx[i] += vx[i] * dt;
    dy[i] += vy[i] * dt;
    if (abs(dx[i]) + abs(dy[i]) + abs(vx[i]) + abs(vy[i]) < 0.09) {
      dx[i] = dy[i] = vx[i] = vy[i] = 0;
      awake[i] = 0;
      activeIds[n] = activeIds[--motion.activeCount];
    }
    const a = first[i] * 2,
      b = a + copies[i] * 2;
    for (let j = a; j < b; j += 2) {
      kicks[j] = dx[i];
      kicks[j + 1] = dy[i];
    }
    motion.dirtyStart = min(motion.dirtyStart, a);
    motion.dirtyEnd = max(motion.dirtyEnd, b);
    if (i < N) motion.gridDirty = true;
  }
}
// 主体与远景分开缓存，飘雪绝不触发雪晶重建。CPU 只在命中测试时重投影。

function indexPoint(i, x, y, bins) {
  x += dx[i];
  y += dy[i];
  px[i] = x;
  py[i] = y;
  if (x < 0 || y < 0 || x >= viewState.W || y >= viewState.H) return;
  const cell = ((y / CELL) | 0) * motion.nx + ((x / CELL) | 0);
  next[i] = bins[cell];
  bins[cell] = i;
}
function ensureGrid() {
  if (motion.gridDirty) {
    motion.heads.fill(-1);
    projectHits();
    motion.gridDirty = false;
  }
  if (motion.skyTime === renderState.clock) return;
  motion.skyHeads.fill(-1);
  motion.skyTime = renderState.clock;
  for (let j = 0; j < F + D; j++) {
    const i = N + j,
      a = seeds[j * 3],
      b = seeds[j * 3 + 1],
      z = seeds[j * 3 + 2],
      p = phase[i];
    const x =
      j < F
        ? a * (viewState.W + 50) - 25 + sin(p + renderState.clock * 0.34) * 27
        : a * viewState.W + sin(p + renderState.clock * 0.16) * (9 + z * 21);
    const y =
      j < F
        ? ((b * (viewState.H + 56) + renderState.clock * (9 + z * 19)) % (viewState.H + 56)) - 28
        : b * viewState.H + cos(p + renderState.clock * 0.21) * (13 + z * 17);
    indexPoint(i, x, y, motion.skyHeads);
  }
}
function sweep(x0, y0, x1, y1) {
  if (storyState.tree || !renderState.ok || reduced.matches) return;
  if (storyState.act === 0) waterWord(x1, y1, x0, y0);
  ensureGrid();
  const ax = x1 - x0,
    ay = y1 - y0,
    L = ax * ax + ay * ay;
  if (L < 0.01) return;
  const r = clamp(viewState.radius * 0.255, 39, 84),
    speed = sqrt(L);
  const xMin = max(0, Math.floor((min(x0, x1) - r) / CELL)),
    xMax = min(motion.nx - 1, Math.floor((max(x0, x1) + r) / CELL));
  const yMin = max(0, Math.floor((min(y0, y1) - r) / CELL)),
    yMax = min(motion.ny - 1, Math.floor((max(y0, y1) + r) / CELL));
  for (let y = yMin; y <= yMax; y++)
    for (let x = xMin; x <= xMax; x++) {
      for (let layer = 0; layer < 2; layer++)
        for (let i = (layer ? motion.skyHeads : motion.heads)[y * motion.nx + x]; i !== -1; i = next[i]) {
          const a = px[i] - x0,
            b = py[i] - y0,
            t = clamp((a * ax + b * ay) / L, 0, 1);
          const rx = a - ax * t,
            ry = b - ay * t,
            rr = rx * rx + ry * ry;
          if (rr >= r * r) continue;
          if (!awake[i]) {
            awake[i] = 1;
            activeIds[motion.activeCount++] = i;
          }
          const dist = sqrt(rr) + 0.2,
            falloff = 1 - dist / r;
          const strength = min(590, 12 * speed) * falloff * falloff * (0.58 + size[i]) * (i >= N ? 0.58 : 1);
          vx[i] = clamp(vx[i] + strength * (rx / dist + (ax / speed) * 0.58), -870, 870);
          vy[i] = clamp(vy[i] + strength * (ry / dist + (ay / speed) * 0.58), -870, 870);
        }
    }
}
function settleCrystal(dt) {
  if (pointers.size || motion.target >= 3 || reduced.matches) {
    motion.settling = null;
    return;
  }
  if (
    !motion.settling &&
    motion.settleArmed &&
    motion.glide >= CONFIG.glideSeconds &&
    abs(pendingRot.yaw) < 0.0001
  ) {
    motion.settleArmed = false;
    const front = Math.round(motion.yaw / Math.PI) * Math.PI,
      delta = motion.yaw - front;
    if (abs(delta) > CONFIG.settle.threshold * DEG) {
      motion.settling = {
        start: motion.yaw,
        end: front + Math.sign(delta) * CONFIG.settle.destination * DEG,
        t: 0
      };
    }
    return;
  }
  if (!motion.settling) return;
  const r = motion.settling;
  r.t = min(1, r.t + dt / CONFIG.settle.seconds);
  motion.yaw = r.start + (r.end - r.start) * smooth(r.t);
  if (r.t === 1) motion.settling = null;
}
function rotation(dt) {
  const follow = 1 - Math.exp(-23 * dt),
    limit = (motion.target < 3 ? CONFIG.pitchDegrees.snow : CONFIG.pitchDegrees.ribbon) * DEG;
  motion.yaw += pendingRot.yaw * follow;
  motion.pitch += pendingRot.pitch * follow;
  pendingRot.yaw *= 1 - follow;
  pendingRot.pitch *= 1 - follow;
  if (!pointers.size && motion.glide < CONFIG.glideSeconds) {
    // 跨过阻尼分界时分别积分，避免低帧率缩短滑行距离。
    const f = CONFIG.damping,
      end = min(motion.glide + dt, CONFIG.glideSeconds);
    const t1 = max(0, min(end, f.split) - motion.glide),
      t2 = end - motion.glide - t1;
    const a = Math.exp(-f.first * t1),
      b = Math.exp(-f.last * t2);
    const travel = (1 - a) / f.first + (a * (1 - b)) / f.last;
    motion.yaw += velocity.yaw * travel;
    motion.pitch += velocity.pitch * travel;
    velocity.yaw *= a * b;
    velocity.pitch *= a * b;
    motion.glide = end;
  }
  if (!pointers.size && motion.glide >= CONFIG.glideSeconds) {
    velocity.yaw = velocity.pitch = 0;
    if (!storyState.tree) settleCrystal(dt);
  }
  if (abs(motion.pitch) > limit) {
    motion.pitch = clamp(motion.pitch, -limit, limit);
    pendingRot.pitch = velocity.pitch = 0;
  }
  motion.camera += (motion.cameraGoal - motion.camera) * (1 - Math.exp(-10 * dt));
}
function projectHits() {
  const w0 = weights[0],
    w1 = weights[1],
    w2 = weights[2],
    ribbon = renderState.silkWeight;
  const A = ice[0],
    B = ice[1],
    C = ice[2];
  for (let i = 0; i < N; i++) {
    const n = i * 4,
      s = size[i],
      p = phase[i];
    let x = A[n] * w0 + B[n] * w1 + C[n] * w2;
    let y = A[n + 1] * w0 + B[n + 1] * w1 + C[n + 1] * w2;
    let z = A[n + 2] * w0 + B[n + 2] * w1 + C[n + 2] * w2;
    if (ribbon) {
      const col = offset[i] | 0,
        k = col * 10,
        f = offset[i] - col;
      const q = strand[i],
        side = braid[i],
        interp = 1 - f;
      x +=
        strips[k] * interp +
        strips[k + 10] * f +
        q * (strips[k + 7] * interp + strips[k + 17] * f) +
        bend[i] * 0.017 * ribbon;
      y +=
        (strips[k + 1] + q * strips[k + 3] + side * strips[k + 5]) * interp +
        (strips[k + 11] + q * strips[k + 13] + side * strips[k + 15]) * f +
        bend[i] * 0.009 * ribbon;
      z +=
        (strips[k + 2] + q * strips[k + 4] + side * strips[k + 6]) * interp +
        (strips[k + 12] + q * strips[k + 14] + side * strips[k + 16]) * f +
        q * q * strips[k + 9];
    }
    if (motion.scatter > 0) {
      x += motion.scatter * bend[i];
      y += motion.scatter * (s - 0.5);
      z += motion.scatter * (p - 3);
    }
    const X = x * renderState.cy + z * renderState.sy,
      Z = z * renderState.cy - x * renderState.sy,
      Y = y * renderState.cp - Z * renderState.sp,
      depth = Z * renderState.cp + y * renderState.sp;
    const perspective = 1 / (1 - depth * viewState.viewZ),
      factor = viewState.fitted * perspective;
    indexPoint(i, viewState.viewX + X * factor, viewState.viewY - Y * factor, motion.heads);
  }
}

export { weights, choose, morph, integrate, sweep, rotation };
