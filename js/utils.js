const TAU = Math.PI * 2,
  DEG = Math.PI / 180,
  { sin, cos, sqrt, min, max, abs } = Math;
const clamp = (x, a, b) => min(b, max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);
const floats = (n) => new Float32Array(n);
export { TAU, DEG, sin, cos, sqrt, min, max, abs, clamp, smooth, floats };
