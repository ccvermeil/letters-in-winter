import {
  root,
  canvas,
  reduced,
  photoHit,
  ground,
  dedication,
  resumeShow,
  connect,
  gallery,
  letter,
  lightTree,
  snowLabel,
  cue,
  wishStar
} from './elements.js';
import { resize } from './viewport.js';
import { resetTap, resetGesture } from './interaction.js';
import { resetFrost } from './frost.js';
import { bells } from './player.js';
import { clearWish } from './wishes.js';
import { storyState, motion } from '../state.js';

function enterEgg(kind) {
  resetTap();
  storyState.egg = kind;
  storyState.lastStory = performance.now();
  root.dataset.egg = kind;
  if (!reduced.matches && kind !== 'tree') bells.texture(kind);
}
function exitEgg() {
  if (!storyState.egg) return;
  delete root.dataset.egg;
  if (storyState.egg === 'frost') {
    photoHit.setAttribute('aria-pressed', 'false');
    resumeShow.hidden = true;
    storyState.idle = storyState.storyTime;
    resetFrost();
    resize();
  }
  if (storyState.egg === 'letter') {
    if (storyState.flip) storyState.flip.cancel();
    if (storyState.coverFlip) storyState.coverFlip.cancel();
    storyState.flip = storyState.coverFlip = null;
    letter.classList.remove('note-closing');
    letter.close();
    gallery.style.visibility = '';
    gallery.setAttribute('aria-expanded', 'false');
  }
  if (storyState.tree) {
    resetGesture();
    motion.yaw = storyState.tree.yaw;
    motion.pitch = storyState.tree.pitch;
    storyState.tree = null;
    bells.stop();
    wishStar.hidden = true;
    clearWish();
    ground.style.opacity = '0';
    root.classList.remove('tree-fir', 'tree-finale', 'tree-noel-glow', 'tree-dusk');
    dedication.disabled = true;
    lightTree.disabled = false;
    root.dataset.theme = storyState.nightChoice;
    canvas.setAttribute('aria-label', snowLabel);
    lightTree.title = cue;
    lightTree.setAttribute('aria-pressed', 'false');
    resize();
  }
  root.classList.remove('lights-joined');
  connect.setAttribute('aria-pressed', 'false');
  connect.title = '接通心跳';
  connect.setAttribute('aria-label', connect.title);
  storyState.lastStory = performance.now();
  storyState.elapsedAct = 0;
  storyState.egg = '';
}

export { enterEgg, exitEgg };
