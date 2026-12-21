import { cinema } from '../../state.js';
import { progress } from './easing.js';

export function mixSound(t) {
  cinema.gain = 1 - progress(t, 85, 90);
}
