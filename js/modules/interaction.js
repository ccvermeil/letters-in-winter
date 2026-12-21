import { canvas, menu, reduced, pocket } from './elements.js';
import { choose } from './physics.js';
import { pendingRot, velocity, pointers } from './buffers.js';
import { request } from './frames.js';
import { waterWord } from './tide.js';
import { inputState, storyState, motion, viewState } from '../state.js';
import { CONFIG } from '../config.js';
import { max, clamp } from '../utils.js';
import { labels, shapes } from '../data.js';

// 鼠标和触屏共用指针状态机。拖动、双指与点按互斥。

function resetTap() {
  clearTimeout(inputState.timer);
  inputState.timer = 0;
  inputState.tap = null;
}
function onTap(x, y, now) {
  if (storyState.tree) return;
  if (
    inputState.tap &&
    now - inputState.tap.time < CONFIG.tapMs &&
    Math.hypot(inputState.tap.x - x, inputState.tap.y - y) < 36
  ) {
    resetTap();
    choose(3 + ((motion.lastSilk + 1) % 4));
    return;
  }
  resetTap();
  inputState.tap = { x, y, time: now };
  const center =
    Math.hypot(x - viewState.ox, y - viewState.oy) < max(pocket.matches ? 48 : 42, viewState.fitted * 0.34);
  inputState.timer = setTimeout(() => {
    if (center) choose(motion.target < 3 ? (motion.lastSnow + 1) % 3 : motion.lastSnow);
    resetTap();
  }, CONFIG.tapMs);
}
function distance() {
  const [a, b] = pointers.values();
  return max(6, Math.hypot(a.x - b.x, a.y - b.y));
}
function zoom(value) {
  if (storyState.tree) return;
  const f = CONFIG.framing;
  motion.cameraGoal = clamp(value, 5.5 / 1.32, (5.5 * f.normal) / f.minimum);
  request();
}
function stopRotation() {
  motion.settling = null;
  motion.settleArmed = false;
  velocity.yaw = velocity.pitch = pendingRot.yaw = pendingRot.pitch = 0;
  motion.glide = CONFIG.glideSeconds;
}

function release(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (pointers.size) {
    const rest = pointers.values().next().value;
    rest.x0 = rest.x;
    rest.y0 = rest.y;
    rest.canTap = false;
    rest.rebase = true;
    inputState.pinch = 0;
    motion.rotTime = e.timeStamp;
    motion.dragActive = false;
    resetTap();
    return;
  }
  if (e.type !== 'pointerup') {
    stopRotation();
    resetTap();
    return;
  }
  if (
    !motion.dragActive &&
    p.canTap &&
    e.timeStamp - p.start < 540 &&
    Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < p.threshold
  )
    onTap(e.clientX, e.clientY, e.timeStamp);
  else resetTap();
  if (motion.dragActive && !reduced.matches) {
    const damping = Math.exp(-max(0, e.timeStamp - motion.rotTime - 32) / 70);
    velocity.yaw *= damping;
    velocity.pitch *= damping;
    motion.glide = 0;
    motion.settleArmed = true;
  }
  motion.dragActive = false;
  request();
}

function resetGesture() {
  resetTap();
  stopRotation();
  pointers.clear();
  inputState.hover = null;
  motion.dragActive = false;
}

export { resetTap, stopRotation, resetGesture };

export function bindInteraction() {
  canvas.addEventListener('pointerdown', (e) => {
    if (storyState.tree && (!storyState.tree.ready || pointers.size)) return;
    if (e.button !== 0 || pointers.size >= 2) return;
    // 第二次按下先暂停判决，保留时间和坐标给真正的双击。
    if (inputState.tap) {
      clearTimeout(inputState.timer);
      inputState.timer = 0;
    }
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX,
      y = e.clientY;
    pointers.set(e.pointerId, {
      x,
      y,
      x0: x,
      y0: y,
      start: e.timeStamp,
      canTap: true,
      threshold: e.pointerType === 'touch' ? CONFIG.mobile.dragPx : CONFIG.dragPx
    });
    inputState.hover = null;
    motion.dragActive = false;
    stopRotation();
    motion.rotTime = e.timeStamp;
    if (pointers.size === 2) {
      resetTap();
      for (const p of pointers.values()) p.canTap = false;
      inputState.pinch = distance();
      inputState.pinchCamera = motion.cameraGoal;
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const x = e.clientX,
      y = e.clientY,
      p = pointers.get(e.pointerId);
    if (!p) {
      if (!pointers.size && e.pointerType !== 'touch') {
        if (inputState.hover && !reduced.matches && !storyState.tree) {
          const line = inputState.stroke ??= inputState.hover;
          line.endX = x;
          line.endY = y;
        }
        inputState.hover = { x, y };
      }
      return;
    }
    const ax = x - p.x,
      ay = y - p.y;
    p.x = x;
    p.y = y;
    if (pointers.size === 2) {
      zoom((inputState.pinchCamera * inputState.pinch) / distance());
      return;
    }
    if ((p.canTap || p.rebase) && Math.hypot(x - p.x0, y - p.y0) < p.threshold) return;
    p.rebase = false;
    if (!motion.dragActive) resetTap();
    p.canTap = false;
    motion.dragActive = true;
    if (e.pointerType === 'touch' && storyState.act === 0 && !storyState.tree && !reduced.matches)
      waterWord(x, y, x - ax, y - ay, true);
    const gain = 1.21 / max(viewState.radius, 160),
      a = ax * gain,
      b = storyState.tree ? 0 : ay * gain;
    pendingRot.yaw += a;
    pendingRot.pitch += b;
    const dt = clamp((e.timeStamp - motion.rotTime) / 1000, 0.004, 0.06),
      mix = 1 - Math.exp(-dt * 21);
    velocity.yaw += (clamp(a / dt, -4, 4) - velocity.yaw) * mix;
    velocity.pitch += (clamp(b / dt, -3, 3) - velocity.pitch) * mix;
    motion.rotTime = e.timeStamp;
    request();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, release);
  canvas.addEventListener('pointerleave', () => (inputState.hover = null));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewState.H : 1);
      zoom(motion.cameraGoal * Math.exp(clamp(delta * (e.ctrlKey ? 0.009 : 0.00115), -0.38, 0.38)));
    },
    { passive: false }
  );
  labels.forEach((label, i) => {
    const b = document.createElement('button');
    b.title = label;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(!i));
    let paths = '';
    for (let j = 0; j < (i < 3 ? 6 : 1); j++)
      paths += '<path transform="rotate(' + j * 60 + ' 15 15)" d="' + shapes[i] + '"/>';
    b.innerHTML = '<svg viewBox="0 0 30 30" aria-hidden="true">' + paths + '</svg>';
    b.onclick = () => {
      resetTap();
      choose(i);
    };
    menu.append(b);
  });
}
