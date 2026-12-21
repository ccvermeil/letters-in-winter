import { root, theme } from './elements.js';
import { gl } from './gpu.js';
import { uniforms } from './buffers.js';
import { request } from './frames.js';
import { renderState, storyState } from '../state.js';

let dark = root.dataset.theme === 'dark';
function syncTheme() {
  dark = root.dataset.theme === 'dark';
  theme.setAttribute('aria-label', dark ? '切换到浅色晨光' : '切换到深色夜幕');
  if (renderState.ok) {
    // 夜色使用 screen，画布与 CSS 底色也同步滤色。日间保留预乘透明。
    gl.uniform1f(uniforms.Night, dark ? 1 : 0);
    gl.blendFuncSeparate(
      gl.ONE,
      dark ? gl.ONE_MINUS_SRC_COLOR : gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA
    );
    request();
  }
}

export { syncTheme };

export function bindTheme() {
  new MutationObserver(syncTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  theme.onclick = () => {
    const value = dark ? 'light' : 'dark';
    if (storyState.act === 3) storyState.nightChoice = value;
    else storyState.dayChoice = value;
    root.dataset.theme = value;
  };
}
