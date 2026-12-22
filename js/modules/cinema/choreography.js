import { performHeartbeat } from '../hearts.js';
import { go } from '../story.js';
import { exitEgg } from '../eggs.js';
import { winterEgg } from '../first-snow.js';
import { choose } from '../physics.js';
import { gallery, lightTree, wishStar, letter } from '../elements.js';
import { renderState, storyState } from '../../state.js';
import { progress } from './easing.js';

export function perform(cue, eggs) {
  switch (cue) {
    case 'snow':
      go(0);
      choose(0);
      break;
    case 'crystal':
      choose(1);
      break;
    case 'lights':
      go(1);
      break;
    case 'ribbon':
      choose(4);
      break;
    case 'note':
      go(2);
      choose(2);
      break;
    case 'winter':
      go(3);
      choose(0);
      break;
    case 'photo':
      if (eggs) winterEgg();
      break;
    case 'heartbeat':
      if (eggs) performHeartbeat();
      break;
    case 'read':
      if (eggs) gallery.click();
      break;
    case 'close':
      exitEgg();
      break;
    case 'tree':
      if (eggs && renderState.ok) {
        lightTree.disabled = false;
        lightTree.click();
      }
      break;
    case 'wish':
      if (storyState.tree?.final) wishStar.click();
      break;
  }
}

export function readLetter(t) {
  if (letter.open) letter.scrollTop = (letter.scrollHeight - letter.clientHeight) * progress(t, 54, 64);
}
