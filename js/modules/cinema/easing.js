import { clamp, smooth } from '../../utils.js';

export function progress(time, from, to) {
  return smooth(clamp((time - from) / (to - from), 0, 1));
}
