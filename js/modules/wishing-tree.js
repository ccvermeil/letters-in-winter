import { cinema } from '../state.js';
import {
  root,
  canvas,
  reduced,
  ground,
  dedication,
  instructions,
  lightTree,
  treeGuide,
  wishStar
} from './elements.js';
import { gl } from './gpu.js';
import { uniforms, pointers } from './buffers.js';
import { vertexCount } from './particles.js';
import { resize } from './viewport.js';
import { request } from './frames.js';
import { stopRotation, resetGesture } from './interaction.js';
import { showHelp } from './help.js';
import { enterEgg, exitEgg } from './eggs.js';
import { bells } from './player.js';
import { storyState, renderState, motion, viewState, quality } from '../state.js';
import { CONFIG } from '../config.js';
import { max, clamp, TAU, smooth, cos, sin, sqrt } from '../utils.js';

function freezeTree() {
  bells.stop();
  if (storyState.tree && !storyState.tree.hold) storyState.tree.hold = performance.now();
}
function resumeTree() {
  if (storyState.tree && storyState.tree.hold && renderState.ok && !document.hidden) {
    storyState.tree.start += performance.now() - storyState.tree.hold;
    storyState.tree.hold = 0;
  }
}
function treeFrame(now) {
  if (!storyState.tree) {
    gl.uniform4f(uniforms.Fir, -1, 0, 0, 0);
    return;
  }
  const c = CONFIG.tree;
  const grown = c.introMs + c.gatherMs,
    wrap = grown + c.lightsMs,
    flare = wrap + c.spiralMs,
    end = flare + c.starMs + (cinema.phase === 'playing' ? 300 : c.dedicationMs);
  const t = reduced.matches ? end + 4000 : max(0, now - storyState.tree.start) * cinema.speed;
  const step = (at, duration) => clamp((t - at) / duration, 0, 1);
  const gather = step(c.introMs, c.gatherMs),
    lamps = step(grown, c.lightsMs),
    spiral = step(wrap, c.spiralMs),
    star = step(flare, c.starMs);
  const dt = clamp(t - storyState.tree.last, 0, 100);
  storyState.tree.last = t;
  if (!reduced.matches) {
    if (pointers.size) storyState.tree.idle = t + 6000;
    if (storyState.tree.ready && !pointers.size && t >= storyState.tree.idle) {
      motion.yaw +=
        dt *
        (t < end ? 0.000041 : TAU / (1000 * c.turnSeconds)) *
        smooth(clamp((t - storyState.tree.idle) / 1100, 0, 1));
    }
    const cues = [0, c.introMs, grown, grown + 720, grown + 1490, wrap, flare + 480];
    while (storyState.tree.cue < cues.length && t >= cues[storyState.tree.cue]) {
      const j = storyState.tree.cue++;
      if (t - cues[j] < 400) bells.note(j);
    }
  }
  const response = storyState.tree.wish == null ? 0 : 1 - clamp((t - storyState.tree.wish) / 1700, 0, 1);
  gl.uniform4f(uniforms.Noel, smooth(step(1500, 2000)), lamps, smooth(step(flare + 1200, 1600)), response);
  if (!storyState.tree.dusk && t >= 0) {
    storyState.tree.dusk = true;
    root.classList.add('tree-dusk');
  }
  if (star > 0.32 && !storyState.tree.lit) {
    storyState.tree.lit = true;
    root.classList.add('tree-noel-glow');
  }
  if (gather === 1 && !storyState.tree.ready) {
    storyState.tree.ready = true;
    motion.yaw = motion.pitch = 0;
    stopRotation();
    treeGuide.textContent = '左右拖动旋转　·　再点字幕返回';
  }
  if (!storyState.tree.final && (reduced.matches || t >= end)) {
    storyState.tree.final = true;
    root.classList.add('tree-finale');
    dedication.disabled = false;
    lightTree.disabled = true;
    treeGuide.textContent = '轻点顶星许愿　·　左右旋转　·　点寄语返回';
  }
  const lift = reduced.matches ? 1 : smooth(clamp((t - end) / 1760, 0, 1));
  const zoom = 1 - 0.036 * Math.sin(Math.PI * gather) + 0.024 * Math.sin(Math.PI * star);
  const unit = (viewState.firScale + (viewState.lastFirScale - viewState.firScale) * lift) * zoom;
  const mid = viewState.firMid + (viewState.lastFirMid - viewState.firMid) * lift;
  // Reuse the rendered pose for the star hit area and the slower ambience layer.
  storyState.tree.unit = unit;
  storyState.tree.peak = mid - .872 * unit;
  if (lamps > 0 && (!storyState.tree.grounded || lift < 1)) {
    const dy = mid - viewState.lastFirMid + (unit - viewState.lastFirScale) * 0.952;
    ground.style.translate = '0 ' + dy + 'px';
    ground.style.opacity = String(.58 * smooth(lamps) + .42 * smooth(star));
    storyState.tree.grounded = lift >= 1;
  }
  if (storyState.tree.final) {
    if (wishStar.hidden) wishStar.hidden = false;
    const pos = storyState.tree.peak + 'px';
    if (wishStar.style.top !== pos) wishStar.style.top = pos;
  }
  gl.uniform4f(uniforms.Fir, gather, spiral * 1.026, smooth(star), unit);
  gl.uniform3f(
    uniforms.Turn,
    storyState.tree.ready ? cos(motion.yaw) : 1,
    storyState.tree.ready ? sin(motion.yaw) : 0,
    sqrt(22600 / (quality.compactDraw && quality.lightMesh ? quality.lightMesh.normal : vertexCount))
  );
  gl.uniform2f(
    uniforms.FirCenter,
    viewState.W * 0.5,
    mid
  );
}

export { freezeTree, resumeTree, treeFrame };

export function bindWishingTree() {
  lightTree.onclick = () => {
    if (storyState.act !== 3 || !renderState.ok) return;
    if (storyState.tree) {
      if (performance.now() - storyState.tree.start < 750) return;
      exitEgg();
      return;
    }
    if (!instructions.hidden) showHelp(false);
    resetGesture();
    enterEgg('tree');
    storyState.tree = {
      yaw: motion.yaw,
      pitch: motion.pitch,
      start: performance.now(),
      hold: 0,
      ready: false,
      last: 0,
      idle: 0,
      cue: 0
    };
    if (!reduced.matches) bells.prepare();
    root.classList.add('tree-fir');
    root.dataset.theme = 'dark';
    treeGuide.textContent = '正在点亮圣诞树，请稍候…';
    lightTree.title = '再点一次，回到雪夜。';
    lightTree.setAttribute('aria-pressed', 'true');
    canvas.setAttribute('aria-label', '圣诞树，左右拖动旋转');
    resize();
    request();
  };
}
