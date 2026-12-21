import {
  rnd,
  N,
  D,
  F,
  total,
  first,
  copies,
  staticData,
  cols,
  offset,
  strand,
  bend,
  sheen,
  braid,
  phase,
  size,
  spring,
  drag,
  seeds
} from './buffers.js';
import { ice, small } from './snowflake.js';
import { TAU, sqrt, sin, abs } from '../utils.js';

let vertexCount = 0;
// 固定槽位：远景、星尘、主体，共用一组属性与一次 drawArrays。
function bakeVertices() {
  function write(i, kind, value, x = 0, y = 0) {
    if (!copies[i]) first[i] = vertexCount;
    copies[i]++;
    const j = vertexCount++ * 20;
    if (i < N) {
      for (let h = 0; h < 3; h++) for (let c = 0; c < 4; c++) staticData[j + 4 * h + c] = ice[h][i * 4 + c];
      staticData[j + 12] = (offset[i] * 2) / cols - 1;
      staticData[j + 13] = strand[i];
      staticData[j + 14] = bend[i];
      staticData[j + 15] = braid[i];
    } else {
      const k = (i - N) * 3;
      staticData[j] = seeds[k];
      staticData[j + 1] = seeds[k + 1];
      staticData[j + 2] = seeds[k + 2];
      staticData[j + 4] = x;
      staticData[j + 5] = y;
    }
    staticData[j + 16] = phase[i];
    staticData[j + 17] = size[i];
    staticData[j + 18] = kind;
    staticData[j + 19] = value;
  }
  for (let j = 0; j < F; j++) {
    const pts = small[j % 3];
    for (let k = 0; k < pts.length; k += 2) write(N + j, 3, j % 3, pts[k], pts[k + 1]);
  }
  for (let j = 0; j < D; j++) {
    const i = N + F + j,
      gold = (j + 0.5) / D;
    if (gold < 0.108) write(i, 5, gold);
    write(i, 4, gold);
    if ((size[i] > 0.89 && size[i] <= 0.96) || (gold < 0.108 && size[i] > 0.7)) write(i, 6, gold);
  }
  for (let i = 0; i < N; i++) {
    write(i, 0, sheen[i]);
    if (i % 15 === 0) write(i, 1, sheen[i]);
    if (i % 257 === 0) write(i, 2, sheen[i]);
  }
}
for (let i = 0; i < total; i++) {
  phase[i] = rnd() * TAU;
  size[i] = rnd();
  spring[i] = 36 + rnd() * 79;
  drag[i] = 1.09 * sqrt(spring[i]);
  if (i < N) {
    // 分层随机采样。不同长度的细丝沿经向错开，边缘与亮丝加密。
    const u = (i * 0.75487766625 + rnd() * 0.012) % 1,
      lane = rnd();
    offset[i] = u * cols;
    const curl = sin(u * 10.8) * 0.047;
    let q = 2 * rnd() - 1;
    if (lane < 0.13) q = (rnd() < 0.5 ? -1 : 1) * (0.95 + 0.045 * rnd());
    else if (lane < 0.3) q = (rnd() < 0.5 ? -0.48 : 0.38) + curl + (rnd() - 0.5) * 0.052;
    else q += 0.065 * sin(8 * q + 3 * u) * (1 - abs(q));
    strand[i] = q;
    braid[i] = rnd() < 0.5 ? -1 : 1;
    sheen[i] = lane < 0.3 ? 0.76 + 0.24 * rnd() : 0.08 * rnd();
    bend[i] = rnd() - 0.5;
  }
}
for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();

export { vertexCount, bakeVertices };
