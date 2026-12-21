import { motion } from '../../state.js';
import { reduced } from '../elements.js';
import { shots } from './storyboard.js';
import { progress } from './easing.js';

export function moveCamera(t, style) {
  const strength = reduced.matches || style === 'still' ? 0 : style === 'soft' ? 0.42 : 1;
  const i = shots.findIndex((row) => row[0] >= t);
  const end = shots[i < 0 ? shots.length - 1 : i];
  const start = shots[Math.max(0, i - 1)];
  const blend = i <= 0 ? 1 : progress(t, start[0], end[0]);
  const sample = (k) => start[k] + (end[k] - start[k]) * blend;
  motion.yaw = sample(1) * strength;
  motion.pitch = sample(2) * strength;
  motion.camera = motion.cameraGoal = 5.5 + (sample(3) - 5.5) * strength;
}
