import { progress } from './easing.js';
const curtain = document.querySelector('#cinema-curtain');
const count = document.querySelector('#cinema-count');
const greeting = document.querySelector('#cinema-greeting');

export function countdown(n) {
  curtain.hidden = false;
  curtain.style.opacity = '1';
  count.textContent = n;
  greeting.textContent = '';
}
export function titleCard(t) {
  count.textContent = '';
  greeting.textContent = t < 5 ? document.querySelector('#story-welcome').textContent : '';
  curtain.style.opacity = String(1 - progress(t, 2, 5) + progress(t, 88, 90));
}
export function clearTitle() {
  curtain.hidden = true;
}
