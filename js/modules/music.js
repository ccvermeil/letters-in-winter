import { cinema } from '../state.js';
import { CONFIG, params } from '../config.js';
import { envelope } from '../data.js';
// Cristales 的离线响度包络。按播放时间取样，不创建跨域媒体节点。
function setupMusic({ root, canvas, clamp, max, smooth, reduced, scene, stopBells }) {
  const cfg = CONFIG.music,
    player = document.getElementById('player-audio'),
    button = document.getElementById('player-toggle'),
    vinyl = document.getElementById('player-vinyl');
  const mobileAudio = matchMedia('(pointer:coarse), (max-width:760px)').matches;
  let mobileTrack = mobileAudio && cfg.src === './assets/audio/Cristales.mp3' && !!cfg.mobileSrc;
  const album = document.querySelector('.player-album'),
    disc = album.querySelector('.player-disc'),
    track = album.querySelector('.player-track');
  const groove = album.querySelector('.player-grooves circle');
  let grooveStep = -1;
  const bars = button.querySelectorAll('i'),
    hint = document.getElementById('player-hint');
  const key = 'winter.musicMuted';
  let muted = false,
    wanted = false,
    playing = false,
    attempt = 0,
    automatic = cfg.firstInteraction,
    failed = false,
    hidden = false;
  let angle = 0,
    speed = 0,
    gain = 0,
    from = 0,
    to = 0,
    ramp = 0,
    begin = 0,
    lastSample = -100,
    lastTime = 0,
    level = 0;
  try {
    muted = localStorage.getItem(key) === '1';
  } catch {}
  if (params.get('music') === 'off') muted = true;
  function render() {
    const title = failed ? '音乐不可用，点击重试' : (wanted ? '暂停' : '播放') + ' · Cristales';
    for (const b of [button, vinyl]) {
      b.title = title + (b === button ? ' · 长按调音量' : '');
      b.setAttribute('aria-label', title);
      b.setAttribute('aria-pressed', String(wanted));
    }
    root.classList.toggle('player-playing', playing);
    track.textContent = playing ? 'Now playing · Cristales' : 'Side A・Warm Lights';
    if (playing || muted || !automatic) hint.hidden = true;
    if (failed) {
      hint.textContent = '音乐暂不可用';
      hint.hidden = false;
    }
  }
  function fade(value, ms) {
    from = gain;
    to = clamp(value, 0, 1);
    ramp = ms;
    begin = performance.now();
  }
  function setVolume(v) {
    if (gain === v && player.volume === v * cinema.gain) return;
    gain = v;
    player.volume = v * cinema.gain;
  }
  function halt() {
    attempt++;
    playing = false;
    fade(0, 0);
    setVolume(0);
    player.pause();
    level = 0;
    render();
  }
  function unavailable(id) {
    if (id !== attempt) return;
    if (mobileTrack && player.error && wanted) {
      mobileTrack = false;
      start();
      return;
    }
    failed = true;
    wanted = false;
    automatic = false;
    halt();
  }
  function start() {
    if (hidden || document.hidden) return;
    wanted = true;
    automatic = false;
    failed = false;
    const id = ++attempt;
    if (!player.getAttribute('src') || player.error) player.src = mobileTrack ? cfg.mobileSrc : cfg.src;
    if (player.paused) setVolume(0.01);
    render();
    player
      .play()
      .then(() => {
        if (id !== attempt || !wanted) return;
        playing = true;
        fade(volumeGoal(), cfg.fadeIn);
        render();
      })
      .catch((err) => {
        if (id !== attempt) return;
        if (err.name !== 'NotAllowedError') return unavailable(id);
        playing = wanted = failed = false;
        automatic = cfg.firstInteraction;
        hint.hidden = !automatic;
        render();
      });
  }
  function toggle() {
    muted = wanted;
    automatic = false;
    if (muted) stopBells();
    try {
      localStorage.setItem(key, muted ? '1' : '0');
    } catch {}
    if (muted) {
      wanted = false;
      attempt++;
      render();
      if (playing) fade(0, cfg.fadeOut);
      else halt();
    } else start();
  }
  const volumePanel = document.querySelector('#player-volume'),
    slider = volumePanel.querySelector('input'),
    readout = volumePanel.querySelector('output');
  const nominal = mobileAudio ? cfg.mobileVolume : cfg.volume;
  let held = false,
    longPress = 0,
    autoHide = 0;
  slider.value = Math.round(100 * nominal);
  try {
    const saved = localStorage.getItem('winter.volume14');
    if (saved !== null) slider.value = saved;
  } catch {}
  function showVolume() {
    clearTimeout(autoHide);
    volumePanel.hidden = false;
    held = true;
    autoHide = setTimeout(() => {
      if (!volumePanel.contains(document.activeElement)) volumePanel.hidden = true;
    }, 5000);
  }
  function resetPress() {
    clearTimeout(longPress);
  }
  button.addEventListener('pointerdown', (e) => {
    resetPress();
    held = false;
    if (e.button === 0) longPress = setTimeout(showVolume, 500);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, resetPress);
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      showVolume();
      slider.focus();
    }
  });
  button.onclick = (e) => {
    if (held && e.detail) {
      held = false;
      return;
    }
    volumePanel.hidden = true;
    toggle();
  };
  vinyl.onclick = toggle;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!volumePanel.contains(e.target) && !button.contains(e.target)) volumePanel.hidden = true;
    },
    true
  );
  volumePanel.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      volumePanel.hidden = true;
      button.focus();
    }
  };
  volumePanel.onfocusout = () => (volumePanel.hidden = true);
  readout.textContent = slider.value + '%';
  slider.oninput = () => {
    readout.textContent = slider.value + '%';
    try {
      localStorage.setItem('winter.volume14', slider.value);
    } catch {}
    if (playing && wanted) fade(volumeGoal(), 120);
    if (!Number(slider.value)) stopBells();
  };

  player.addEventListener('error', () => {
    if (wanted) unavailable(attempt);
  });
  player.addEventListener('pause', () => {
    if (playing && !document.hidden && !hidden && player.paused) {
      playing = wanted = false;
      level = 0;
      render();
    }
  });
  function first(e) {
    if (cinema.phase !== 'idle' || !automatic || muted || !e.isTrusted) return;
    if (
      e.type === 'click' &&
      e.target.closest('#cinema-open,#player-toggle,#player-vinyl,#camera-toggle,#camera-box,dialog,input')
    )
      return;
    start();
  }
  document.addEventListener('click', first, true);
  canvas.addEventListener('pointerup', first);
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.target.closest('input,textarea,dialog,button,[contenteditable]')
      )
        return;
      if (e.key.length === 1 || ['Enter', 'ArrowLeft', 'ArrowRight'].includes(e.key)) first(e);
    },
    true
  );
  function suspend() {
    hidden = true;
    halt();
  }
  function resume() {
    if (!hidden || document.hidden) return;
    hidden = false;
    if (wanted) start();
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? suspend() : resume()));
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', resume);
  function volumeGoal() {
    return clamp((sceneVolume() * Number(slider.value)) / (100 * max(0.001, nominal)), 0, 1);
  }
  function sceneVolume() {
    const { egg, tree } = scene();
    if (mobileAudio)
      return egg === 'letter' ? cfg.mobileReading : tree && !tree.ready ? cfg.mobileGather : cfg.mobileVolume;
    if (egg === 'letter') return cfg.reading;
    if (tree && !tree.ready) return cfg.gather;
    return cfg.volume;
  }
  function tick(t) {
    const { act } = scene();
    const dt = clamp(t - lastTime, 0, 100);
    lastTime = t;
    if (playing) {
      if (wanted && to !== volumeGoal()) fade(volumeGoal(), 1250);
      const f = clamp((t - begin) / max(1, ramp), 0, 1);
      setVolume(from + (to - from) * smooth(f));
      if (!wanted && f === 1) halt();
    }
    if (act === 1 && player.duration > 0) {
      const part = Math.floor((600 * player.currentTime) / player.duration);
      if (part !== grooveStep) {
        grooveStep = part;
        groove.style.strokeDashoffset = 1 - part / 600;
        album.style.setProperty('--groove', (part / 600) * 15 + 'deg');
      }
    }
    if (reduced.matches) return;
    if (playing && t - lastSample >= 82) {
      lastSample = t;
      const i = Math.floor(player.currentTime * 12);
      const power = cfg.src === './assets/audio/Cristales.mp3' ? (envelope[i] || 0) / 255 : 0.35;
      level += ((power * gain) / max(0.01, mobileAudio ? cfg.mobileVolume : cfg.volume) - level) * 0.32;
      for (let j = 0; j < 5; j++)
        bars[j].style.transform =
          'scaleY(' + (0.19 + (0.3 + level * 0.62) * (0.5 + 0.5 * Math.sin(i * 0.57 + j * 2.38))) + ')';
      if (act === 1) album.style.setProperty('--sound', level.toFixed(2));
    }
    if (act === 1 && (playing || speed > 0.001)) {
      speed += ((playing ? 1 : 0) - speed) * (1 - Math.exp(-dt / 480));
      angle = (angle + (dt * speed * 360) / 29000) % 360;
      disc.style.transform = 'rotate(' + angle + 'deg)';
    } else if (act !== 1) speed = 0;
  }
  render();
  if (cfg.autoplay && !muted) {
    if (document.hidden) {
      hidden = true;
      wanted = true;
    } else start();
  }
  return {
    beginScreening(sound) {
      const saved = { muted, wanted, automatic, time: player.currentTime, volume: slider.value };
      wanted = automatic = false;
      halt();
      muted = !sound;
      stopBells();
      return {
        play() {
          if (!sound) return;
          if (!Number(slider.value)) slider.value = Math.round(nominal * 100);
          player.currentTime = 0;
          start();
        },
        restore() {
          wanted = false;
          halt();
          stopBells();
          slider.value = saved.volume;
          muted = saved.muted;
          automatic = saved.automatic;
          player.currentTime = saved.time;
          wanted = saved.wanted;
          if (wanted) start();
          else render();
        }
      };
    },
    tick,
    first,
    soundEnabled: () => !muted && Number(slider.value) > 0,
    audible: () => playing && wanted && !muted && slider.value > 0,
    level: () => slider.value / 100,
    energy: () => (reduced.matches ? 0 : level)
  };
}

export { setupMusic };
