import { root, reduced, dedication, wishStar, answerStar } from './elements.js';
import { bells } from './player.js';
import { storyState } from '../state.js';

let answerTimer;
function clearWish() {
  clearTimeout(answerTimer);
  answerStar.textContent = '';
  root.classList.remove('tree-wishing');
}

export { clearWish };

export function bindWishes() {
  wishStar.onclick = () => {
    if (!storyState.tree?.final || answerStar.textContent) return;
    answerStar.style.setProperty('--replyTop', dedication.querySelector('em').getBoundingClientRect().top + 'px');
    storyState.tree.wish = storyState.tree.last;
    root.classList.add('tree-wishing');
    if (!reduced.matches) {
      bells.prepare();
      bells.note(7);
    }
    answerStar.textContent = '你的愿望，冬天已经收到了。';
    answerTimer = setTimeout(clearWish, 3600);
  };
}
