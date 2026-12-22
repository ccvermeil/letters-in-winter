import { reduced, gallery, letter, paper, signatureName, cover } from './elements.js';
import { enterEgg, exitEgg } from './eggs.js';
import { resetGesture } from './interaction.js';
import { CONFIG } from '../config.js';
import { storyState } from '../state.js';
import { abs } from '../utils.js';

document.querySelector('#note-dear').textContent =
  CONFIG.recipient === '你' ? '你好' : '亲爱的 ' + CONFIG.recipient;
signatureName.textContent = CONFIG.sender;
signatureName.classList.toggle('note-long-name', CONFIG.sender.length > 9 || /[^a-zA-Z .'-]/.test(CONFIG.sender));
// 记录展板和居中纸张的真实矩形。正反两程复用同一变换，收回时重新测量屏幕。
function flyPaper(back) {
  const start = gallery.getBoundingClientRect();
  const current = paper.getBoundingClientRect();
  const coverOpacity = parseFloat(getComputedStyle(cover).opacity);
  if (storyState.coverFlip) storyState.coverFlip.cancel();
  const duration = reduced.matches ? 1 : back ? 520 : 760;
  storyState.coverFlip = cover.animate(
    back
      ? [{ opacity: coverOpacity }, { opacity: coverOpacity, offset: 0.45 }, { opacity: 1 }]
      : [{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0, offset: 0.58 }, { opacity: 0 }],
    { duration, fill: 'both' }
  );
  if (storyState.flip) storyState.flip.cancel();
  const end = paper.getBoundingClientRect();
  const inverse = (r) =>
    'translate(' +
    (r.left + r.width / 2 - end.left - end.width / 2) +
    'px,' +
    (r.top + r.height / 2 - end.top - end.height / 2) +
    'px) scale(' +
    r.width / end.width +
    ',' +
    r.height / end.height +
    ')';
  const small = { transform: inverse(start) + " perspective(1050px) rotateX(3deg)" },
    large = { transform: back ? inverse(current) : 'none' };
  storyState.flip = paper.animate(back ? [large, small] : [small, large], {
    duration,
    easing: 'cubic-bezier(.22,.78,.2,1)',
    fill: 'both'
  });
  storyState.flip.onfinish = () => {
    if (back) exitEgg();
    else {
      storyState.flip.cancel();
      storyState.coverFlip.cancel();
      storyState.coverFlip = storyState.flip = null;
    }
  };
}

function fold() {
  if (letter.classList.contains('note-closing')) return;
  letter.classList.add('note-closing');
  flyPaper(true);
}
let scrollOrigin = null,
  scrolled = false;

export { fold };

export function bindWinterNote() {
  gallery.onclick = () => {
    if (storyState.act !== 2 || storyState.egg) return;
    resetGesture();
    enterEgg('letter');
    letter.showModal();
    letter.scrollTop = 0;
    gallery.style.visibility = 'hidden';
    gallery.setAttribute('aria-expanded', 'true');
    flyPaper(false);
  };
  letter.addEventListener('pointerdown', (e) => {
    scrollOrigin = e.clientY;
    scrolled = false;
  });
  letter.addEventListener('pointermove', (e) => {
    if (scrollOrigin != null && abs(e.clientY - scrollOrigin) > 8) scrolled = true;
  });
  letter.addEventListener('pointercancel', () => {
    scrolled = true;
    scrollOrigin = null;
  });
  letter.addEventListener('click', (e) => {
    if (!scrolled || !e.detail) fold();
    scrollOrigin = null;
  });
  letter.addEventListener('cancel', (e) => {
    e.preventDefault();
    fold();
  });
}
