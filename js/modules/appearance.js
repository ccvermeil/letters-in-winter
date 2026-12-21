import { CONFIG, params, openingMs } from '../config.js';

export function initAppearance() {
  document.documentElement.classList.toggle(
    'particle-preview',
    params.has('preview') ? params.get('preview') === '1' : CONFIG.preview
  );
  if (openingMs > 0) {
    document.documentElement.style.setProperty('--opening', openingMs + 'ms');
    document.documentElement.classList.add('story-opening');
  }
  document.documentElement.dataset.theme = CONFIG.theme === 'dark' ? 'dark' : 'light';
}
