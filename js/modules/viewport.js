import {
  root,
  canvas,
  reduced,
  tablet,
  pocket,
  stageEl,
  scenery,
  photoHit,
  ground,
  dedication,
  stillSnow,
  connect,
  pair
} from './elements.js';
import { gl } from './gpu.js';
import { uniforms, CELL } from './buffers.js';
import { resolution } from './performance.js';
import { request } from './frames.js';
import { stopRotation, resetGesture } from './interaction.js';
import { measurePoem } from './poem.js';
import { viewState, storyState, motion, renderState, inputState } from '../state.js';
import { max, clamp, min } from '../utils.js';
import { CONFIG } from '../config.js';

function resize() {
  viewState.W = max(1, canvas.clientWidth);
  viewState.H = max(1, canvas.clientHeight);
  resolution();
  const headerBoxEl = document.querySelector('header');
  viewState.headerBox = headerBoxEl.getBoundingClientRect();
  if (tablet.matches) {
    stageEl.style.setProperty("--toolsBottom", Math.ceil(document.querySelector(".story-tools").getBoundingClientRect().bottom) + "px");
    stageEl.style.setProperty(
      '--tabletShelf',
      Math.ceil(viewState.headerBox.bottom + clamp(viewState.H * 0.026, 18, 40)) + 'px'
    );
    if (storyState.act === 1)
      pair.style.bottom =
        viewState.H - document.querySelector('.story-controls').getBoundingClientRect().top + 18 + 'px';
  } else if (pocket.matches) {
    stageEl.style.setProperty(
      '--headerClear',
      Math.ceil(viewState.headerBox.bottom + clamp(viewState.H * 0.024, 13, 27)) + 'px'
    );
    if (storyState.act === 1) {
      const row = document.querySelector('.lights-pair'),
        panel = document.querySelector('.story-controls');
      row.style.bottom =
        viewState.H - panel.getBoundingClientRect().top + (viewState.W > viewState.H ? 5 : 10) + 'px';
    }
  } else if (storyState.act === 1) {
    pair.style.bottom = viewState.H - document.querySelector('.story-controls').getBoundingClientRect().top + 14 + 'px';
  } else if (pair.style.bottom) pair.style.removeProperty('bottom');
  photoHit.hidden = storyState.act !== 0;
  if (!photoHit.hidden) {
    const clip = document.querySelector('.snow-clipping'),
      pic = clip.querySelector('.snow-print'),
      r = clip.getBoundingClientRect();
    Object.assign(photoHit.style, {
      left: r.left + 'px',
      top: r.top + 'px',
      width: pic.offsetWidth + 'px',
      height: pic.offsetHeight + 'px'
    });
  }
  const hit = document.getElementById('player-vinyl');
  hit.hidden = storyState.act !== 1;
  viewState.albumBox = null;
  if (!hit.hidden) {
    const r = document.querySelector('.player-album').getBoundingClientRect();
    viewState.albumBox = r;
    Object.assign(hit.style, {
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.width + 'px'
    });
  }
  viewState.themeBox = document.querySelector('.story-tools').getBoundingClientRect();
  const controls = document.querySelector('.story-controls').getBoundingClientRect();
  const caption = document.querySelector('footer').getBoundingClientRect();
  const signature = document.querySelector('.story-mark').getBoundingClientRect();
  const gap = max(13, min(viewState.W, viewState.H) * CONFIG.framing.gap);
  viewState.sideInset = gap;
  viewState.controlTop = controls.height ? controls.top : viewState.H - gap;
  viewState.lowerEdge =
    min(
      viewState.controlTop,
      caption.height ? caption.top : viewState.H,
      signature.height ? signature.top : viewState.H
    ) - 12;
  viewState.wideTop = max(viewState.headerBox.bottom, viewState.themeBox.bottom) + 12;
  const clearance =
    min(viewState.W / 2 - viewState.headerBox.right, viewState.themeBox.left - viewState.W / 2) - 14;
  // 标题位于左上角。宽屏中央竖向通道不必损失标题的整行高度。
  viewState.topEdge =
    clearance > min(viewState.W * 0.44, (viewState.lowerEdge - gap) * 0.5)
      ? max(gap, viewState.H - viewState.lowerEdge)
      : viewState.wideTop;
  if (viewState.lowerEdge - viewState.wideTop < 96)
    viewState.wideTop = viewState.topEdge = max(10, viewState.lowerEdge - 96);
  const stacked = viewState.W / viewState.H <= 1.2;
  const gutter = clamp(viewState.W * 0.014, 9, 26);
  if (storyState.act === 1) {
    // 包含伪元素外扩的 6px、主棱光晕和两颗心。
    viewState.lowerEdge = min(
      viewState.lowerEdge,
      connect.getBoundingClientRect().top - (tablet.matches ? 11 : pocket.matches ? 9 : 6) - 10,
      pair.getBoundingClientRect().top - 5
    );
  }
  for (const el of scenery[storyState.act]) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (stacked) viewState.wideTop = viewState.topEdge = max(viewState.wideTop, r.bottom + gutter);
    else {
      const edge = r.left + r.width * 0.5 < viewState.W * 0.5 ? r.right : viewState.W - r.left;
      viewState.sideInset = max(viewState.sideInset, edge + gutter);
    }
  }
  if (stacked) viewState.topEdge = viewState.wideTop = max(viewState.wideTop, viewState.headerBox.bottom + 9);
  if (pocket.matches && stacked) stageEl.style.setProperty('--artEnd', viewState.topEdge + 'px');
  const firTop = stacked ? viewState.wideTop : max(25, viewState.H * 0.056);
  const firBottom = viewState.controlTop - max(28, dedication.offsetHeight + max(9, viewState.H * 0.013)) - 6;
  viewState.firMid = (firTop + firBottom) / 2;

  viewState.firScale = max(
    24,
    min(
      (firBottom - firTop) * 0.49,
      stacked ? viewState.W * 0.59 : min(viewState.W * 0.292, (viewState.W * 0.5 - viewState.sideInset) * 1.16)
    )
  );
  const lastTop = stacked
    ? max(viewState.headerBox.bottom, viewState.themeBox.bottom) + max(16, viewState.H * 0.04)
    : firTop;
  viewState.lastFirScale = stacked
    ? max(viewState.firScale, min(viewState.W * 0.6, (firBottom - lastTop) * 0.48))
    : min(viewState.firScale * 1.07, (firBottom - firTop) * 0.503, viewState.W * 0.313);
  viewState.lastFirMid = stacked ? (lastTop + firBottom) * 0.5 : viewState.firMid;
  stageEl.style.setProperty('--treePeak', viewState.firMid - viewState.firScale * 0.872 + 'px');
  ground.style.width = viewState.lastFirScale * 1.58 + 'px';
  ground.style.height = viewState.lastFirScale * 0.16 + 'px';
  ground.style.top = viewState.lastFirMid + viewState.lastFirScale * 0.952 + 'px';
  dedication.style.top = viewState.lastFirMid + viewState.lastFirScale + max(6, viewState.H * 0.011) + 'px';
  viewState.radius = max(26, min(viewState.W * 0.43, (viewState.lowerEdge - viewState.topEdge) * 0.48));
  viewState.span = clamp((viewState.W * 0.455) / viewState.radius, 1.03, 3.8);
  motion.gridDirty = true;
  motion.skyTime = -1;
  viewState.oldTarget = -1;
  viewState.ox = viewState.W * 0.5;
  viewState.oy = (viewState.topEdge + viewState.lowerEdge) * 0.5;
  if (root.classList.contains('particle-static-snow')) {
    const size = stacked ? viewState.radius : min(viewState.radius, max(26, viewState.W / 2 - viewState.sideInset));
    stillSnow.style.top = viewState.oy + 'px';
    stillSnow.style.width = size * 1.88 + 'px';
  }
  motion.nx = Math.ceil(viewState.W / CELL);
  motion.ny = Math.ceil(viewState.H / CELL);
  motion.heads = new Int32Array(motion.nx * motion.ny);
  motion.skyHeads = new Int32Array(motion.nx * motion.ny);
  if (renderState.ok) {
    gl.uniform2f(uniforms.Size, viewState.W, viewState.H);
    gl.uniform1f(uniforms.Span, viewState.span);
    gl.uniform4f(
      uniforms.Safe,
      viewState.headerBox.right,
      viewState.headerBox.bottom,
      viewState.themeBox.left,
      viewState.lowerEdge
    );
    gl.uniform2f(uniforms.Scale, 2 / viewState.W, -2 / viewState.H);
    request();
  }
}
// 地址栏伸缩或横竖屏切换时，以实际画布尺寸更新安全区。
let resizeToken = 0;
function updateLayout() {
  if (resizeToken) return;
  resizeToken = requestAnimationFrame(() => {
    resizeToken = 0;
    if (viewState.W > viewState.H !== canvas.clientWidth > canvas.clientHeight) {
      resetGesture();
      inputState.pinch = 0;
    }
    resize();
    measurePoem();
  });
}

export { resize };

export function bindViewport() {
  window.addEventListener('resize', updateLayout);
  tablet.addEventListener('change', updateLayout);
  window.visualViewport?.addEventListener('resize', updateLayout);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      if (viewState.W !== canvas.clientWidth || viewState.H !== canvas.clientHeight) updateLayout();
    }).observe(stageEl);
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyD' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat) {
      root.classList.toggle('particle-preview');
      resize();
    }
  });
  window.addEventListener('load', () => document.fonts.ready.then(resize));
  reduced.addEventListener('change', () => {
    stopRotation();
    request();
  });
}
