export function aurora(c, { w, h, t, dark, low, cursor, age, lake, reading, halo, trail, now }) {
  const b = lake.getBoundingClientRect();
  const near =
    age < 2 &&
    !reading &&
    cursor.x > b.left - 22 &&
    cursor.x < b.right + 22 &&
    cursor.y > b.top - 22 &&
    cursor.y < b.bottom + 22;
  lake.classList.toggle('ambience-lake', near);
  const glow = Math.exp(-age * 1.45);
  const tint = dark ? '102,244,217' : '15,118,136';
  const height = Math.min(h * 0.32, w * 0.39);
  const step = low ? 8 : 4;
  for (let j = 0; j < 2; j++) {
    const gradient = c.createLinearGradient(0, -height, 0, height * 0.16);
    const color = j ? (dark ? '123,180,255' : '50,106,158') : tint;
    for (const [at, a] of [
      [0, 0],
      [0.64, 0.07],
      [0.85, 0.18],
      [1, 0]
    ]) {
      gradient.addColorStop(at, 'rgba(' + color + ',' + a + ')');
    }
    c.fillStyle = gradient;
    for (let x = 0; x < w; x += step) {
      const u = x / w;
      const rise = Math.sin(u * 6 + t * 0.23 + j) * 0.26 + Math.sin(u * 13 - t * 0.33 + j) * 0.11;
      const y = h * (0.4 + j * 0.09) + rise * height;
      const bend = glow * Math.exp(-(((x - cursor.x) / (0.18 * w)) ** 2));
      c.save();
      c.translate(x, y + Math.tanh((cursor.y - y) / height) * height * 0.46 * bend);
      c.globalAlpha *= Math.sin(Math.PI * u) * (0.78 + 0.16 * Math.cos(u * 43 + t * 0.7));
      c.fillRect(0, -height, step + 0.25, height * 1.16);
      c.restore();
    }
  }
  if (!low && !reading) {
    for (const mark of trail) {
      const dt = (now - mark.time) / 1000;
      if (dt < 1.45) halo(c, mark.x, mark.y, height * (0.12 + 0.33 * dt), tint, 0.078 * (1 - dt / 1.45));
    }
  }
  if (age < 3) halo(c, cursor.x, cursor.y, height * (0.25 + age * 0.55), tint, 0.26 * glow);
}
