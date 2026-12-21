import { root, reduced, connect, pair } from './elements.js';
import { enterEgg, exitEgg } from './eggs.js';
import { storyState } from '../state.js';

export function bindWarmLights() {
  for (const note of document.querySelectorAll('.player-album b')) {
    const tune = () => {
      note.style.setProperty('--drift', (Math.random() - 0.48) * 83 + 'px');
      note.style.setProperty('--rise', -(9 + Math.random() * 7) + 'vh');
      note.style.setProperty('--turn', (Math.random() - 0.5) * 80 + 'deg');
      note.style.fontSize = 13 + Math.random() * 11 + 'px';
    };
    tune();
    note.addEventListener('animationiteration', tune);
  }
  for (const path of connect.querySelectorAll('path')) {
    const spark = path.cloneNode(false);
    spark.classList.add('lights-spark');
    path.parentNode.append(spark);
    const trace = path.cloneNode(false);
    trace.classList.add('lights-trace');
    path.parentNode.append(trace);
  }
  connect.onclick = () => {
    if (storyState.act !== 1) return;
    if (storyState.egg) {
      exitEgg();
      return;
    }
    enterEgg('pulse');
    root.classList.add('lights-joined');
    connect.setAttribute('aria-pressed', 'true');
    connect.title = '断开心跳';
    connect.setAttribute('aria-label', connect.title);
  };
  for (const button of pair.querySelectorAll('.lights-heart-tap')) {
    button.onclick = () => {
      if (storyState.act !== 1 || storyState.egg) return;
      pair.dataset.side = button.dataset.heart;
      const heart = button.dataset.heart === 'left' ? pair.firstElementChild : pair.lastElementChild;
      if (!reduced.matches)
        heart.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1.19)' }, { transform: 'scale(1.05)' }], {
          duration: 420,
          easing: 'ease-out'
        });
    };
  }
}
