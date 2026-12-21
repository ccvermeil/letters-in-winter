import { cols, strips } from './buffers.js';
import { weights } from './physics.js';
import { motion, viewState } from '../state.js';
import { sin, cos } from '../utils.js';

function silkColumns() {
  const t = motion.phaseTime;
  const a = weights[3],
    b = weights[4],
    c = weights[5],
    d = weights[6];
  for (let k = 0; k <= cols; k++) {
    const u = (k / cols) * 2 - 1,
      v = Math.PI * u,
      s = sin(v * 1.24 - t),
      h = cos(v * 1.24 - t);
    const wave = sin(2 * v + t * 0.85),
      turn = cos(2 * v + t * 0.85),
      fold = sin(1.56 * v - t * 0.65);
    const r = (0.6 + 0.4 * cos(v * 0.83)) * (0.32 + 0.055 * wave);
    const twist = v * 1.3 + t * 0.68,
      split = 1.52 * v - t;
    // 轻纱、双螺旋、回环、极光。切换时相位和每个粒子的经纬坐标保持不变。
    const j = k * 10;
    strips[j] = viewState.span * (u * (a + b + d) + c * (u * 0.76 + 0.24 * sin(v * 2.13 + t * 0.53)));
    strips[j + 1] =
      a * (s * 0.37 + 0.075 * wave) + b * 0.11 * wave + c * 0.51 * fold + d * (0.31 * wave + 0.21 * s);
    strips[j + 2] = a * 0.38 * h + b * 0.26 * turn + c * 0.73 * cos(v * 1.56 - t * 0.65) + d * 0.28 * s;
    strips[j + 3] = r * (a * cos(twist) + b * 0.58 * cos(v + t) + c * 0.7 * turn + d * (1.14 + 0.12 * h));
    strips[j + 4] = r * (a * sin(twist) + b * 0.61 * sin(v + t) + c * 0.82 * wave + d * 0.42 * turn);
    strips[j + 5] = b * 0.43 * sin(split);
    strips[j + 6] = b * 0.47 * cos(split);
    strips[j + 7] = r * (-0.46 * a * sin(twist) + 0.26 * c * h + 0.44 * d * wave);
    const waveLight = 0.5 + 0.5 * cos(v * 2.25 - t * 2.15 + 0.32 * s);
    strips[j + 8] = waveLight * waveLight * (0.7 + 0.3 * cos(v * 3.1 - t * 2.7));
    strips[j + 9] = 0.18 * b + 0.28 * c + 0.21 * d;
  }
}

export { silkColumns };
