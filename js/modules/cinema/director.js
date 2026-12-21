import { cinema, motion, storyState } from '../../state.js';
import { music } from '../player.js';
import { choose } from '../physics.js';
import { go } from '../story.js';
import { exitEgg } from '../eggs.js';
import { resetGesture } from '../interaction.js';
import { request } from '../frames.js';
import { moveCamera } from './camera-rig.js';
import { compose } from './composition.js';
import { timeline } from './timeline.js';
import { perform, readLetter } from './choreography.js';
import { countdown, titleCard, clearTitle } from './transitions.js';
import { mixSound } from './audio-sync.js';

export function direct(options, capture, finish) {
  const act = storyState.act;
  const { target, yaw, pitch, camera, cameraGoal, lastSnow, lastSilk } = motion;
  const sound = music.beginScreening(options.sound);
  const restoreLayout = compose(options);
  let timer, cancel;
  cinema.phase = 'countdown';
  cinema.speed = 90 / options.seconds;
  resetGesture();
  go(0);
  choose(0);
  countdown(3);
  const zero = performance.now() + 3000;
  function start() {
    const remaining = zero - performance.now();
    if (remaining > 0) {
      countdown(Math.ceil(remaining / 1000));
      timer = setTimeout(start, Math.min(remaining, 150));
      return;
    }
    try {
      cinema.phase = 'playing';
      titleCard(0);
      capture?.start();
      sound.play();
      cancel = timeline(
        options.seconds,
        (cue) => perform(cue, options.eggs),
        (t) => {
          titleCard(t);
          readLetter(t);
          moveCamera(t, options.style);
          mixSound(t);
          if (options.sound && t > 12 && !music.audible()) finish('音乐未能播放，请检查音量或改用静音录制');
        },
        () => finish(capture ? '录制完成' : '预览结束'),
        finish
      );
    } catch {
      finish('浏览器未能开始录制，请重新选择标签页');
    }
  }
  timer = setTimeout(start, 1000);
  return () => {
    clearTimeout(timer);
    cancel?.();
    clearTitle();
    exitEgg();
    go(act);
    choose(target);
    Object.assign(motion, { yaw, pitch, camera, cameraGoal, lastSnow, lastSilk });
    cinema.gain = cinema.speed = 1;
    sound.restore();
    restoreLayout();
    request();
  };
}
