import test from 'node:test';
import assert from 'node:assert/strict';
import { isActivePointer, resetPointerSession } from '../src/pointer-session.js';

test('only the active pointer can finish the current touch session', () => {
  const session = { activePointer: 7, touchStart: { id: 7 }, lastTapT: 100 };
  assert.equal(isActivePointer(session, 7), true);
  assert.equal(isActivePointer(session, 8), false);
  assert.equal(isActivePointer(session, undefined), false);
});

test('background cleanup releases held input and clears stale pointer state', () => {
  const calls = [];
  const session = { activePointer: 7, touchStart: { id: 7 }, lastTapT: 100 };
  resetPointerSession(session, {
    setJumpHeld(value) { calls.push(['jump', value]); },
    releaseFollow() { calls.push('release-follow'); },
  });
  assert.deepEqual(session, { activePointer: null, touchStart: null, lastTapT: 0 });
  assert.deepEqual(calls, [['jump', false], 'release-follow']);
});
