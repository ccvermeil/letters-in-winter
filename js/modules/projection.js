import { tablet } from './elements.js';
import { ice } from './snowflake.js';
import { cols, strips } from './buffers.js';
import { weights } from './physics.js';
import { min, max, abs, smooth, clamp } from '../utils.js';
import { motion, viewState } from '../state.js';
import { CONFIG } from '../config.js';

// 用晶枝的局部包围盒取外包络，静止时复用。丝带按当前相位采样横截面，
// 分别计入两股的位移与弯折项，避免把整条曲线当固定长方形。
function envelope(points) {
  const boxes = new Map();
  for (let i = 0; i < points.length; i += 4) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2];
    const key = Math.floor(x * 8) + 32 * Math.floor(y * 8) + 1024 * Math.floor(z * 8);
    let a = boxes.get(key);
    if (!a) {
      a = [x, x, y, y, z, z];
      boxes.set(key, a);
    }
    a[0] = min(a[0], x);
    a[1] = max(a[1], x);
    a[2] = min(a[2], y);
    a[3] = max(a[3], y);
    a[4] = min(a[4], z);
    a[5] = max(a[5], z);
  }
  const out = [];
  for (const a of boxes.values())
    out.push(
      (a[0] + a[1]) / 2,
      (a[2] + a[3]) / 2,
      (a[4] + a[5]) / 2,
      (a[1] - a[0]) / 2,
      (a[3] - a[2]) / 2,
      (a[5] - a[4]) / 2
    );
  return new Float32Array(out);
}
const hull = ice.map(envelope);
let left, right, low, high, near;
function box(x, y, z, rx, ry, rz, cy, sy, cp, sp) {
  const X = x * cy + z * sy,
    Z = z * cy - x * sy,
    Y = y * cp - Z * sp;
  const ex = abs(cy) * rx + abs(sy) * rz,
    ez = abs(cy) * rz + abs(sy) * rx,
    ey = abs(cp) * ry + abs(sp) * ez;
  left = min(left, X - ex);
  right = max(right, X + ex);
  low = min(low, Y - ey);
  high = max(high, Y + ey);
  near = max(near, abs(Z * cp + y * sp) + abs(cp) * ez + abs(sp) * ry);
}
function fitView(cy, sy, cp, sp, ribbon, tilt) {
  if (
    !ribbon &&
    motion.progress === 1 &&
    viewState.oldTarget === motion.target &&
    viewState.oldYaw === motion.yaw &&
    viewState.oldPitch === tilt &&
    viewState.oldCam === motion.camera
  )
    return;
  viewState.oldTarget = motion.progress === 1 ? motion.target : -1;
  viewState.oldYaw = motion.yaw;
  viewState.oldPitch = tilt;
  viewState.oldCam = motion.camera;
  let L = 0,
    R = 0,
    B = 0,
    T = 0,
    Z = 0;
  for (let j = 0; j < 4; j++) {
    const w = j === 3 ? ribbon : weights[j];
    if (w <= 1e-7) continue;
    left = low = 1e4;
    right = high = -1e4;
    near = 0;
    if (j < 3) {
      const a = hull[j];
      for (let k = 0; k < a.length; k += 6)
        box(a[k], a[k + 1], a[k + 2], a[k + 3], a[k + 4], a[k + 5], cy, sy, cp, sp);
    } else {
      for (let k = 0; k <= cols * 10; k += 30) {
        for (let sign = -1; sign <= 1; sign += 2) {
          const q = sign * 1.02;
          box(
            strips[k] + q * strips[k + 7],
            strips[k + 1] + q * strips[k + 3],
            strips[k + 2] + q * strips[k + 4] + 0.52 * strips[k + 9],
            0.015 * w,
            abs(strips[k + 5]) + 0.01 * w,
            abs(strips[k + 6]) + 0.52 * strips[k + 9],
            cy,
            sy,
            cp,
            sp
          );
        }
      }
    }
    const m = j === 3 ? 1 : w;
    L += left * m;
    R += right * m;
    B += low * m;
    T += high * m;
    Z += near * m;
  }
  // 透视分母的最小值和变形散射余量。无论过渡被打断多少次都保留整幅轮廓。
  const pad = 3.5 * motion.scatter + 0.012 * ribbon,
    midX = (L + R) * 0.5,
    midY = (T + B) * 0.5;
  const lens = 0.024 + 0.032 * ribbon,
    ratio = lens * (Z + pad);
  const halfX = ((R - L) * 0.5 + pad + abs(midX) * ratio) / (1 - ratio);
  const halfY = ((T - B) * 0.5 + pad + abs(midY) * ratio) / (1 - ratio);
  // 当侧转或变形令外轮廓横向侵入标题区时，用宽幅安全区。
  const fullTop = viewState.topEdge + (viewState.wideTop - viewState.topEdge) * ribbon;
  const clearance =
    min(viewState.W * 0.5 - viewState.headerBox.right, viewState.themeBox.left - viewState.W * 0.5) - 12;
  const reach = min(
    viewState.W * 0.5 - viewState.sideInset,
    (halfX * (viewState.lowerEdge - fullTop)) / (2 * halfY)
  );
  const top = fullTop + max(0, viewState.wideTop - fullTop) * smooth(clamp((reach - clearance + 30) / 30, 0, 1));
  const safeH = viewState.lowerEdge - top,
    safeW = viewState.W - 2 * viewState.sideInset;
  const available = min(safeW / (2 * max(0.01, halfX)), safeH / (2 * max(0.01, halfY)));
  const cfg = CONFIG.framing;
  // 相机控制可用包围盒的覆盖率。近侧始终取安全值，避免因缓动滞后裁边。
  const full = min(available, 1.56 * viewState.radius);
  const portraitFill = tablet.matches && viewState.H > viewState.W ? CONFIG.tablet.portraitFill : cfg.normal;
  const base = min(full * min(cfg.close, portraitFill), viewState.radius * (1 + 0.1 * ribbon));
  const t = 5.5 / motion.camera - 1;
  viewState.fitted = t > 0 ? base + ((full * cfg.close - base) * t) / 0.32 : base * (1 + t);
  viewState.fitted = min(full, viewState.fitted);
  viewState.viewZ = lens;
  viewState.viewX = viewState.W * 0.5 - midX * viewState.fitted;
  viewState.viewY = (top + viewState.lowerEdge) * 0.5 + midY * viewState.fitted;
  viewState.ox = viewState.viewX;
  viewState.oy = viewState.viewY;
}

export { fitView };
