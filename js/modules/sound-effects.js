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
    // Cristales 的 D、F♯、A 骨架。保留原来的七个时间点和许愿回音。
    const at = ac.currentTime,
      base = [440, 293.66, 369.99, 440, 493.88, 554.37, 587.33, 440][j],
      peak = [0.008, 0.009, 0.008, 0.0075, 0.007, 0.008, 0.014, 0.009][j] * music.level(),
      // 泛音稍先显露，随后让基音托住余韵。
      rise = j === 6 ? 0.082 : 0.060;
    [1, 2.002, 3.006].forEach((k, i) => {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        attack = rise * [1, 0.72, 0.62][i],
        tail = (j === 6 ? 3.8 : 2.15) * [1, 0.76, 0.42][i],
        amplitude = peak * [0.98, 0.214, 0.063][i];
      o.frequency.value = base * k;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(amplitude * 0.12, at + attack * 0.25);
      g.gain.linearRampToValueAtTime(amplitude, at + attack);
      g.gain.exponentialRampToValueAtTime(Math.max(1e-8, amplitude * 0.001), at + tail - 0.04);
      g.gain.linearRampToValueAtTime(0, at + tail);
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
