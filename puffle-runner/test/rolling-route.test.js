import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRollingRouteEvent } from '../src/rolling-route.js';

test('Rolling Rush waits until a route milestone is reached', () => {
  assert.equal(nextRollingRouteEvent(100, 240, 260), null);
  assert.equal(nextRollingRouteEvent(239.99, 240, 260), null);
});

test('Rolling Rush offers a split deck at its branch milestone', () => {
  assert.equal(nextRollingRouteEvent(240, 240, 260), 'branch');
  assert.equal(nextRollingRouteEvent(320, 420, 320), 'turn');
});

test('a branch takes priority when branch and turn milestones coincide', () => {
  assert.equal(nextRollingRouteEvent(240, 240, 240), 'branch');
});

test('Rolling Rush route milestones must be finite', () => {
  assert.throws(() => nextRollingRouteEvent(NaN, 240, 260), RangeError);
  assert.throws(() => nextRollingRouteEvent(100, Infinity, 260), RangeError);
});
