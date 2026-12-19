import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeTransitionProgress } from '../src/biome-transition.js';

test('biome transition progress eases smoothly from start to finish', () => {
  assert.equal(biomeTransitionProgress(0), 0);
  assert.equal(biomeTransitionProgress(1.2), 0.5);
  assert.equal(biomeTransitionProgress(2.4), 1);
  assert.equal(biomeTransitionProgress(8), 1);
});

test('biome transition progress safely clamps invalid and negative inputs', () => {
  assert.equal(biomeTransitionProgress(-3), 0);
  assert.equal(biomeTransitionProgress(Number.NaN), 0);
  assert.equal(biomeTransitionProgress(1, 0), biomeTransitionProgress(1, 2.4));
});
