import { vertexCount } from './particles.js';
import { capacity, staticData } from './buffers.js';
import { floats, TAU, cos, sin } from '../utils.js';

// 树与原场景共用一批顶点。每一层有三圈交错的枝轮，主枝下垂，侧梢向外翘起。
// aFir.xyz 为落点，w 的整数部分标识针叶/灯珠/两种绕带/星芒，小数部分保留明暗或行程。
const firData = floats(capacity * 4);
let holidayCount = 0;
function* bakeFir() {
  let state = 251225;
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const signed = () => rand() * 2 - 1;
  const levels = [
    // 枝底高、枝冠高、半径、主枝数、点数占比
    [-0.84, -0.34, 0.708, 18, 0.296],
    [-0.495, -0.026, 0.59, 16, 0.25],
    [-0.175, 0.253, 0.468, 14, 0.199],
    [0.115, 0.503, 0.347, 12, 0.153],
    [0.365, 0.794, 0.222, 10, 0.102]
  ];
  const tar = firData;
  let n = 0;
  function needle(x, y, z, t) {
    const j = 4 * n++;
    tar[j] = x;
    tar[j + 1] = y;
    tar[j + 2] = z;
    tar[j + 3] = t;
  }
  const trunk = Math.floor(vertexCount * 0.022);
  for (let i = 0; i < trunk; i++) {
    const h = rand(),
      a = TAU * rand(),
      r = (0.026 + 0.007 * cos(a * 9)) * (1 - h * 0.54);
    needle(r * cos(a), -0.975 + h * 0.22, r * sin(a), 2 + rand() * 0.98);
  }
  let share = 0;
  for (const [level, [base, top, radius, arms, quota]] of levels.entries()) {
    share += quota;
    const start = n,
      end = level === 4 ? vertexCount : trunk + Math.round((vertexCount - trunk) * share);
    for (let row = 0; row < 3; row++) {
      const count = arms - row * 2;
      const cutoff = start + Math.round((end - start) * [0.48, 0.8, 1][row]);
      const before = n;
      for (let b = 0; b < count; b++) {
        const a = (TAU * (b + 0.13 * signed())) / count + level * 0.61 + row * 2.4;
        const ca = cos(a),
          sa = sin(a),
          reach = radius * [1, 0.588, 0.31][row] * (0.962 + 0.068 * signed());
        const rootY = top - (top - base) * [0.28, 0.16, 0][row];
        const tip = base + (top - base) * [0.083, 0.37, 0.62][row] + signed() * 0.028;
        const curl = 0.049 + rand() * 0.051;
        const to = before + Math.round(((cutoff - before) * (b + 1)) / count);
        const joints = 12 - row * 2;
        yield;
        while (n < to) {
          const mid = rand() < 0.25,
            twig = Math.floor(rand() * joints);
          const u = mid ? rand() : (twig + 0.44 + 0.2 * sin(7 * twig + b * 13 + level)) / joints;
          const l = mid ? 0 : rand(),
            side = rand() < 0.5 ? 1 : -1;
          const spread = l * (1 - u * 0.76) * (0.97 + 0.19 * sin(twig * 2.17 + b));
          const fork = sin(9.7 * twig + b * 3.2 + side * 2.1);
          const r = reach * (u + 0.29 * spread + 0.035 * l * fork) + signed() * 0.006;
          const cross =
            reach * (side * spread * (0.26 + 0.055 * fork) + 0.05 * sin(u * 3.14 + b) * u) + signed() * 0.009;
          const y =
            rootY +
            (tip - rootY) * u -
            curl * sin(u * Math.PI) +
            spread * (0.023 + 0.051 * sin(twig * 2.3 + side)) +
            0.029 * l -
            0.065 * l * l * u +
            0.036 * u ** 7 +
            0.013 * l * fork +
            signed() * 0.009;
          const snow = !mid && l > 0.44 && u > 0.4 && fork > 0.06 && rand() < 0.54;
          const light = 0.075 + 0.29 * u + 0.26 * l + 0.15 * rand() + 0.17 * (mid ? 1 : 0);
          needle(
            ca * r - sa * cross,
            y,
            sa * r + ca * cross,
            rand() < 0.019 && u > 0.39 ? 1 + rand() * 0.95 : snow ? 0.94 + 0.05 * rand() : light
          );
        }
      }
    }
  }
  // 打散索引，避免雪晶按原来的六条主棱整块移动。
  for (let i = vertexCount - 1; i >= 0; i--) {
    if (i % 1024 === 0) yield;
    const j = Math.floor(rand() * (i + 1));
    for (let k = 0; k < 4; k++) {
      const value = tar[i * 4 + k];
      tar[i * 4 + k] = tar[j * 4 + k];
      tar[j * 4 + k] = value;
    }
  }
  let countSoFar = vertexCount;
  function extra(x, y, z, t, style) {
    const j = countSoFar++;
    firData[j * 4] = x;
    firData[j * 4 + 1] = y;
    firData[j * 4 + 2] = z;
    firData[j * 4 + 3] = t;
    staticData[j * 20 + 16] = rand() * TAU;
    staticData[j * 20 + 17] = rand();
    staticData[j * 20 + 18] = 7;
    staticData[j * 20 + 19] = style;
  }
  // 两条同向螺旋，银丝与金带错开。按弧长近似采样，靠近树尖收细。
  for (let k = 0; k < 2; k++) {
    // 外圈更长，分配更多采样。内芯连续，边缘随机铺开，避免整齐的点阵。
    const count = k ? 2240 : 2600;
    for (let i = 0; i < count; i++) {
      if (i % 256 === 0) yield;
      const t = (1 - Math.sqrt(1 - (0.985 * i) / (count - 1))) / (1 - Math.sqrt(0.015));
      const a = TAU * (4.24 * t + 0.018 * sin(10 * t)) + 0.55 + k * 2.29;
      const r = 0.715 - 0.619 * t - 0.087 * t ** 8;
      const y = -0.857 + 1.657 * t + 0.024 * sin(2 * a + 0.7) * sin(t * Math.PI);
      extra(r * cos(a), y, r * sin(a), 3 + k + t * 0.999, 1);
      if (!k) {
        const f = rand() < 0.28 ? 1 : rand(),
          dr = f * 0.037 * cos(a * 0.72) * (1 - t * 0.7);
        const dy = f * 0.043 * (0.83 + 0.55 * sin(a * 0.72)) * (1 - t * 0.7);
        extra((r + dr) * cos(a), y + dy, (r + dr) * sin(a), 3 + t * 0.999, 0);
      }
      if (i % 7 === 0) extra(r * cos(a), y, r * sin(a), 3 + k + t * 0.999, 2);
    }
  }
  // 枝梢挂饰，各层错开，保留树的负空间
  levels.forEach(([base, top, radius, arms], layer) => {
    const count = arms - 5;
    for (let j = 0; j < count; j++) {
      const a = (TAU * (j + 0.18 * signed())) / count + layer * 1.83;
      const r = radius * (0.88 + 0.065 * signed()),
        y = base + 0.054 + 0.032 * signed();
      for (let k = 0; k < 5; k++)
        extra(r * cos(a), y, r * sin(a), (j % 5 === 1 ? 10 : j % 3 === 0 ? 8 : 9) + (y + 0.98) / 1.8, k);
    }
  });
  // 八个尖角由实心收束至细尖，始终正对镜头。
  for (let ray = 0; ray < 8; ray++) {
    const a = (ray * Math.PI) / 4,
      len = ray % 2 ? 0.06 : ray % 4 ? 0.087 : 0.113;
    for (let j = 0; j < 70; j++) {
      const f = (j + 0.5) / 70,
        r = len * f,
        w = (j % 3 ? signed() : j % 2 ? 1 : -1) * 0.018 * (1 - f) ** 2;
      extra(r * cos(a) - w * sin(a), 0.872 + r * sin(a) + w * cos(a), 0, 5 + f * 0.99, 0);
    }
  }
  for (let j = 0; j < 3; j++) extra(0, 0.872, 0, 6, j);
  // 结尾远景与树同一批绘制，不改原有三层粒子的落点。
  for (let i = 0; i < 224; i++) extra(rand(), rand(), rand(), 7, i % 9 === 0 ? 1 : 0);
  // 地面只取下层积雪、灯珠和灯带的真实落点。上限 496，复用预留顶点。
  const sourceEnd = countSoFar;
  let branches = 0, ribbons = 0;
  for (let i = 0; i < sourceEnd; i++) {
    const j = i * 4, y = tar[j+1], type = Math.floor(tar[j+3]);
    if (y > -.24 || type === 2) continue;
    if (type < 2 && branches < 216 && (type === 1 || tar[j+3] > .91)) {
      extra(tar[j], y, tar[j+2], 11 + (tar[j+3] - type), type);
      branches++;
    } else if ((type === 3 || type === 4) && i % 17 === 0 && ribbons < 280) {
      extra(tar[j], y, tar[j+2], 12 + tar[j+3] - type, type);
      ribbons++;
    }
  }
  if (countSoFar > capacity) throw Error('Tree vertex budget exceeded');
  holidayCount = countSoFar;
}

export { firData, holidayCount, bakeFir };
