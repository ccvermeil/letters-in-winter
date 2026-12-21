import { pocket } from './elements.js';
import { CONFIG } from '../config.js';
import { floats } from '../utils.js';

const preset =
  CONFIG.particlePresets[pocket.matches && CONFIG.particleQuality === 'high' ? 'medium' : CONFIG.particleQuality] ||
  CONFIG.particlePresets.medium;
let seed = 241225;
function rnd() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const N = preset.count,
  D = preset.dust,
  F = preset.snow,
  total = N + D + F;
const uniforms = {},
  first = new Uint32Array(total),
  copies = new Uint8Array(total);
const capacity = N + F * 70 + D * 2 + Math.ceil(N * 0.08) + 16 + 9800;
const staticData = floats(capacity * 20),
  kicks = floats(capacity * 2);
// 每种绸带用中心线与可扭转的横截面描述。只在列上求三角函数，然后按丝线插值。
const cols = 384,
  strips = floats((cols + 1) * 10),
  offset = floats(N),
  strand = floats(N),
  bend = floats(N);
const sheen = floats(N),
  braid = floats(N);
const phase = floats(total),
  size = floats(total),
  spring = floats(total),
  drag = floats(total);
// 屏幕空间链式网格。每个小雪晶是一个物理粒子，整组枝条随它一起运动。
const CELL = 56,
  next = new Int32Array(total);
const px = floats(total),
  py = floats(total),
  dx = floats(total),
  dy = floats(total),
  vx = floats(total),
  vy = floats(total);
const seeds = floats((F + D) * 3);
const pendingRot = { yaw: 0, pitch: 0 },
  velocity = { yaw: 0, pitch: 0 };
const pointers = new Map();

export {
  preset,
  rnd,
  N,
  D,
  F,
  total,
  uniforms,
  first,
  copies,
  capacity,
  staticData,
  kicks,
  cols,
  strips,
  offset,
  strand,
  bend,
  sheen,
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
};
