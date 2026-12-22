import { reduced, pocket, words } from './elements.js';
import { TAU, cos, sin, floats, min, clamp } from '../utils.js';
import { viewState, storyState, quality, cinema } from '../state.js';

// 以本地绘制的虚构冬季海图作纹理，file:// 下也不依赖跨域图片。
function chartArt() {
  const sheet = document.createElement('canvas'),
    mapRatio = pocket.matches ? 0.75 : 1;
  sheet.width = 1800 * mapRatio;
  sheet.height = 640 * mapRatio;
  const g = sheet.getContext('2d', { willReadFrequently: true });
  g.scale(mapRatio, mapRatio);
  let n = 2436;
  const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  function line(points) {
    g.beginPath();
    points.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  g.strokeStyle = '#456e92a1';
  g.lineWidth = 0.95;
  for (let i = 0; i < 17; i++) {
    const x = i * 116;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(900 + (x - 900) * 0.94, 300, 900 + (x - 900) * 1.14, 640);
    g.stroke();
  }
  for (let j = 0; j < 7; j++) {
    const y = j * 105;
    g.beginPath();
    g.moveTo(0, y + 60);
    g.quadraticCurveTo(900, y - 70, 1800, y + 60);
    g.stroke();
  }
  function island(cx, cy, a, b, tilt) {
    g.save();
    g.translate(cx, cy);
    g.rotate(tilt);
    const poly = [];
    const f = random() * 6;
    for (let j = 0; j < 320; j++) {
      const t = (j * TAU) / 320,
        r =
          1 +
          0.19 * cos(3 * t + f) +
          0.108 * sin(t * 7) +
          0.071 * cos(17 * t + f) +
          0.04 * sin(38 * t) +
          0.026 * cos(94 * t) +
          random() * 0.043;
      poly.push([a * cos(t) * r, b * sin(t) * r]);
    }
    for (let j = 0; j < 5; j++) {
      const s = [1.08, 1.04, 1, 0.94, 0.89][j];
      g.save();
      g.scale(s, s);
      g.strokeStyle = j === 2 ? '#194977cb' : '#365f875a';
      g.lineWidth = j === 2 ? 1.65 : 0.82;
      line(poly);
      if (j === 2) {
        // 保留锯齿状岸线，沿陆地内侧做浅冷色渐变。
        const ice = g.createLinearGradient(-a, -b, a, b);
        ice.addColorStop(0, '#c4dcef94');
        ice.addColorStop(.55, '#edf4f4ac');
        ice.addColorStop(1, '#bdd7eda1');
        g.fillStyle = ice;
        g.fill();
        g.clip();
        g.strokeStyle = '#4b789042';
        for (let k = -a - b; k < a + b; k += 5)
          line([
            [k, b * 1.6],
            [k + b, -b * 1.6]
          ]);
      }
      g.restore();
    }
    g.restore();
  }
  [
    [156, 146, 280, 176, 0.48],
    [355, 544, 271, 115, -0.63],
    [569, 298, 132, 53, -0.84],
    [697, 92, 93, 60, 0.1],
    [1162, 36, 162, 126, -0.32],
    [1288, 539, 138, 58, -0.42],
    [1510, 602, 188, 62, -0.7],
    [1786, 52, 288, 206, -0.46],
    [1672, 284, 119, 43, -0.65],
    [50, 535, 65, 97, 0.48]
  ].forEach((a) => island(...a));
  for (let j = 0; j < 23; j++)
    island(485 + random() * 160, 280 + random() * 160, 3 + random() * 13, 3 + random() * 8, random() * 4);
  g.strokeStyle = '#194a78c9';
  g.lineWidth = 1.6;
  g.setLineDash([8, 7]);
  g.beginPath();
  g.moveTo(75, 372);
  g.bezierCurveTo(366, 126, 461, 489, 768, 357);
  g.bezierCurveTo(978, 260, 1240, 74, 1320, 363);
  g.stroke();
  // A narrow silver edge travels with the same refracted map texture.
  g.save();
  g.setLineDash([3, 12]);
  g.strokeStyle = '#c3e6ff96';
  g.lineWidth = 1.2;
  g.lineDashOffset = 2;
  g.stroke();
  g.restore();
  g.setLineDash([]);
  g.fillStyle = '#184976';
  g.font = 'italic 23px Georgia';
  g.textAlign = 'center';
  for (const [x, y, label] of [
    [142, 297, 'Borealis'],
    [568, 433, 'Winter Sound'],
    [1218, 474, 'Isle of Snow'],
    [1545, 152, 'Cape Noël']
  ]) {
    g.fillText(label, x, y);
    g.beginPath();
    g.arc(x, y + 15, 3, 0, TAU);
    g.fill();
  }
  g.save();
  g.translate(1290, 244);
  for (const r of [55, 60, 71]) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 32; i++) {
    g.rotate(TAU / 32);
    line([
      [0, 59],
      [0, 68]
    ]);
    if (i % 4 === 0) {
      const length = i % 8 === 4 ? 86 : 46;
      line([
        [-7, 0],
        [0, -length],
        [7, 0]
      ]);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -length);
      g.lineTo(7, 0);
      g.fill();
    }
  }
  g.fillText('N', 0, -94);
  g.restore();
  g.save();
  g.strokeStyle = '#25548579';
  g.lineWidth = 0.8;
  g.setLineDash([2, 6]);
  for (let x = 58; x < 1800; x += 116) {
    line([
      [x, 24],
      [x, 620]
    ]);
  }
  for (let y = 53; y < 640; y += 105) {
    line([
      [0, y],
      [1800, y]
    ]);
  }
  g.font = '15px Georgia';
  g.fillStyle = '#1c4978bd';
  g.textAlign = 'left';
  for (const [x, y, n] of [
    [258, 221, 'NORTH HARBOUR'],
    [1520, 395, 'Lac des Étoiles'],
    [391, 475, 'Frost Passage'],
    [1115, 155, 'Port Hiver']
  ]) {
    g.fillText(n, x, y);
    g.beginPath();
    g.arc(x - 10, y - 5, 4, 0, TAU);
    g.stroke();
  }
  g.lineWidth = 1.4;
  g.setLineDash([14, 5, 2, 5]);
  g.beginPath();
  g.moveTo(246, 216);
  g.bezierCurveTo(302, 410, 330, 455, 381, 470);
  g.bezierCurveTo(775, 540, 1130, 560, 1510, 390);
  g.stroke();
  g.restore();
  return sheet;
}
function makeTide() {
  const surface = document.querySelector('#snow-tide'),
    sheet = chartArt();
  const ctx = surface.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true
  });
  function still() {
    surface.replaceWith(sheet);
    sheet.id = 'snow-tide';
    sheet.classList.add('snow-chart-still');
    return { draw() {}, drop() {} };
  }
  if (!ctx) return still();
  // 独立低分辨率的折射层，至多四个同时扩散的水波，仅 A 幕更新。
  let shader,
    aspect,
    rings,
    invalid = true;
  const drops = floats(12),
    waves = floats(12);
  let at = 0,
    born = 0,
    lastPaint = -1000;
  for (let k = 2; k < 12; k += 3) drops[k] = -10;
  function init() {
    shader = ctx.createProgram();
    for (const [kind, code] of [
      [
        ctx.VERTEX_SHADER,
        `attribute vec2 p;varying mediump vec2 uv;
      void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}`
      ],
      [
        ctx.FRAGMENT_SHADER,
        `precision mediump float;varying vec2 uv;
      uniform sampler2D sheet;uniform vec3 ring[4];uniform float ar;
      void main(){
        vec2 v=uv;float glint=0.;
        for(int i=0;i<4;i++){
          float age=ring[i].z;
          vec2 q=(uv-ring[i].xy)*vec2(ar,1.);float d=length(q);
          float k=(d-age*.135)*37.;
          float envelope=(1.-smoothstep(.1,3.95,abs(k)))*(1.-smoothstep(.14,2.85,age));
          float wave=sin(k*2.65)*envelope;
          wave*=smoothstep(0.,.025,d)*(1.-smoothstep(.055,.39,d));
          v+=wave*.014*q/(d+.004)/vec2(ar,1.);
          glint+=wave*.19;
        }
         v.x=(v.x-.5)*clamp(ar/2.42,.46,1.)+.5;
        vec4 c=texture2D(sheet,clamp(v,0.,1.));float a=c.a*.65;
        gl_FragColor=vec4(c.rgb*a+vec3(.68,.88,1.)*max(0.,glint),min(1.,a+abs(glint)));
      }`
      ]
    ]) {
      const sh = ctx.createShader(kind);
      ctx.shaderSource(sh, code);
      ctx.compileShader(sh);
      if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS)) throw Error(ctx.getShaderInfoLog(sh));
      ctx.attachShader(shader, sh);
      ctx.deleteShader(sh);
    }
    ctx.linkProgram(shader);
    if (!ctx.getProgramParameter(shader, ctx.LINK_STATUS)) throw Error(ctx.getProgramInfoLog(shader));
    ctx.useProgram(shader);
    const pos = ctx.getAttribLocation(shader, 'p');
    ctx.bindBuffer(ctx.ARRAY_BUFFER, ctx.createBuffer());
    ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), ctx.STATIC_DRAW);
    ctx.enableVertexAttribArray(pos);
    ctx.vertexAttribPointer(pos, 2, ctx.FLOAT, false, 0, 0);
    ctx.bindTexture(ctx.TEXTURE_2D, ctx.createTexture());
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, sheet);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    rings = ctx.getUniformLocation(shader, 'ring[0]');
    aspect = ctx.getUniformLocation(shader, 'ar');
    invalid = true;
  }
  try {
    init();
  } catch (e) {
    console.warn(e);
    return still();
  }
  surface.addEventListener('webglcontextlost', (e) => e.preventDefault());
  surface.addEventListener('webglcontextrestored', init);
  window.addEventListener('resize', () => (invalid = true));
  function drop(x, y, now) {
    if (reduced.matches) return;
    drops[at] = x;
    drops[at + 1] = y;
    drops[at + 2] = now * 0.001;
    at = (at + 3) % 12;
  }
  function draw(now) {
    const interval = cinema.phase === 'playing' ? 50 : [50, 66, 83, 100][quality.qualityStep];
    if (ctx.isContextLost() || (!invalid && (reduced.matches || now - lastPaint < interval))) return;
    if (invalid) {
      surface.width = min(920, viewState.W);
      surface.height = min(380, Math.round(viewState.H * (viewState.W / viewState.H <= 0.8 ? 0.57 : 0.62)));
      ctx.viewport(0, 0, surface.width, surface.height);
      ctx.uniform1f(aspect, viewState.W / (viewState.H * (viewState.W / viewState.H <= 0.8 ? 0.57 : 0.62)));
      invalid = false;
    }
    if (now - born > 880) {
      // 波源交替落在主体两侧，避开正文。
      const shore = Math.floor(now / 880) % 2 ? 0.24 : 0.59;
      drop(shore + Math.random() * 0.16, 0.21 + Math.random() * 0.58, now);
      born = now;
    }
    for (let j = 2; j < 12; j += 3) if (drops[j] < now * 0.001 - 4) drops[j] = now * 0.001 - 4;
    waves.set(drops);
    for (let j = 2; j < 12; j += 3) waves[j] = now * 0.001 - drops[j];
    ctx.uniform3fv(rings, waves);
    ctx.drawArrays(ctx.TRIANGLES, 0, 3);
    lastPaint = now;
  }
  return { draw, drop };
}
const tide = makeTide();
function waterWord(x, y, x0, y0, force = false) {
  const top = viewState.W / viewState.H <= 0.8 ? 0.26 : 0.2,
    band = viewState.W / viewState.H <= 0.8 ? 0.57 : 0.62;
  if (y > viewState.H * top && y < viewState.H * (top + band) && storyState.storyTime - storyState.lastDrop > 265) {
    tide.drop(x / viewState.W, (y / viewState.H - top) / band, storyState.storyTime);
    storyState.lastDrop = storyState.storyTime;
  }
  if (
    storyState.storyTime - storyState.lastWord < 1900 ||
    Math.hypot(x - x0, y - y0) < 2 ||
    (!force && Math.random() > 0.11)
  )
    return;
  if (Math.hypot(x - viewState.ox, y - viewState.oy) > viewState.fitted * 1.12) return;
  const text = ['初雪', '远方', '微澜', '回音', '霜花', '想念'];
  const a = document.createElement('span');
  a.textContent = text[Math.floor(Math.random() * text.length)];
  a.style.left = clamp(x + 9, 12, viewState.W - 88) + 'px';
  a.style.top = clamp(y, 100, viewState.H - 95) + 'px';
  words.append(a);
  storyState.lastWord = storyState.storyTime;
  a.addEventListener('animationend', () => a.remove(), { once: true });
}

export { tide, waterWord };
