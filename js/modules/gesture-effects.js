import { reduced } from './elements.js';

export function createGestureEffects(star, box, bar, preview) {
  // 仅开启后创建特效池，停摄时一并释放。星尘和反馈只动画透明度与位置。
  const make = (cls, tag = 'span', parent = star) => {
    const el = document.createElement(tag);
    el.className = cls;
    parent.append(el);
    return el;
  };
  const effects = Array.from({ length: 3 }, () => {
    const e = make('camera-echo-fx');
    make('', 'i', e);
    make('', 'i', e);
    return e;
  });
  let fxIndex = 0;
  function play(el, frames, duration, delay = 0) {
    el.motion?.cancel();
    el.motion = el.animate(frames, { duration, delay, easing: 'ease-out' });
  }
  function pulse(kind, X, Y) {
    if (reduced.matches) return;
    star.hidden = false;
    const e = effects[fxIndex++ % effects.length];
    e.className = 'camera-echo-fx camera-' + kind;
    e.style.transform = 'translate3d(' + X + 'px,' + Y + 'px,0)';
    for (let j = 0; j < 2; j++) {
      const el = e.children[j],
        sign = j ? 1 : -1;
      el.motion?.cancel();
      if (kind === 'cross') {
        const turn = 'rotate(' + sign * 33 + 'deg) ';
        play(
          el,
          [
            { transform: turn + 'translateX(-48px) scaleX(.1)', opacity: 0 },
            { opacity: 1, offset: 0.38 },
            { transform: turn + 'translateX(46px) scaleX(.5)', opacity: 0 }
          ],
          520,
          j * 65
        );
      } else if (kind === 'flash' || kind === 'amber') {
        if (j && kind === 'flash') continue;
        const a = j ? 45 : 0;
        play(
          el,
          [
            { transform: 'rotate(' + (a - 18) + 'deg) scale(.14)', opacity: 0 },
            { transform: 'rotate(' + a + 'deg) scale(' + (j ? 0.82 : 1.3) + ')', opacity: 1, offset: 0.34 },
            { transform: 'rotate(' + (a + 8) + 'deg) scale(.5)', opacity: 0 }
          ],
          kind === 'amber' ? 730 : 430,
          j * 65
        );
      }
    }
  }
  function cleanupFx() {
    preview(false);
    bar.hidden = true;
    for (const el of effects) {
      for (const a of el.getAnimations({ subtree: true })) a.cancel();
      el.remove();
    }
    if (star.parentNode !== box.parentNode) box.after(star);
  }

  return { pulse, cleanupFx };
}
