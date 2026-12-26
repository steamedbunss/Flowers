// The Garden's canvas and view: it follows the cursor, or is dragged round (View); a tap on a part, where there is no room for names.
let DPR;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = W * DPR; cv.height = H * DPR;
  gl.viewport(0, 0, cv.width, cv.height);
}
addEventListener('resize', resize); resize();

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
let controlMode = 'follow', viewYaw = 0, viewPitch = 0, dragPointer = null, dragX = 0, dragY = 0;
addEventListener('pointermove', e => {
  const pointerX = e.clientX / W * 2 - 1, pointerY = 1 - e.clientY / H * 2;
  if (controlMode === 'follow') {
    // Over a part label or its card the flower holds still, so the label doesn't slide away; and while the Sim's dock is resized (dock_size.js).
    if (e.target.closest && e.target.closest('.part-label, #partCard, .dock-edge')) return;
    mouse.tx = pointerX; mouse.ty = -pointerY;
  } else if (dragPointer === e.pointerId) {
    viewYaw += (e.clientX - dragX) * 0.004;
    viewPitch = clamp(viewPitch + (e.clientY - dragY) * 0.004, -1.45, 1.45);
    dragX = e.clientX; dragY = e.clientY;
  }
});
// Narrow windows (the page's phone layout, max-width 760px: garden.css): no room for floating labels, so the
// labels hide and the parts are tapped instead; the card becomes a bubble with arrows through them (tapParts).
const narrowView = matchMedia('(max-width:760px)');
function setControlMode(mode) {   // the View group: Follow cursor or Drag 360
  controlMode = mode === 'drag' ? 'drag' : 'follow';
  showViewValue();
  cv.style.cursor = controlMode === 'drag' ? 'grab' : '';
  cv.style.touchAction = controlMode === 'follow' ? '' : 'none';
  if (controlMode === 'follow') { mouse.tx = 0; mouse.ty = 0; }
}
let tapStart = null;   // narrow windows: a press on the plant that may be a tap (labels.js tapParts)
cv.addEventListener('pointerdown', e => {
  if (narrowView.matches) tapStart = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
  else closeCard(false);  // a click on the flowers closes a label's card
  if (controlMode !== 'drag') return;
  dragPointer = e.pointerId; dragX = e.clientX; dragY = e.clientY;
  cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
});
function endViewDrag(e) {
  if (dragPointer !== e.pointerId) return;
  dragPointer = null;
  if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId);
  if (controlMode === 'drag') cv.style.cursor = 'grab';
}
cv.addEventListener('pointerup', e => {
  const tap = tapStart;
  tapStart = null;
  if (tap && tap.id === e.pointerId && narrowView.matches && labelsOn && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < TAP_SLOP
      && performance.now() - tap.at < TAP_TIME) tapParts(e.clientX, e.clientY);
});
cv.addEventListener('pointerup', endViewDrag);
cv.addEventListener('pointercancel', endViewDrag);
setControlMode(savedState && savedState.mode);
