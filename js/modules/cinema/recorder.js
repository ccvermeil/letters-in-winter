// 只接受放映室所在的标签页。不会请求麦克风或摄像头。
const devices = navigator.mediaDevices;
let handle = '';
export function prepareCapture() {
  if (
    !window.isSecureContext ||
    !devices?.getDisplayMedia ||
    !window.MediaRecorder ||
    !devices.setCaptureHandleConfig ||
    window.top !== window
  )
    return false;
  try {
    handle = crypto.randomUUID();
    devices.setCaptureHandleConfig({ handle, permittedOrigins: [location.origin] });
    return true;
  } catch {
    return false;
  }
}

export async function captureTab(sound) {
  const stream = await devices.getDisplayMedia({
    video: { displaySurface: 'browser', frameRate: { ideal: 30 }, cursor: 'never' },
    audio: sound ? { suppressLocalAudioPlayback: false } : false,
    preferCurrentTab: true,
    selfBrowserSurface: 'include',
    surfaceSwitching: 'exclude',
    systemAudio: 'exclude',
    monitorTypeSurfaces: 'exclude'
  });
  const release = () => stream.getTracks().forEach((track) => track.stop());
  try {
    const video = stream.getVideoTracks()[0];
    const valid = () => video?.readyState === 'live' && video.getCaptureHandle?.()?.handle === handle;
    if (!sound) {
      for (const track of stream.getAudioTracks()) {
        stream.removeTrack(track);
        track.stop();
      }
    }
    if (!valid()) throw Error('未选中当前标签页，已停止共享。请重新选择《冬夜来信》。');
    if (sound && !stream.getAudioTracks().some((track) => track.readyState === 'live')) {
      throw Error('未收到标签页音频。请勾选共享音频，或关闭背景音乐再录制。');
    }
    const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((type) =>
      MediaRecorder.isTypeSupported(type)
    );
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
    const chunks = [];
    const complete = new Promise((resolve) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () =>
        resolve(chunks.length ? new Blob(chunks, { type: chunks[0].type || recorder.mimeType }) : null);
    });
    let started = false;
    return {
      watch(finish) {
        for (const track of stream.getTracks()) track.onended = () => finish('共享已结束');
        video.addEventListener('capturehandlechange', () => {
          if (!valid()) finish('共享来源已改变');
        });
        recorder.onerror = () => finish('浏览器录制中断');
        recorder.addEventListener('stop', () => finish('录制已停止'));
      },
      start() {
        if (!valid()) throw Error('共享已结束');
        recorder.start(1000);
        started = true;
      },
      stop() {
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } finally {
          release();
        }
        return started ? complete : null;
      }
    };
  } catch (error) {
    release();
    throw error;
  }
}
