// QR byte mode, level L. URLs are ASCII after serialization.
function letterQR(url) {
  const bytes = new TextEncoder().encode(url);
  const spec = [
    [5, 26, 1, 108, 0, [6, 30]],
    [10, 18, 2, 68, 2, [6, 28, 50]],
    [20, 28, 3, 107, 5, [6, 34, 62, 90]],
    [30, 30, 5, 115, 10, [6, 26, 52, 78, 104, 130]]
  ].find(([v, e, a, k, b]) => bytes.length + (v < 10 ? 2 : 3) <= a * k + b * (k + 1));
  if (!spec) return null;
  const [v, e, a, k, b, centers] = spec,
    n = v * 4 + 17,
    data = [],
    blocks = [],
    words = [];
  let bits = 0;
  function push(x, m) {
    while (m--) {
      data[bits >> 3] = (data[bits >> 3] || 0) * 2 + ((x >> m) & 1);
      bits++;
    }
  }
  push(4, 4);
  push(bytes.length, v < 10 ? 8 : 16);
  for (const x of bytes) push(x, 8);
  push(0, 4);
  for (let i = 0; data.length < a * k + b * (k + 1); i++) data.push(i % 2 ? 17 : 236);
  function mul(x, y) {
    let z = 0;
    while (y) {
      if (y & 1) z ^= x;
      x = (x << 1) ^ (x & 128 ? 285 : 0);
      y >>= 1;
    }
    return z;
  }
  let gen = [1],
    r = 1;
  for (let i = 0; i < e; i++) {
    gen.push(0);
    for (let j = i + 1; j > 0; j--) gen[j] ^= mul(gen[j - 1], r);
    r = mul(r, 2);
  }
  for (let i = 0; i < a + b; i++) {
    const raw = data.splice(0, k + (i >= a ? 1 : 0)),
      parity = new Array(e).fill(0);
    for (const x of raw) {
      const c = x ^ parity.shift();
      parity.push(0);
      for (let j = 0; j < e; j++) parity[j] ^= mul(c, gen[j + 1]);
    }
    blocks.push([raw, parity]);
  }
  for (let h = 0; h < 2; h++)
    for (let j = 0; j < (h ? e : k + 1); j++)
      for (const block of blocks) if (j < block[h].length) words.push(block[h][j]);
  const m = Array.from({ length: n }, () => Array(n).fill(null));
  for (const [cx, cy] of [
    [3, 3],
    [n - 4, 3],
    [3, n - 4]
  ])
    for (let x = -4; x <= 4; x++)
      for (let y = -4; y <= 4; y++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        if (m[cy + y]?.[cx + x] === null) m[cy + y][cx + x] = +(d !== 2 && d !== 4);
      }
  for (const y of centers)
    for (const x of centers)
      if (m[y][x] === null)
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++) m[y + i][x + j] = +(Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (let i = 8; i < n - 8; i++) if (m[i][6] === null) m[i][6] = m[6][i] = 1 - (i % 2);
  if (v >= 7) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ (rem & 2048 ? 7973 : 0);
    for (let j = 0; j < 18; j++) {
      const x = n - 11 + (j % 3),
        y = Math.floor(j / 3);
      m[x][y] = m[y][x] = (((v << 12) | rem) >> j) & 1;
    }
  }
  const format = 0x77c4;
  for (let i = 0; i < 15; i++) {
    const f = (format >> i) & 1;
    m[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = f;
    m[8][i < 8 ? n - i - 1 : i === 8 ? 7 : 14 - i] = f;
  }
  m[n - 8][8] = 1;
  let pos = 0,
    up = true;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let j = 0; j < n; j++) {
      const y = up ? n - 1 - j : j;
      for (let x = right; x >= right - 1; x--)
        if (m[y][x] === null) {
          m[y][x] = ((words[pos >> 3] >> (7 - (pos % 8))) & 1) ^ ((x + y + 1) & 1);
          pos++;
        }
    }
    up = !up;
  }
  return m;
}

export { letterQR };
