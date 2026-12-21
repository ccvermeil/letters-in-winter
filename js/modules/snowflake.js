import { N } from './buffers.js';
import { floats, TAU, cos, sin, abs, min } from '../utils.js';
import { CONFIG } from '../config.js';

// 六重对称的晶体骨架。每条枝按截面分配冰蓝面心、暗边与正反两道白棱。
function crystal(type) {
  const lines = [];
  let sum = 0;
  function rod(x, y, b, c, w, z = 0) {
    const dx = b - x,
      dy = c - y,
      L = Math.hypot(dx, dy);
    sum += L * (w + 0.01);
    lines.push({ x, y, dx, dy, w, z, nx: dy / L, ny: -dx / L, end: sum });
  }
  function pair(x, y, b, c, w, z) {
    rod(x, y, b, c, w, z);
    rod(-x, y, -b, c, w, z);
  }
  function ring(r, w, z) {
    pair(0, r, 0.433013 * r, 0.75 * r, w, z);
  }
  function jewel(y, h, w, b, z = 0) {
    pair(0, y, w, y + h * 0.48, b, z);
    pair(w, y + h * 0.48, 0, y + h, b, z);
  }
  ring(0.112, 0.017, 0.024);
  ring(0.155, 0.012, -0.01);
  rod(0, 0.015, 0, 0.27, 0.032);
  if (type === 0) {
    rod(0, 0.2, 0, 1, 0.036);
    pair(0, 0.27, 0.123, 0.431, 0.022);
    pair(0, 0.36, 0.113, 0.501, 0.013);
    pair(0, 0.453, 0.242, 0.686, 0.026);
    pair(0.129, 0.577, 0.143, 0.7, 0.012);
    pair(0.148, 0.596, 0.257, 0.607, 0.011);
    pair(0, 0.584, 0.197, 0.765, 0.019);
    pair(0, 0.71, 0.133, 0.837, 0.017);
    pair(0, 0.818, 0.066, 0.889, 0.011);
    jewel(0.79, 0.209, 0.039, 0.01);
    pair(0, 0.2, 0.164, 0.284, 0.019, -0.012);
    pair(0.08, 0.241, 0.168, 0.216, 0.012);
    pair(0.164, 0.284, 0.207, 0.36, 0.014);
    pair(0.132, 0.229, 0.143, 0.154, 0.011);
  } else if (type === 1) {
    rod(0, 0.16, 0, 1, 0.021);
    ring(0.232, 0.012, 0.025);
    for (let j = 0; j < 10; j++) {
      const y = 0.245 + j * 0.068,
        l = (1 - y) * 0.32 + 0.025;
      pair(0, y, l, y + l * 0.83, 0.016 - j * 0.0008);
      if (j < 6) pair(l * 0.6, y + l * 0.498, l * 0.71, y + l * 0.89, 0.009);
    }
    pair(0, 0.124, 0.265, 0.459, 0.013, -0.035);
    for (let j = 1; j < 6; j++)
      pair(0.055 + j * 0.032, 0.096 + j * 0.055, 0.062 + j * 0.033, 0.19 + j * 0.046, 0.009);
    pair(0, 0.63, 0.041, 0.922, 0.009);
  } else {
    rod(0, 0.12, 0, 1, 0.027);
    ring(0.296, 0.019);
    ring(0.348, 0.012);
    jewel(0.196, 0.797, 0.172, 0.022, 0.004);
    jewel(0.346, 0.507, 0.112, 0.014, 0.017);
    jewel(0.415, 0.354, 0.066, 0.014, -0.02);
    pair(0, 0.42, 0.278, 0.48, 0.025, -0.025);
    pair(0.278, 0.48, 0.163, 0.601, 0.018);
    pair(0, 0.21, 0.278, 0.48, 0.017);
    pair(0.173, 0.596, 0.209, 0.727, 0.016);
    pair(0.209, 0.727, 0.064, 0.866, 0.019);
    pair(0, 0.58, 0.172, 0.58, 0.012);
  }
  const out = floats(N * 4);
  // 十二条主棱逐段等距采样，不受随机面粒子分布影响。
  const ridgeCount = Math.floor((N * 0.155) / 12),
    start = N - ridgeCount * 12;
  const spine = { x: 0, y: 0.014, dx: 0, dy: 0.981, nx: 1, ny: 0, z: 0, w: [0.036, 0.021, 0.027][type] };
  for (let i = 0; i < N; i++) {
    const sector = i % 6,
      a = (sector * TAU) / 6;
    const q = (((Math.floor(i / 6) + 0.5) * 0.61803398875) % 1) * sum;
    let k = 0;
    while (k + 1 < lines.length && lines[k].end < q) k++;
    const main = i >= start;
    const l = main ? spine : lines[k];
    const t = main
      ? (Math.floor((i - start) / 12) + 0.5) / ridgeCount
      : 1 - (l.end - q) / (l.end - (k ? lines[k - 1].end : 0));
    // 低差异截面采样。斜光下亮面和背光面沿棱线连续，不随机抽取深色点。
    const lane = (Math.floor(i / 6) * 0.41421356237 + 0.5) % 1;
    let d = 2 * lane - 1;
    const incidence = cos(a) * l.nx + sin(a) * l.ny;
    let tone = (d * incidence < 0 ? 0.59 : 0.3) + 0.086 * (1 - abs(d)) + 0.038 * cos(9 * t + k);
    if (i < N * 0.235) {
      d = (lane < 0.5 ? -1 : 1) * (0.91 + 0.09 * abs(d));
      tone = 0.095 + 0.065 * t;
    }
    if (i >= N * 0.695) {
      d = 0;
      tone = main ? 1 : 0.92;
    }
    const z = (1 - abs(d)) * (i % 12 < 6 ? 1 : -1);
    const w = l.w * min(1, 0.22 + t * 11, 0.04 + (1 - t) * 8);
    const x = l.x + t * l.dx + l.nx * w * d,
      y = l.y + t * l.dy + l.ny * w * d;
    out[i * 4] = x * cos(a) + y * sin(a);
    out[i * 4 + 1] = y * cos(a) - x * sin(a);
    // 两组交叉生长的晶枝。正面共享骨架，侧面由斜向枝构成另一个六芒轮廓。
    const layer = i % 12 < 6 ? 1 : -1,
      X = out[i * 4],
      flank = sin(a);
    const trunk = flank * y,
      spur = cos(a) * x;
    let relief;
    if (type === 0) relief = X + 0.1 * spur + 0.014 * sin(y * 12) * flank; // 冰棱随主轴起伏
    if (type === 1) relief = trunk * (0.92 + 0.08 * y) + spur * 0.86 + 0.1 * x * flank; // 羽枝向上微卷
    if (type === 2) relief = X + 0.13 * abs(x) * flank; // 棱锥的两半切面
    out[i * 4 + 2] = layer * CONFIG.depth[type] * relief + l.z + w * z * 0.68;
    out[i * 4 + 3] = tone;
  }
  return out;
}
const ice = [crystal(0), crystal(1), crystal(2)];
function miniCrystal(type) {
  const pts = [];
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6,
      s = sin(a),
      c = cos(a);
    const dot = (x, y) => pts.push(x * c + y * s, y * c - x * s);
    for (let h = 1; h <= 5; h++) dot(0, h * 0.2);
    if (type !== 2)
      for (const sign of [-1, 1]) {
        dot(0.145 * sign, 0.67);
        dot(0.27 * sign, 0.79);
        if (type === 1) dot(0.144 * sign, 0.391);
      }
    if (type === 2) {
      dot(0.17, 0.302);
      dot(0.24, 0.42);
    }
  }
  return pts;
}
const small = [miniCrystal(0), miniCrystal(1), miniCrystal(2)];

export { ice, small };
