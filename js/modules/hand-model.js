import { loadScript } from '../api.js';

// 隔离每次运行时实例，失败后销毁其全局 WASM 状态。二进制通过本地脚本解包。
export async function loadHands(frame, base, local, isActive, receive) {
  const w = frame.contentWindow,
    doc = w.document,
    urls = Object.create(null);
  w.HTMLVideoElement = HTMLVideoElement;
  const script = (name) => loadScript(doc, base + name);

  await script('hands.js');
  if (!isActive() || !w.Hands) throw Error('hands');
  if (local) {
    const simd = WebAssembly.validate(
      new Uint8Array([
        0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 9, 1, 7, 0, 65, 0, 253, 15, 26, 11
      ])
    );
    const bin = 'hands_solution_' + (simd ? 'simd_' : '') + 'wasm_bin';
    w.unpack = (name, data) => {
      if (!isActive()) return;
      const str = atob(data),
        bytes = new Uint8Array(str.length);
      for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
      const type = name.endsWith('.js')
        ? 'text/javascript'
        : name.endsWith('.wasm')
          ? 'application/wasm'
          : 'application/octet-stream';
      urls[name] = w.URL.createObjectURL(new w.Blob([bytes], { type }));
    };
    await Promise.all(
      [
        bin + '.js',
        bin + '.wasm',
        'hands_solution_packed_assets_loader.js',
        'hands_solution_packed_assets.data',
        'hands.binarypb',
        'hand_landmark_lite.tflite'
      ].map((name) => script(name + '.js'))
    );
  }
  if (!isActive()) throw Error('cancel');
  const hands = new w.Hands({ locateFile: (name) => urls[name] || base + name });
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 0,
    selfieMode: false,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.55
  });
  hands.onResults((r) => {
    if (isActive()) receive(r.multiHandLandmarks?.[0], performance.now());
  });
  await hands.initialize();
  return hands;
}
