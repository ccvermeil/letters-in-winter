function createBells(music) {
  let ac;
  const active = new Set();
  function stop() {
    for (const o of active)
      try {
        o.stop();
      } catch {}
    active.clear();
  }
  function prepare() {
    if (!music.audible()) return;
    try {
      ac ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch {}
  }
  function note(j) {
    if (!music.audible() || ac?.state !== 'running' || document.hidden) return;
    const at = ac.currentTime,
      base = [1318.51, 523.25, 659.26, 783.99, 987.77, 1174.66, 1046.5, 1567.98][j];
    [1, 2.003, 3.012].forEach((k, i) => {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        tail = (j === 6 ? 3.6 : 1.65) / (1 + i * 0.55);
      o.frequency.value = base * k;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(((j === 6 ? 0.035 : 0.015) * music.level()) / (1 + 3 * i), at + 0.018);
      g.gain.exponentialRampToValueAtTime(0.00001, at + tail);
      o.connect(g).connect(ac.destination);
      active.add(o);
      o.onended = () => {
        active.delete(o);
        g.disconnect();
        o.disconnect();
      };
      o.start(at);
      o.stop(at + tail);
    });
  }
  function texture(kind) {
    prepare();
    if (!music.audible() || !ac) return;
    const pulse = kind === 'pulse',
      duration = pulse ? 0.68 : kind === 'letter' ? 0.54 : 0.36;
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate),
      arr = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < arr.length; i++) {
      const t = i / ac.sampleRate,
        f = t / duration;
      const noise = Math.random() - 0.5;
      const beat = t < 0.28 ? t : t - 0.28;
      arr[i] =
        music.level() *
        (pulse
          ? 0.09 * Math.sin(2 * Math.PI * beat * (95 - 40 * beat)) * Math.exp(-beat * 17) * Math.min(1, beat * 100)
          : 0.019 * (noise - last * 0.78) * Math.sin(f * Math.PI) ** 2 * (0.72 + 0.28 * Math.sin(t * 87)));
      last = noise;
    }
    const node = ac.createBufferSource();
    node.buffer = buf;
    node.connect(ac.destination);
    active.add(node);
    node.onended = () => {
      active.delete(node);
      node.disconnect();
    };
    node.start();
  }
  return { prepare, note, stop, texture };
}

export { createBells };
