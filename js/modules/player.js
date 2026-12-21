import { root, canvas, reduced } from './elements.js';
import { createBells } from './sound-effects.js';
import { setupMusic } from './music.js';
import { clamp, max, smooth } from '../utils.js';
import { storyState } from '../state.js';

const music = setupMusic({
  root,
  canvas,
  clamp,
  max,
  smooth,
  reduced,
  scene: () => ({ act: storyState.act, egg: storyState.egg, tree: storyState.tree }),
  stopBells: () => bells.stop()
});
const bells = createBells(music);

export { music, bells };
