// 只在按下和释放都落于遮罩时收起，避免从表单拖向外侧误关。
export function dismissOutside(dialog) {
  let start = null;
  function outside(e) {
    if (e.target !== dialog) return false;
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom;
  }
  dialog.addEventListener('pointerdown', e => {
    start = e.button === 0 && outside(e) ? e.pointerId : null;
  });
  dialog.addEventListener('pointercancel', () => { start = null; });
  dialog.addEventListener('click', e => {
    if (start !== null && (e.pointerId == null || e.pointerId === start) && outside(e)) dialog.close();
    start = null;
  });
  dialog.addEventListener('close', () => { start = null; });
}
