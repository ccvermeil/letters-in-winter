import { performHeartbeat } from './hearts.js';
import { createGestureEffects } from './gesture-effects.js';
import { loadHands } from './hand-model.js';
import { root, instructions, gallery, letter, lightTree, airButton } from './elements.js';
import { gl } from './gpu.js';
import { choose } from './physics.js';
import { pointers } from './buffers.js';
import { resize } from './viewport.js';
import { winterEgg } from './first-snow.js';
import { exitEgg } from './eggs.js';
import { fold } from './winter-note.js';
import { post } from './composer.js';
import { quality, storyState, resetBudget, renderState, viewState, motion } from '../state.js';
import { CONFIG } from '../config.js';
import { createPortrait } from './portrait.js';
import { clamp, floats, max, min } from '../utils.js';
import { timed } from '../api.js';
import { classifyHand } from './gesture.js';
import { labels } from '../data.js';

let endAir = () => {};
// 预览使用独立的小画布。原 video 始终直接供手势模型读取。

function startAir() {
  const config = CONFIG.gestures,
    $ = (s) => document.getElementById(s);
  const video = $('camera-video'),
    view = $('camera-view'),
    box = $('camera-box'),
    status = $('camera-status'),
    star = $('gesture-stars');
  const ctx = $('gesture-bones').getContext('2d'),
    life = new AbortController(),
    options = { signal: life.signal };
  const portrait = createPortrait(video, view, box, options, clamp, () => storyState.act);
  const desktop = matchMedia('(min-width:1024px) and (pointer:fine) and (hover:hover)');
  let live = true,
    stream,
    raf,
    host,
    model,
    busy = false,
    loading = false,
    source = 0,
    lastSend = -Infinity,
    lastFrame = 0;
  const bar = $('camera-bar'),
    foldView = $('camera-fold');
  let collapsed = false;
  function preview(folded) {
    if (folded) portrait.hide();
    collapsed = folded;
    box.classList.toggle('camera-folded', folded);
    foldView.setAttribute('aria-expanded', String(!folded));
    foldView.title = folded ? '展开预览' : '收起预览';
    foldView.setAttribute('aria-label', foldView.title);
  }
  foldView.addEventListener('click', () => preview(!collapsed), options);
  $('camera-stop').addEventListener('click', () => stop(), options);
  const { pulse, cleanupFx } = createGestureEffects(star, box, bar, preview);
  const roots = [new URL(config.local, document.baseURI).href, ...config.mirrors];
  const say = (t) => {
    if (live && status.textContent !== t) status.textContent = t;
  };
  const stopTracks = (s) => s?.getTracks().forEach((t) => t.stop());
  function dispose() {
    const old = model;
    model = null;
    if (old)
      try {
        Promise.resolve(old.close()).catch(() => {});
      } catch {}
    host?.remove();
    host = null;
  }
  function stop(message) {
    if (!live) return;
    if (storyState.egg === 'frost') exitEgg();
    live = quality.airMode = false;
    life.abort();
    cancelAnimationFrame(raf);
    stopTracks(stream);
    portrait.stop();
    cleanupFx();
    resetBudget();
    video.srcObject = null;
    dispose();
    endAir = () => {};
    if (quality.lightMesh) {
      gl.deleteBuffer(quality.lightMesh.handle);
      quality.lightMesh = null;
    }
    root.classList.remove('camera-tracking');
    airButton.setAttribute('aria-pressed', 'false');
    ctx.clearRect(0, 0, 320, 240);
    star.hidden = view.hidden = true;
    box.hidden = !message;
    if (message) {
      status.textContent = message;
      setTimeout(() => {
        if (!quality.airMode && status.textContent === message) box.hidden = true;
      }, 4800);
    }
    if (renderState.ok) resize();
  }
  endAir = () => stop();
  quality.airMode = true;
  quality.airDpr = config.dpr;
  resetBudget();
  root.classList.add('camera-tracking');
  airButton.setAttribute('aria-pressed', 'true');
  box.hidden = false;
  say('请允许使用摄像头');
  resize();
  desktop.addEventListener(
    'change',
    () => {
      if (!desktop.matches) stop();
    },
    options
  );
  window.addEventListener('pagehide', endAir, options);
  $('camera-off').addEventListener(
    'click',
    (e) => {
      e.stopPropagation();
      stop();
    },
    options
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stop();
    },
    options
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !storyState.egg && instructions.hidden) stop();
    },
    options
  );

  async function load() {
    if (!live || loading) return;
    loading = true;
    dispose();
    lose();
    while (live && source < roots.length) {
      const i = source++;
      say(i ? '正在尝试镜像 ' + i : '正在载入本地手势');
      const f = (host = document.createElement('iframe'));
      f.hidden = true;
      f.title = '手势识别';
      document.body.append(f);
      try {
        const instance = await timed(
          loadHands(f, roots[i], i === 0, () => live && host === f, receive),
          i ? 7000 : 12000
        );
        if (!live || host !== f) return;
        model = instance;
        loading = false;
        say('请比出一、二或三指');
        return;
      } catch {
        dispose();
      }
    }
    if (live) say('手势不可用 · 仅预览');
    loading = false;
  }
  let cadence = config.interval,
    slow = 0,
    fast = 0;
  async function infer() {
    busy = true;
    const start = performance.now();
    try {
      await timed(model.send({ image: video }), 4500);
    } catch {
      if (live) load();
    } finally {
      const cost = performance.now() - start;
      slow = cost > cadence * 0.84 ? slow + 1 : 0;
      fast = cost < cadence * 0.45 ? fast + 1 : 0;
      if (slow >= 3 || fast >= 18) {
        cadence = clamp(cadence + (slow >= 3 ? 20 : -20), config.interval, config.maxInterval);
        slow = fast = 0;
      }
      busy = false;
    }
  }
  async function open() {
    if (!navigator.mediaDevices?.getUserMedia) return stop('请用 HTTPS 或本地浏览器打开');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 } },
        audio: false
      });
      if (!live) {
        stopTracks(s);
        return;
      }
      stream = s;
      s.getVideoTracks()[0].addEventListener('ended', () => stop('摄像头已断开'), options);
      video.srcObject = s;
      await timed(video.play(), 6000);
      if (!live) return;
      bar.hidden = view.hidden = false;
      load();
      raf = requestAnimationFrame(loop);
    } catch (e) {
      stop(e.name === 'NotAllowedError' ? '摄像头未获授权' : '摄像头不可用，请检查设备');
    }
  }
  const edges = [
    0, 1, 1, 2, 2, 3, 3, 4, 0, 5, 5, 6, 6, 7, 7, 8, 5, 9, 9, 10, 10, 11, 11, 12, 9, 13, 13, 14, 14, 15, 15, 16, 13,
    17, 17, 18, 18, 19, 19, 20, 17, 0
  ];
  const raw = floats(42),
    pts = floats(42);
  let latched = '',
    relaxed = 0,
    samples = 0,
    stableU = 0,
    stableV = 0,
    seen = 0,
    pose = '',
    since = 0,
    blocked = 0,
    triggered = false;
  let heldX = 0,
    heldY = 0;
  const sx = (u) => clamp((u - 0.12) / 0.76, 0, 0.9999) * viewState.W,
    sy = (v) => clamp((v - 0.1) / 0.76, 0, 0.9999) * viewState.H;
  function lose() {
    seen = samples = 0;
    pose = '';
    triggered = false;
    ctx.clearRect(0, 0, 320, 240);
  }
  function receive(hand, t) {
    portrait.occlude(hand);
    if (post.open || !instructions.hidden || !hand || hand.length !== 21) {
      if (++relaxed >= 3) latched = '';
      lose();
      say('请比出一、二或三指');
      return;
    }
    if (t - seen > 400) {
      if ((seen && t - seen > 1050) || (!seen && t > blocked + 200)) latched = '';
      lose();
    }
    for (let i = 0; i < 21; i++) {
      raw[2 * i] = 1 - hand[i].x;
      raw[2 * i + 1] = hand[i].y;
    }
    if (!seen) {
      pts.set(raw);
    }
    seen = t;
    const next = classifyHand(raw);
    if (next === null) {
      lose();
      say('请稍靠近镜头');
      return;
    }
    const u = (raw[0] + raw[10] + raw[18] + raw[34]) * 0.25,
      v = (raw[1] + raw[11] + raw[19] + raw[35]) * 0.25;
    if (next === latched) relaxed = 0;
    else if (++relaxed >= 3) latched = '';
    if (next !== pose) {
      pose = next;
      since = t;
      samples = 0;
      stableU = u;
      stableV = v;
      triggered = false;
      if (next === 'one') say('食指 · 稳住换款');
      if (next === 'two') say('稳住切换雪晶与丝带');
      if (next === 'egg') say('稳住开启或收起彩蛋');
      if (!next) say('请比出一、二或三指');
    }
    if ((pose === 'two' || pose === 'egg') && Math.hypot(u - stableU, v - stableV) > 0.058) {
      stableU = u;
      stableV = v;
      since = t;
      samples = 0;
    }
    samples++;
    const tipX = sx(raw[16]),
      tipY = sy(raw[17]);
    if (pointers.size) {
      lose();
      return;
    }
    if (pose === 'one' && (since === t || Math.hypot(tipX - heldX, tipY - heldY) > max(30, viewState.W * 0.04))) {
      since = t;
      heldX = tipX;
      heldY = tipY;
    }
    if (
      t < blocked ||
      triggered ||
      pose === latched ||
      samples < config.poseSamples ||
      t - since < config.pose ||
      pose === ''
    )
      return;
    if (pose === 'egg') {
      if (letter.open) fold();
      else if (storyState.act === 0) winterEgg();
      else if (storyState.act === 3) {
        if (storyState.tree) exitEgg();
        else lightTree.onclick();
      } else if (storyState.act === 1) performHeartbeat();
      else gallery.click();
    } else if (!storyState.tree && !letter.open && pose === 'one')
      choose(motion.target < 3 ? (motion.target + 1) % 3 : 3 + ((motion.target - 2) % 4));
    else if (!storyState.tree && !letter.open && pose === 'two')
      choose(motion.target < 3 ? 3 + max(0, motion.lastSilk) : motion.lastSnow);
    else return;
    pulse(pose === 'egg' ? 'amber' : pose === 'two' ? 'cross' : 'flash', tipX, tipY);
    triggered = true;
    latched = pose;
    relaxed = 0;
    blocked = t + config.cooldown;
    say(pose === 'egg' ? '冬日彩蛋' : labels[motion.target]);
  }
  function showHand(now, dt) {
    const f = 1 - Math.exp(-dt / 49);
    for (let i = 0; i < 42; i++) pts[i] += (raw[i] - pts[i]) * f;
    if (!collapsed) {
      ctx.clearRect(0, 0, 320, 240);
      ctx.strokeStyle = '#fff9e9f5';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      for (let i = 0; i < edges.length; i += 2) {
        const a = edges[i] * 2,
          b = edges[i + 1] * 2;
        ctx.moveTo(320 * pts[a], 240 * pts[a + 1]);
        ctx.lineTo(320 * pts[b], 240 * pts[b + 1]);
      }
      ctx.stroke();
    }
  }
  function loop(t) {
    if (!live) return;
    raf = requestAnimationFrame(loop);
    const dt = min(70, t - lastFrame);
    lastFrame = t;
    if (seen && t - seen > 410) lose();
    if (seen) showHand(t, dt);
    portrait.tick(t);
    if (!live || busy || video.readyState < 2 || t - lastSend < cadence) return;
    lastSend = t;
    if (model) infer();
  }
  open();
}

export { endAir };

export function bindCamera() {
  airButton.onclick = () => {
    if (quality.airMode) {
      endAir();
      return;
    }
    if (airButton.offsetWidth) startAir();
  };
}
