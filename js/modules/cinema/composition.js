import { renderState } from '../../state.js';
import { reduced, root } from '../elements.js';
import { resize } from '../viewport.js';

export function describeViewport() {
  const label = innerWidth > innerHeight ? '横屏' : innerWidth === innerHeight ? '方形' : '竖屏';
  const note = !renderState.ok ? ' · 静态雪晶' : reduced.matches ? ' · 减少动态' : '';
  return label + ' · 当前视口 ' + innerWidth + ' × ' + innerHeight + note;
}

export function compose(options) {
  root.classList.add('cinema-playing');
  root.classList.toggle('cinema-anonymous', !options.sign);
  root.style.setProperty('--cinema-speed', String(90 / options.seconds));
  root.style.setProperty('--cinema-dissolve', options.seconds / 50 + 's');
  resize();
  return () => {
    root.classList.remove('cinema-playing', 'cinema-anonymous');
    root.style.removeProperty('--cinema-dissolve');
    root.style.removeProperty('--cinema-speed');
    resize();
  };
}
