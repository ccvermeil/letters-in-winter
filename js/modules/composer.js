import { root, dedication, paper, signatureName } from './elements.js';

import { setupLetter } from './share.js';
import { storyState } from '../state.js';

const post = setupLetter({
  root,
  dedication,
  signatureName,
  paper,
  onClose() {
    storyState.lastStory = performance.now();
    document.getElementById('share-compose').focus({preventScroll:true});
  }
});

export { post };
