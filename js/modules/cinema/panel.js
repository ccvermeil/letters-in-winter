import { dismissOutside } from '../dialogs.js';
import { cinema, quality } from '../../state.js';
import { reduced, instructions } from '../elements.js';
import { showHelp } from '../help.js';
import { music } from '../player.js';
import { direct } from './director.js';
import { describeViewport } from './composition.js';
import { captureTab, prepareCapture } from './recorder.js';
import { saveVideo } from './exporter.js';

export function bindCinema() {
  const el = (name) => document.querySelector('#cinema-' + name);
  const panel = el('panel'),
    status = el('status');
  dismissOutside(panel);
  let current;
  const supported = prepareCapture();
  const supportText = supported
    ? ''
    : '此环境可预览。录制请用桌面 Chrome 或 Edge，在独立标签页通过 HTTPS 或 localhost 打开。';
  el('record').disabled = !supported;
  if (reduced.matches) panel.querySelector('[value="still"]').checked = true;
  function show(message = '') {
    cinema.phase = 'panel';
    status.textContent = [message, supportText].filter(Boolean).join(' ');
    el('size').textContent = describeViewport();
    if (!panel.open) panel.showModal();
  }
  el('open').onclick = () => {
    if (quality.airMode || current) return;
    if (!instructions.hidden) showHelp(false);
    el('music').checked = music.soundEnabled();
    show();
  };
  panel.onkeydown = (e) => e.stopPropagation();
  panel.onclose = () => {
    if (!panel.open && cinema.phase === 'panel') {
      cinema.phase = 'idle';
      el('open').focus({preventScroll:true});
    }
  };
  el('close').onclick = () => panel.close();
  window.addEventListener('resize', () => {
    if (panel.open) el('size').textContent = describeViewport();
  });

  async function run(record) {
    if (current) return;
    const options = {
      seconds: Number(panel.querySelector('input[name="cinema-duration"]:checked').value),
      style: panel.querySelector('input[name="cinema-style"]:checked').value,
      sound: el('music').checked,
      eggs: el('eggs').checked,
      sign: el('sign').checked
    };
    const session = {};
    current = session;
    const finish = async (message) => {
      if (current !== session || session.stopping) return;
      session.stopping = true;
      cinema.phase = 'saving';
      try {
        let result;
        try {
          result = session.capture?.stop();
        } finally {
          session.restore?.();
        }
        const blob = await result;
        if (blob) saveVideo(blob);
        if (result && !blob) message = '未生成视频，请重新录制';
      } catch {
        message = '视频未能保存，请重试';
      } finally {
        current = null;
        show(message);
      }
    };
    session.finish = finish;
    cinema.phase = 'selecting';
    try {
      if (record) session.capture = await captureTab(options.sound);
      if (current !== session || session.stopping) {
        session.capture?.stop();
        return;
      }
      if (document.hidden) return finish('请回到当前标签页重新开始');
      session.capture?.watch(finish);
      panel.close();
      session.restore = direct(options, session.capture, finish);
    } catch (error) {
      finish(
        ['NotAllowedError', 'AbortError'].includes(error.name) ? '共享已取消或未获授权，未录制。' : error.message
      );
    }
  }
  el('preview').onclick = () => run(false);
  el('record').onclick = () => run(true);
  function intercept(e) {
    if (!current || !e.isTrusted) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.type === 'click') current.finish('已提前结束');
  }
  for (const type of ['keydown', 'click', 'pointerdown', 'pointermove', 'pointerup', 'wheel']) {
    window.addEventListener(type, intercept, { capture: true, passive: false });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && current?.restore) current.finish('已切换标签页，演播停止');
  });
  window.addEventListener('pagehide', () => current?.finish('已结束'));
}
