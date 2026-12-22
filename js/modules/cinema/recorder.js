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
    // 用实际媒体轨道尝试启动，部分系统会在 start 时才报告编码器不可用。
    const formats = sound
      ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus',
         'video/mp4;codecs=vp9,opus', 'video/mp4', 'video/webm;codecs=vp8,opus','video/webm']
      : ['video/mp4;codecs=avc1','video/mp4;codecs=vp9','video/mp4','video/webm;codecs=vp8','video/webm'];
    let recorder, finishCapture, resolveVideo;
    const chunks = [];
    const complete = new Promise(resolve => { resolveVideo = resolve; });
    return {
      watch(finish) {
        for (const track of stream.getTracks()) track.onended = () => finish('共享已结束');
        video.addEventListener('capturehandlechange', () => {
          if (!valid()) finish('共享来源已改变');
        });
        finishCapture = finish;
      },
      start() {
        if (!valid()) throw Error('共享已结束');
        for (const mimeType of formats) {
          if (!MediaRecorder.isTypeSupported(mimeType)) continue;
          try {
            const candidate = new MediaRecorder(stream, { mimeType });
            candidate.start(1000);
            recorder = candidate;
            break;
          } catch (error) {
            if (error.name === 'SecurityError' || !valid()) throw error;
          }
        }
        if (!recorder) throw Error('当前浏览器无法启动视频编码');
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onerror = () => finishCapture('浏览器录制中断');
        recorder.onstop = () => {
          const type = chunks[0]?.type || recorder.mimeType;
          resolveVideo(chunks.length ? new Blob(chunks, { type }) : null);
          finishCapture('录制已停止');
        };
      },
      stop() {
        try {
          if (recorder && recorder.state !== 'inactive') recorder.stop();
        } finally {
          release();
        }
        return recorder ? complete : null;
      }
    };
  } catch (error) {
    release();
    throw error;
  }
}
