/**
 * Bridge legacy touch/mouse input into the Pointer Events API.
 *
 * Modern Android WebViews use native Pointer Events. Older WebViews do not,
 * so the game would otherwise receive no input for controls wired to
 * pointerdown/pointermove/pointerup. This bridge is installed only when the
 * browser has no native PointerEvent implementation.
 */
export function installPointerEventFallback(target = window) {
  if (!target?.document?.addEventListener || target.PointerEvent) return false;
  if (target.__pufflePointerEventFallback) return false;

  target.__pufflePointerEventFallback = true;
  const document = target.document;
  const active = new Map();
  let mouseTarget = null;

  const emit = (element, type, original, point, pointerId, pointerType) => {
    if (!element?.dispatchEvent) return false;
    const event = new target.Event(type, { bubbles: true, cancelable: true });
    for (const [key, value] of Object.entries({
      pointerId,
      pointerType,
      isPrimary: true,
      clientX: point?.clientX ?? 0,
      clientY: point?.clientY ?? 0,
      button: 0,
      buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
    })) {
      Object.defineProperty(event, key, { configurable: true, value });
    }
    element.dispatchEvent(event);
    if (event.defaultPrevented) original.preventDefault?.();
    return event.defaultPrevented;
  };

  const touchOptions = { capture: true, passive: false };
  document.addEventListener('touchstart', (event) => {
    for (const touch of Array.from(event.changedTouches || [])) {
      const id = touch.identifier + 2;
      const element = event.target;
      active.set(id, element);
      emit(element, 'pointerdown', event, touch, id, 'touch');
    }
  }, touchOptions);

  document.addEventListener('touchmove', (event) => {
    for (const touch of Array.from(event.changedTouches || [])) {
      const id = touch.identifier + 2;
      const element = active.get(id);
      if (!element) continue;
      const prevented = emit(element, 'pointermove', event, touch, id, 'touch');
      // Only cancel the browser gesture when the game explicitly consumes it.
      // Unconditionally canceling touchmove here breaks scrolling in menus,
      // character/skin lists, and the title screen on legacy WebViews.
      if (prevented) event.preventDefault?.();
    }
  }, touchOptions);

  document.addEventListener('touchend', (event) => {
    for (const touch of Array.from(event.changedTouches || [])) {
      const id = touch.identifier + 2;
      const element = active.get(id);
      if (!element) continue;
      emit(element, 'pointerup', event, touch, id, 'touch');
      active.delete(id);
    }
  }, touchOptions);

  document.addEventListener('touchcancel', (event) => {
    for (const touch of Array.from(event.changedTouches || [])) {
      const id = touch.identifier + 2;
      const element = active.get(id);
      if (!element) continue;
      emit(element, 'pointercancel', event, touch, id, 'touch');
      active.delete(id);
    }
  }, touchOptions);

  document.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || mouseTarget) return;
    mouseTarget = event.target;
    emit(mouseTarget, 'pointerdown', event, event, 1, 'mouse');
  }, true);

  document.addEventListener('mousemove', (event) => {
    if (mouseTarget) emit(mouseTarget, 'pointermove', event, event, 1, 'mouse');
  }, true);

  document.addEventListener('mouseup', (event) => {
    if (!mouseTarget) return;
    emit(mouseTarget, 'pointerup', event, event, 1, 'mouse');
    mouseTarget = null;
  }, true);

  target.addEventListener?.('blur', () => {
    for (const [id, element] of active) {
      emit(element, 'pointercancel', { preventDefault() {} }, { clientX: 0, clientY: 0 }, id, 'touch');
    }
    active.clear();
    if (mouseTarget) {
      emit(mouseTarget, 'pointercancel', { preventDefault() {} }, { clientX: 0, clientY: 0 }, 1, 'mouse');
      mouseTarget = null;
    }
  });

  return true;
}
