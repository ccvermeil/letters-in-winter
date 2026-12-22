import { cinema, resonance, inputState } from '../state.js';
import { error, reduced, meter } from './elements.js';
import { N, uniforms, staticData, kicks, pendingRot, pointers } from './buffers.js';
import { gl } from './gpu.js';
import { vertexCount, bakeVertices } from './particles.js';
import { firData, holidayCount, bakeFir } from './tree-geometry.js';
import { syncTheme } from './theme.js';
import { weights, morph, integrate, rotation, sweep } from './physics.js';
import { silkColumns } from './ribbon.js';
import { fitView } from './projection.js';
import { adapt, desiredCount, thinScene } from './performance.js';
import { resize } from './viewport.js';
import { request } from './frames.js';
import { treeFrame } from './wishing-tree.js';
import { music } from './player.js';
import { abs, clamp, min, max, smooth, cos, sin, sqrt } from '../utils.js';
import { vs, fs } from './shaders.js';
import { quality, renderState, motion, viewState, storyState } from '../state.js';
import { openingMs, CONFIG } from '../config.js';

// 两个 64² 单通道精灵只烘焙一次。边界留空，线性过滤时不会串格。
function bakeAtlas() {
  const pixels = new Uint8Array(128 * 64);
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const x = abs(i - 31.5) / 31.5,
        y = abs(j - 31.5) / 31.5,
        r = x * x + y * y;
      const edge = clamp((1 - r) * 5, 0, 1);
      const core = 0.84 * Math.exp(-4 * r) + 0.16 * Math.exp(-1.8 * r);
      const beam = Math.exp(-min(x, y) * 34) * (1 - max(x, y)) ** 1.6;
      pixels[j * 128 + i] = Math.round(255 * core * edge);
      pixels[j * 128 + i + 64] = Math.round(
        255 * min(1, 1.65 * beam + 0.84 * Math.exp(-52 * r) + 0.18 * Math.exp(-5 * r)) * edge
      );
    }
  return pixels;
}
const atlas = bakeAtlas();
let buffer, kickBuffer, program, tex, uClock;
// 空闲时分段计算，只有完整的树才会交给渲染器。
let firBuffer, firWork, queued = false;
function advanceFir() {
  firWork ??= bakeFir();
  if (!firWork.next().done) return;
  firWork = null;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, vertexCount * 80, staticData.subarray(vertexCount * 20, holidayCount * 20));
  gl.bindBuffer(gl.ARRAY_BUFFER, firBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, firData.subarray(0, holidayCount * 4));
  gl.bindBuffer(gl.ARRAY_BUFFER, kickBuffer);
  if (quality.lightMesh) {
    gl.deleteBuffer(quality.lightMesh.handle);
    quality.lightMesh = null;
  }
}
function warmFir() {
  if (queued || holidayCount || document.hidden || !renderState.ok) return;
  queued = true;
  const run = (deadline) => {
    queued = false;
    if (holidayCount || document.hidden || !renderState.ok || gl.isContextLost()) return;
    const until = performance.now() + 3;
    do {
      advanceFir();
    } while (!holidayCount && performance.now() < until &&
      (!deadline || deadline.didTimeout || deadline.timeRemaining() > 1));
    warmFir();
  };
  if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 120 });
  else setTimeout(run, 32);
}
function setup() {
  if (!gl) throw Error('WebGL unavailable');
  program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs]
  ]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  if (!vertexCount) bakeVertices();
  gl.bufferData(gl.ARRAY_BUFFER, staticData, gl.STATIC_DRAW);
  for (const [j, name] of ['aA', 'aB', 'aC', 'aSilk', 'aInfo'].entries()) {
    const id = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(id);
    gl.vertexAttribPointer(id, 4, gl.FLOAT, false, 80, j * 16);
  }
  firBuffer = gl.createBuffer();
  const loc = gl.getAttribLocation(program, 'aFir');
  gl.bindBuffer(gl.ARRAY_BUFFER, firBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, holidayCount ? firData : firData.byteLength, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 16, 0);
  kickBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, kickBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, kicks, gl.DYNAMIC_DRAW);
  const id = gl.getAttribLocation(program, 'aKick');
  gl.enableVertexAttribArray(id);
  gl.vertexAttribPointer(id, 2, gl.FLOAT, false, 8, 0);
  for (const key of [
    'Size',
    'Night',
    'Phase',
    'Span',
    'Scatter',
    'PointScale',
    'Ice',
    'Ribbon',
    'View',
    'Rot',
    'Safe',
    'Fir',
    'Turn',
    'FirCenter',
    'Noel',
    'BlueAct',
    'Mood',
    'KeyLight',
    'LateAct',
    'Resonance',
    'Music',
    'Opening'
  ])
    uniforms[key] = gl.getUniformLocation(program, 'u' + key);
  uniforms.Scale = gl.getUniformLocation(program, 'uScale');
  uniforms.Dpr = gl.getUniformLocation(program, 'uDpr');
  uClock = gl.getUniformLocation(program, 'uClock');
  tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, 128, 64, 0, gl.ALPHA, gl.UNSIGNED_BYTE, atlas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program, 'uAtlas'), 0);
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.BLEND);
  quality.lightMesh = null;
  renderState.ok = true;
  error.hidden = true;
  resize();
  syncTheme();
}
function prepareScene(dt) {
  const tilt = motion.pitch + motion.returnPitch * (1 - smooth(motion.progress));
  motion.gridDirty =
    motion.gridDirty ||
    viewState.oldYaw !== motion.yaw ||
    viewState.oldPitch !== tilt ||
    viewState.oldCam !== motion.camera ||
    viewState.oldTarget !== motion.target ||
    motion.progress < 1;
  renderState.cy = cos(motion.yaw);
  renderState.sy = sin(motion.yaw);
  renderState.cp = cos(tilt);
  renderState.sp = sin(tilt);
  renderState.silkWeight = weights[3] + weights[4] + weights[5] + weights[6];
  if (renderState.silkWeight) {
    silkColumns();
    motion.gridDirty = true;
  }
  fitView(renderState.cy, renderState.sy, renderState.cp, renderState.sp, renderState.silkWeight, tilt);
  renderState.pointScale =
    clamp(viewState.fitted / 275, 0.58, 1.42) * sqrt(18000 / (quality.compactDraw ? desiredCount() : N));
  integrate(dt);
}
// 光向在视图空间插值，切幕时不改变粒子姿态。第四维为扫光位置。
const lights = [[-.52,.38,.76],[.59,.28,.75],[-.22,.67,.71],[.14,.76,.63]];
const keyLight = new Float32Array([-.52,.38,.76,0]);
function paint() {
  gl.uniform4fv(uniforms.KeyLight, keyLight);
  if (meter) storyState.frameCount++;
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform4f(
    uniforms.Mood,
    renderState.amber,
    renderState.readingLight,
    renderState.breath,
    openingMs === CONFIG.openingMs ? 1 : 0
  );
  gl.uniform1f(uniforms.BlueAct, renderState.blueAct);
  gl.uniform1i(uniforms.LateAct, storyState.act >= 2 ? 1 : 0);
  gl.uniform4fv(uniforms.Resonance, resonance);
  gl.uniform1f(uniforms.Opening, storyState.opening);
  gl.uniform1f(uClock, renderState.clock);
  gl.uniform1f(uniforms.Music, music.energy());
  gl.uniform1f(uniforms.Phase, motion.phaseTime);
  gl.uniform1f(uniforms.Scatter, motion.scatter);
  gl.uniform1f(uniforms.PointScale, renderState.pointScale);
  gl.uniform3f(uniforms.Ice, weights[0], weights[1], weights[2]);
  gl.uniform4f(uniforms.Ribbon, weights[3], weights[4], weights[5], weights[6]);
  gl.uniform4f(uniforms.View, viewState.viewX, viewState.viewY, viewState.fitted, viewState.viewZ);
  gl.uniform4f(uniforms.Rot, renderState.cy, renderState.sy, renderState.cp, renderState.sp);
  if (motion.dirtyEnd > motion.dirtyStart) {
    gl.bufferSubData(gl.ARRAY_BUFFER, motion.dirtyStart * 4, kicks.subarray(motion.dirtyStart, motion.dirtyEnd));
    motion.dirtyStart = kicks.length;
    motion.dirtyEnd = 0;
  }
  if (quality.compactDraw) {
    if (!quality.lightMesh) quality.lightMesh = thinScene();
    gl.drawElements(
      gl.POINTS,
      storyState.tree && storyState.tree.ready ? quality.lightMesh.festive : quality.lightMesh.normal,
      gl.UNSIGNED_SHORT,
      0
    );
  } else gl.drawArrays(gl.POINTS, 0, storyState.tree && storyState.tree.ready ? holidayCount : vertexCount);
}
let nextReadFrame = 0;
function tick(now) {
  renderState.frame = 0;
  if (!holidayCount) {
    if (storyState.tree) {
      while (!holidayCount) advanceFir();
    } else warmFir();
  }
  const reading = storyState.egg === 'letter' && cinema.phase !== 'playing' && !reduced.matches;
  const wasReading = nextReadFrame !== 0;
  if (reading && renderState.last && now + 0.5 < nextReadFrame) {
    request();
    return;
  }
  const period = 1000 / 24;
  nextReadFrame = reading ? (wasReading && now - nextReadFrame < period ? nextReadFrame : now) + period : 0;
  const line = inputState.stroke;
  if (line) {
    inputState.stroke = null;
    if (!pointers.size) sweep(line.x, line.y, line.endX, line.endY);
  }
  const elapsed = renderState.last ? clamp((now - renderState.last) * 0.001, 0.001, 0.25) : 1 / 60;
  renderState.last = now;
  const dt = min(0.05, elapsed);
  storyState.letterPace +=
    ((storyState.egg === 'letter' ? 0.16 : 1) - storyState.letterPace) * (1 - Math.exp(-dt * 3));
  if (!reduced.matches) {
    renderState.clock += elapsed * storyState.letterPace;
    if (!storyState.tree) motion.phaseTime += elapsed * 0.69 * storyState.letterPace;
  }
  const blend = reduced.matches ? 1 : 1 - Math.exp(-elapsed * 3.1);
  const light = lights[storyState.act];
  const easeLight = reduced.matches ? 1 : 1 - Math.exp(-elapsed * 2.15);
  for (let i=0; i<3; i++) keyLight[i] += (light[i]-keyLight[i])*easeLight;
  keyLight[3] = reduced.matches ? .32 : 1.3 * sin(renderState.clock * .51 - .86);
  renderState.blueAct += ((storyState.act === 1 ? 1 : 0) - renderState.blueAct) * blend;
  renderState.amber += (CONFIG.amber[storyState.act] - renderState.amber) * blend;
  renderState.readingLight += ((storyState.act === 2 ? 1 : 0) - renderState.readingLight) * blend;
  renderState.breath +=
    ((!storyState.tree &&
    !storyState.egg &&
    !reduced.matches &&
    !pointers.size &&
    motion.glide >= CONFIG.glideSeconds &&
    now > renderState.restUntil
      ? 1
      : 0) -
      renderState.breath) *
    blend;
  if (!reading && !wasReading) adapt(elapsed);
  treeFrame(now);
  if (!storyState.tree) {
    if (cinema.phase !== 'playing') rotation(elapsed);
    morph(elapsed);
    prepareScene(dt);
  } else if (storyState.tree.ready) {
    if (cinema.phase !== 'playing') rotation(elapsed);
    motion.pitch = 0;
  } else integrate(dt);
  paint();
  if (
    !reduced.matches ||
    (!storyState.tree &&
      (motion.progress < 1 || motion.activeCount || abs(motion.cameraGoal - motion.camera) > 0.001)) ||
    abs(pendingRot.yaw) + abs(pendingRot.pitch) > 0.0001
  )
    request();
}

export { setup, tick };
