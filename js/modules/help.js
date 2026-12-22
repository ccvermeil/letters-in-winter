import { root, help, instructions } from './elements.js';
import { resize } from './viewport.js';
import { resetTap } from './interaction.js';
import { storyState } from '../state.js';

function showHelp(open) {
  if (storyState.tree || storyState.egg === 'letter') return;
  resetTap();
  document.querySelector('#interaction-guide').classList.add('help-seen');
  root.classList.toggle('help-guiding', open);
  const returnFocus = !open && instructions.contains(document.activeElement);
  instructions.hidden = !open;
  if (returnFocus) help.focus({preventScroll:true});
  help.setAttribute('aria-expanded', String(open));
  const label = open ? '收起提示' : '操作提示';
  help.title = label;
  help.setAttribute('aria-label', label);
  help.querySelector('span').textContent = label;
  resize();
}

export { showHelp };

export function bindHelp() {
  help.onclick = () => showHelp(instructions.hidden);
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.key === 'Escape' && !instructions.hidden) showHelp(false);
    if (e.key === '?') showHelp(instructions.hidden);
  });
}
