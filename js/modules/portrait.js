import { portraitVertex, portraitFragment } from './portrait-shaders.js';
import { loadPortraitSource } from '../api.js';
import { CONFIG } from '../config.js';
function createPortrait(video, view, box, options, clamp, getAct) {
  const el = (id) => document.getElementById(id),
    btn = el('portrait-mode'),
    panel = el('portrait-panel'),
    out = el('portrait-canvas'),
    msg = el('portrait-note');
  const names = ['原相', '初雪', '暖冬', '月光'],
    params = CONFIG.portrait,
    defaults = [...params.face, ...params.hair, params.amount];
  const labels =
    '自然磨皮 肤色提亮 均匀肤色 黑眼圈淡化 眼神提亮 五官清晰 自然瘦脸 大眼 立体补光 发丝柔顺 发色增强 发丝高光 暗部恢复 碎发弱化 发顶蓬松 冬日轮廓光 滤镜浓度'.split(
      ' '
    );
  const key = 'winter.portrait1';
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  let choice = Number.isInteger(saved.mode) && saved.mode >= 0 && saved.mode < 4 ? saved.mode : params.mode,
    auto = !!saved.auto;
  const levels = defaults.map((n, i) => (Number.isFinite(saved.levels?.[i]) ? clamp(saved.levels[i], 0, 100) : n));
  const amounts = new Float32Array(16),
    marks = new Float32Array(30);
  let mode = -1,
    disposed = false,
    comparing = false,
    loading = false,
    worker,
    ready = false,
    failed = false,
    hairOK = false,
    waiting = false,
    glp,
    program,
    u = {},
    maskTex,
    videoTexture;
  let occlusion = 1,
    protection = 1,
    tickAt = -Infinity,
    sentAt = -Infinity,
    hairAt = -Infinity,
    seenAt = -Infinity,
    maskAt = -Infinity,
    lastFrameTime = -1,
    slow = false,
    lag = 0,
    initTimer;
  const note = (str) => {
    if (msg.textContent !== str) msg.textContent = str;
  };
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ mode: choice, auto, levels }));
    } catch {}
  };
  const listen = (node, type, fn) => node.addEventListener(type, fn, options);
  const sliders = labels.map((text, i) => {
    const row = document.createElement('label'),
      slider = document.createElement('input'),
      val = document.createElement('output');
    row.textContent = text;
    slider.type = 'range';
    slider.min = 0;
    slider.max = 100;
    slider.value = levels[i];
    val.textContent = levels[i] + '%';
    row.append(slider, val);
    el(i === 16 ? 'portrait-grade' : i < 9 ? 'portrait-face' : 'portrait-hair').append(row);
    listen(slider, 'input', () => {
      levels[i] = +slider.value;
      val.textContent = levels[i] + '%';
      save();
    });
    return slider;
  });
  function show(open) {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  }
  function select() {
    mode = auto ? [1, 2, 1, 3][getAct()] : choice;
    btn.textContent = '美颜 · ' + names[mode];
    el('portrait-auto').checked = auto;
    for (const b of panel.querySelectorAll('[data-mode]'))
      b.setAttribute('aria-pressed', String(+b.dataset.mode === mode));
    view.classList.toggle('camera-original', !mode || comparing);
    if (!mode) {
      note('原始画面');
      out.hidden = true;
    } else note(failed ? '轻量调色 · 模型不可用' : ready ? '等待人脸' : '正在准备本地人像');
    view.dataset.look = !mode || ready ? 'raw' : ['raw', 'natural', 'warm', 'moon'][mode];
  }
  for (const b of panel.querySelectorAll('[data-mode]'))
    listen(b, 'click', () => {
      auto = false;
      choice = +b.dataset.mode;
      select();
      save();
    });
  listen(el('portrait-auto'), 'change', (e) => {
    auto = e.target.checked;
    select();
    save();
  });
  listen(el('portrait-reset'), 'click', () => {
    sliders.forEach((slider, i) => {
      slider.value = levels[i] = defaults[i];
      slider.nextElementSibling.textContent = levels[i] + '%';
    });
    auto = false;
    choice = params.mode;
    select();
    save();
  });
  listen(btn, 'click', () => show(panel.hidden));
  listen(el('portrait-close'), 'click', () => show(false));
  listen(panel, 'keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      show(false);
      btn.focus();
    }
  });
  listen(document, 'pointerdown', (e) => {
    if (!box.contains(e.target)) show(false);
  });
  function compare(value) {
    comparing = value;
    view.classList.toggle('camera-original', !mode || value);
  }
  const compareBtn = el('portrait-compare');
  listen(compareBtn, 'pointerdown', (e) => {
    compareBtn.setPointerCapture(e.pointerId);
    compare(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup'])
    listen(compareBtn, type, () => compare(false));
  listen(compareBtn, 'keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') compare(true);
  });
  listen(window, 'blur', () => compare(false));
  select();
  function texture(i) {
    const g = glp,
      x = g.createTexture();
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, x);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    return x;
  }
  function setup() {
    const g = (glp = out.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power'
    }));
    if (!g) throw Error('preview WebGL');
    program = g.createProgram();
    function attach(type, src) {
      const s = g.createShader(type);
      g.shaderSource(s, src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
      g.attachShader(program, s);
      g.deleteShader(s);
    }
    attach(g.VERTEX_SHADER, portraitVertex);
    attach(g.FRAGMENT_SHADER, portraitFragment);
    g.linkProgram(program);
    if (!g.getProgramParameter(program, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(program));
    g.useProgram(program);
    const a = g.getAttribLocation(program, 'xy');
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(a);
    g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    for (const k of ['p', 'v', 'mode', 'seg', 'px', 'found', 'amount', 'videoTex', 'hairTex'])
      u[k] = g.getUniformLocation(program, k);
    videoTexture = texture(0);
    maskTex = texture(1);
    g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, 1, 1, 0, g.LUMINANCE, g.UNSIGNED_BYTE, new Uint8Array([0]));
    g.uniform1i(u.videoTex, 0);
    g.uniform1i(u.hairTex, 1);
    listen(out, 'webglcontextlost', () => fail('context lost'));
  }
  function fail(reason) {
    if (disposed || failed) return;
    failed = true;
    ready = false;
    worker?.terminate();
    out.hidden = true;
    view.dataset.look = ['raw', 'natural', 'warm', 'moon'][mode];
    note('轻量调色 · 本地模型不可用');
    console.warn('Portrait fallback', reason);
  }
  function receive({ data: d }) {
    if (disposed || failed) return;
    if (d.error) {
      fail(d.error);
      return;
    }
    if (d.ready) {
      clearTimeout(initTimer);
      ready = true;
      hairOK = d.hair;
      view.dataset.look = 'raw';
      return;
    }
    waiting = false;
    const now = performance.now();
    lag = lag * 0.8 + (now - sentAt) * 0.2;
    if (lag > 145) slow = true;
    else if (lag < 80) slow = false;
    if (d.noHair) hairOK = false;
    if (!d.points && mode && !box.classList.contains('camera-folded')) return;
    if (!mode || box.classList.contains('camera-folded')) {
      seenAt = maskAt = -Infinity;
      return;
    }
    const motion = Math.hypot(marks[20] - d.points[20], marks[21] - d.points[21]);
    const lerp = now - seenAt > 310 ? 1 : clamp(0.46 + motion * 8, 0.46, 1);
    seenAt = now;
    for (let i = 0; i < 30; i++) marks[i] += (d.points[i] - marks[i]) * lerp;
    if (d.mask) {
      const g = glp,
        prev = receive.mask;
      if (prev && prev.length === d.mask.length && now - maskAt < 400 && motion < 0.034 && !slow) {
        for (let i = 0; i < prev.length; i++) d.mask[i] = (d.mask[i] * 3 + prev[i]) >> 2;
      }
      receive.mask = d.mask;
      maskAt = now;
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_2D, maskTex);
      g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, d.w, d.h, 0, g.LUMINANCE, g.UNSIGNED_BYTE, d.mask);
    }
  }
  async function loadLocal() {
    loading = true;
    try {
      const source = await loadPortraitSource();
      if (disposed) return;
      setup();
      const src = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      try {
        worker = new Worker(src);
      } finally {
        URL.revokeObjectURL(src);
      }
      worker.onmessage = receive;
      worker.onerror = (e) => fail(e.message);
      initTimer = setTimeout(() => fail('timeout'), 22000);
    } catch (e) {
      fail(e);
    }
  }
  function tick(t) {
    if (auto && mode !== [1, 2, 1, 3][getAct()]) select();
    if (!mode || comparing || box.classList.contains('camera-folded') || video.readyState < 2 || failed) return;
    if (!loading) loadLocal();
    if (!ready) return;
    if (waiting && t - sentAt > 5500) {
      fail('preview timeout');
      return;
    }
    if (!waiting && t - sentAt >= (slow ? 155 : 99)) {
      const segment = hairOK && t - hairAt >= (slow ? clamp(lag * 2, 340, 800) : 196);
      if (segment) hairAt = t;
      waiting = true;
      sentAt = t;
      createImageBitmap(video)
        .then((frame) => {
          if (disposed || failed) {
            frame.close();
            return;
          }
          worker.postMessage({ frame, t, segment }, [frame]);
        })
        .catch(fail);
    }
    if (t - tickAt < 32 || video.currentTime === lastFrameTime) return;
    lastFrameTime = video.currentTime;
    tickAt = t;
    const face = t - seenAt < 360,
      seg = face && hairOK && t - maskAt < 530;
    note(face ? (hairOK ? '本地人像 · ' + (seg ? '美发已开启' : '定位发丝') : '本地人像 · 仅面部') : '等待人脸');
    if (!face) {
      out.hidden = true;
      return;
    }
    const g = glp;
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, videoTexture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, video);
    for (let i = 0; i < 16; i++) amounts[i] = levels[i] / 100;
    g.uniform2fv(u.p, marks);
    g.uniform1fv(u.v, amounts);
    g.uniform2f(u.px, 1.55 / video.videoWidth, 1.55 / video.videoHeight);
    protection += (occlusion - protection) * 0.32;
    g.uniform1f(u.mode, mode);
    g.uniform1f(u.amount, levels[16] / 100);
    g.uniform1f(u.seg, seg ? clamp((530 - t + maskAt) / 145, 0, 1) : 0);
    g.uniform1f(u.found, protection * clamp((360 - t + seenAt) / 120, 0, 1));
    g.drawArrays(g.TRIANGLES, 0, 3);
    out.hidden = false;
  }
  return {
    occlude(hand) {
      let overlaps = false;
      if (hand && performance.now() - seenAt < 360) {
        const x = (marks[0] + marks[2]) * 0.5,
          y = (marks[5] + marks[7]) * 0.5;
        for (const j of [0, 5, 8, 9, 12, 13, 16, 17, 20]) {
          if (
            Math.abs(hand[j].x - x) < Math.abs(marks[2] - marks[0]) * 0.51 &&
            Math.abs(hand[j].y - y) < Math.abs(marks[7] - marks[5]) * 0.5
          ) {
            overlaps = true;
            break;
          }
        }
      }
      occlusion = overlaps ? 0.28 : 1;
    },
    tick(t) {
      try {
        tick(t);
      } catch (e) {
        fail(e);
      }
    },
    hide() {
      show(false);
      compare(false);
      out.hidden = true;
      seenAt = maskAt = -Infinity;
    },
    stop() {
      disposed = true;
      clearTimeout(initTimer);
      worker?.terminate();
      show(false);
      glp?.getExtension('WEBGL_lose_context')?.loseContext();
      out.replaceWith(out.cloneNode(false));
      el('portrait-canvas').hidden = true;
      for (const id of ['portrait-grade', 'portrait-face', 'portrait-hair']) el(id).replaceChildren();
    }
  };
}

export { createPortrait };
