import { cues } from './storyboard.js';

// 依次执行跨过的分镜。即使浏览器暂停绘制，也不会无限录制。
export function timeline(seconds, cue, draw, done, failed) {
  let index = 0;
  const start = performance.now();
  let frame,
    cancelled = false;
  const limit = setTimeout(() => failed('画面停止更新，已结束演播'), seconds * 1000 + 2500);
  function advance(now) {
    if (cancelled) return;
    try {
      const t = Math.max(0, Math.min(90, ((now - start) * 90) / (seconds * 1000)));
      while (index < cues.length && cues[index][0] <= t) cue(cues[index++][1]);
      draw(t);
      if (cancelled) return;
      if (t >= 90) done();
      else frame = requestAnimationFrame(advance);
    } catch (err) {
      console.error(err);
      failed('演播中断，已停止共享');
    }
  }
  frame = requestAnimationFrame(advance);
  return () => {
    cancelled = true;
    clearTimeout(limit);
    cancelAnimationFrame(frame);
  };
}
