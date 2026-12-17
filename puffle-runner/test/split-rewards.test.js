import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBonusSide } from '../src/split-rewards.js';

test('split bonus reward can appear on either branch', () => {
  assert.equal(splitBonusSide(0.1), -1);
  assert.equal(splitBonusSide(0.49), -1);
  assert.equal(splitBonusSide(0.5), 1);
  assert.equal(splitBonusSide(0.99), 1);
});

test('split bonus reward rejects values outside the random range', () => {
  for (const value of [-0.01, 1, NaN, Infinity, -Infinity]) {
    assert.throws(() => splitBonusSide(value), RangeError);
  }
});
