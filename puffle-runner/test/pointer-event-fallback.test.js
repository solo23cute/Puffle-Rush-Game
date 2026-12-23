import test from 'node:test';
import assert from 'node:assert/strict';
import { installPointerEventFallback } from '../src/pointer-event-fallback.js';

class FakeEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.bubbles = Boolean(options.bubbles);
    this.cancelable = Boolean(options.cancelable);
    this.defaultPrevented = false;
  }
  preventDefault() {
    if (this.cancelable) this.defaultPrevented = true;
  }
}

class FakeTarget {
  constructor() {
    this.listeners = new Map();
  }
  addEventListener(type, listener) {
    const list = this.listeners.get(type) || [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  dispatchEvent(event) {
    event.target ??= this;
    for (const listener of this.listeners.get(event.type) || []) listener(event);
    return !event.defaultPrevented;
  }
}

const originalEvent = (type, target, values = {}) => ({
  type,
  target,
  defaultPrevented: false,
  preventDefault() { this.defaultPrevented = true; },
  ...values,
});

test('legacy touch input is bridged into a complete pointer gesture', () => {
  const document = new FakeTarget();
  const window = new FakeTarget();
  window.document = document;
  window.Event = FakeEvent;
  window.PointerEvent = undefined;

  const button = new FakeTarget();
  const received = [];
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    button.addEventListener(type, (event) => {
      received.push({ type, id: event.pointerId, pointerType: event.pointerType, x: event.clientX });
      if (type === 'pointerdown') event.preventDefault();
    });
  }

  assert.equal(installPointerEventFallback(window), true);
  const touch = { identifier: 4, clientX: 31, clientY: 52 };
  const start = originalEvent('touchstart', button, { changedTouches: [touch] });
  document.dispatchEvent(start);
  assert.equal(start.defaultPrevented, true);

  const move = originalEvent('touchmove', button, { changedTouches: [{ ...touch, clientX: 46 }] });
  document.dispatchEvent(move);
  assert.equal(move.defaultPrevented, false, 'unhandled movement remains scrollable');

  document.dispatchEvent(originalEvent('touchend', button, { changedTouches: [touch] }));
  assert.deepEqual(received, [
    { type: 'pointerdown', id: 6, pointerType: 'touch', x: 31 },
    { type: 'pointermove', id: 6, pointerType: 'touch', x: 46 },
    { type: 'pointerup', id: 6, pointerType: 'touch', x: 31 },
  ]);
});

test('canceled legacy touches release the active pointer session', () => {
  const document = new FakeTarget();
  const window = new FakeTarget();
  window.document = document;
  window.Event = FakeEvent;
  const button = new FakeTarget();
  const received = [];
  button.addEventListener('pointercancel', (event) => received.push(event.pointerId));

  installPointerEventFallback(window);
  const touch = { identifier: 2, clientX: 8, clientY: 9 };
  document.dispatchEvent(originalEvent('touchstart', button, { changedTouches: [touch] }));
  document.dispatchEvent(originalEvent('touchcancel', button, { changedTouches: [touch] }));
  assert.deepEqual(received, [4]);
});

test('native Pointer Events are left untouched', () => {
  const window = new FakeTarget();
  window.document = new FakeTarget();
  window.PointerEvent = FakeEvent;
  assert.equal(installPointerEventFallback(window), false);
  assert.equal(window.__pufflePointerEventFallback, undefined);
});

test('legacy mouse input is bridged without replacing native click behavior', () => {
  const document = new FakeTarget();
  const window = new FakeTarget();
  window.document = document;
  window.Event = FakeEvent;
  const button = new FakeTarget();
  const received = [];
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
    button.addEventListener(type, (event) => received.push([type, event.pointerType, event.pointerId]));
  }

  installPointerEventFallback(window);
  document.dispatchEvent(originalEvent('mousedown', button, { button: 0, clientX: 10, clientY: 20 }));
  document.dispatchEvent(originalEvent('mousemove', document, { clientX: 14, clientY: 25 }));
  document.dispatchEvent(originalEvent('mouseup', document, { button: 0, clientX: 14, clientY: 25 }));
  assert.deepEqual(received, [
    ['pointerdown', 'mouse', 1],
    ['pointermove', 'mouse', 1],
    ['pointerup', 'mouse', 1],
  ]);
});


test('legacy touch scrolling is preserved unless the game consumes pointermove', () => {
  const document = new FakeTarget();
  const window = new FakeTarget();
  window.document = document;
  window.Event = FakeEvent;
  const scrollPanel = new FakeTarget();
  installPointerEventFallback(window);
  const touch = { identifier: 1, clientX: 10, clientY: 10 };
  document.dispatchEvent(originalEvent('touchstart', scrollPanel, { changedTouches: [touch] }));
  const move = originalEvent('touchmove', scrollPanel, { changedTouches: [{ ...touch, clientY: 30 }] });
  document.dispatchEvent(move);
  assert.equal(move.defaultPrevented, false);

  scrollPanel.addEventListener('pointermove', (event) => event.preventDefault());
  const consumed = originalEvent('touchmove', scrollPanel, { changedTouches: [{ ...touch, clientY: 45 }] });
  document.dispatchEvent(consumed);
  assert.equal(consumed.defaultPrevented, true);
});
