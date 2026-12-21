// raw 按 MediaPipe 的顺序交替存放 21 个镜像坐标的 x、y 分量。
function classifyHand(raw) {
  const distance = (i, j) => Math.hypot((raw[i * 2] - raw[j * 2]) * 1.333, raw[i * 2 + 1] - raw[j * 2 + 1]);
  const palm = (distance(0, 9) + distance(5, 17)) / 2;
  if (palm < 0.065) return null; // 手掌太小，提示靠近镜头。

  const raised = (i) =>
    distance(i, 0) > distance(i - 2, 0) + 0.24 * palm && distance(i, i - 3) > distance(i - 2, i - 3) * 1.35;
  if (!raised(8) || raised(20) || distance(4, 8) < 0.28 * palm) return '';

  const middle = raised(12),
    ring = raised(16);
  if (middle && ring && distance(4, 17) <= 1.25 * palm) return 'egg';
  if (middle && !ring && distance(8, 12) > 0.29 * palm) return 'two';
  if (!middle && !ring && raw[17] < raw[13] - 0.16 * palm) return 'one';
  return '';
}

export { classifyHand };
