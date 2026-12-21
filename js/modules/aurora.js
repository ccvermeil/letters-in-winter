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

  // 用宽而不规则的漫射光模拟湖面薄雾，避开规则色带。
  const tint = dark ? '201,215,231' : '84,107,128';
  const size = Math.min(w, h);
  const drift = Math.sin(t * 0.105);
  const fade = Math.exp(-age * 1.6);
  c.save();
  c.translate(w * (0.52 + 0.055 * drift), h * (0.42 + 0.024 * Math.sin(t * 0.16)));
  c.rotate(-0.17 + 0.035 * Math.cos(t * 0.09));
  c.scale(1, 0.5);
  halo(c, 0, 0, w * 0.49, tint, 0.068 + 0.012 * Math.sin(t * 0.21));
  halo(c, w * (0.14 - 0.04 * drift), -size * 0.09, size * 0.42, tint, 0.047);
  c.restore();

  if (reading) return;
  if (!low) {
    for (const mark of trail) {
      const dt = (now - mark.time) / 1000;
      if (dt < 1.45) halo(c, mark.x, mark.y, size * (0.06 + 0.1 * dt), tint, 0.014 * (1 - dt / 1.45));
    }
  }
  if (age < 3) halo(c, cursor.x, cursor.y, size * (0.13 + age * 0.08), tint, 0.065 * fade);
}
