// 预绘单束光的垂直衰减。下缘较亮，上方逐渐散入夜空。
function beam(rgb) {
  const sheet = document.createElement('canvas');
  sheet.width = 48;
  sheet.height = 192;
  const g = sheet.getContext('2d');
  const light = g.createLinearGradient(0, 0, 0, sheet.height);
  for (const [offset, opacity] of [
    [0, 0],
    [0.32, 0.09],
    [0.67, 0.48],
    [0.81, 1],
    [0.9, 0.29],
    [1, 0]
  ]) {
    light.addColorStop(offset, `rgba(${rgb},${opacity})`);
  }
  g.fillStyle = light;
  g.fillRect(0, 0, sheet.width, sheet.height);
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createLinearGradient(0, 0, sheet.width, 0);
  edge.addColorStop(0, 'transparent');
  edge.addColorStop(0.5, '#fff');
  edge.addColorStop(1, 'transparent');
  g.fillStyle = edge;
  g.fillRect(0, 0, sheet.width, sheet.height);
  return sheet;
}

// 只保存两个档位的静态束位置及边缘衰减。
const profiles = new Map();
function profile(steps) {
  if (!profiles.has(steps)) {
    const data = new Float64Array(steps * 2);
    for (let i = 0; i < steps; i++) {
      const u = (i + .5) / steps;
      data[i] = u;
      data[i + steps] = Math.sin(Math.PI * u) ** 2;
    }
    profiles.set(steps, data);
  }
  return profiles.get(steps);
}
let sky;
function curtain(c, w, h, t, low, cursor, fade) {
  sky ??= [beam('53,229,204'), beam('71,151,245')];
  const portrait = w < h;
  const depth = Math.min(h * 0.39, w * 0.59);
  const level = h * (portrait ? 0.5 : 0.39);
  const steps = low ? 72 : 180;
  const pitch = w / steps;
  const data = profile(steps);
  const width = Math.max(6 * pitch, depth * 0.075);
  const bend = 0.026 + 0.009 * Math.cos(t * 0.34);
  const opacity = c.globalAlpha;
  const drift = 0.044 * Math.sin(t * 0.19);
  c.save();
  // 斜向纤维共用同一个投影方向，沿折叠处自然叠亮。
  c.transform(1, 0, -0.18, 1, 0, 0);
  for (let i = 0; i < steps; i++) {
    const u = data[i];
    const v = u - drift;
    const fold = Math.exp(-(((v - 0.62) / 0.15) ** 2));
    const x = w * (u - fold * bend);
    const y =
      level +
      depth *
        (0.29 -
          0.55 * u -
          0.126 * fold +
          0.047 * Math.sin(v * 17 + t * 0.29) +
          0.035 * Math.cos(v * 9 - t * 0.41));
    const touch = fade < 1e-6 ? 0 : fade * Math.exp(-(((x - cursor.x) / (w * 0.13)) ** 2 + ((y - cursor.y) / depth) ** 2));
    const height = depth * (0.84 + 0.2 * Math.sin(v * 15 - t * 0.4) + 0.09 * Math.cos(u * 51 + t * 0.32));
    const edge = data[i + steps];
    const shimmer = 0.85 + 0.15 * Math.sin(u * 106 + t * 0.63);
    const base = y - depth * 0.065 * touch;
    const clearType = portrait ? 1 : 1 - .38 * Math.max(0, (u - .65) / .35);
    const gain = (clearType * opacity * edge * shimmer * (1 + 0.5 * touch) * pitch) / width;
    c.globalAlpha = gain * 0.32;
    c.drawImage(sky[0], x + base * 0.18 - width / 2, base - height * 0.81, width, height);
    if (!low) {
      c.globalAlpha = gain * 0.10;
      c.drawImage(sky[1], x + base * 0.18 - width, base - depth * (1.01 + .077 * Math.sin(v * 8 - t * .17)), width * 2, depth);
    }
  }
  c.restore();
}

export function aurora(c, { w, h, t, dark, low, cursor, age, lake, reading, halo, trail, now }) {
  const b = age < 2 && !reading ? lake.getBoundingClientRect() : null;
  const near =
    !!b &&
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
  halo(c, 0, 0, w * 0.49, tint, 0.048 + 0.012 * Math.sin(t * 0.21));
  halo(c, w * (0.14 - 0.04 * drift), -size * 0.09, size * 0.42, tint, 0.032);
  c.restore();

  if (reading) return;
  if (dark) curtain(c, w, h, t, low, cursor, fade);
  if (!low) {
    for (const mark of trail) {
      const dt = (now - mark.time) / 1000;
      if (dt < 1.45) halo(c, mark.x, mark.y, size * (0.06 + 0.1 * dt), tint, 0.014 * (1 - dt / 1.45));
    }
  }
  if (age < 3) halo(c, cursor.x, cursor.y, size * (0.13 + age * 0.08), tint, 0.065 * fade);
}
