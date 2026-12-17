import test from 'node:test';
import assert from 'node:assert/strict';
import { ziplineCableLift, ziplineRouteStyle } from '../src/zipline-route.js';

test('zipline profiles select recognizable routes for signature biomes', () => {
  assert.equal(ziplineRouteStyle('sky'), 'sky-swoop');
  assert.equal(ziplineRouteStyle('prismhollow'), 'crystal-wave');
  assert.equal(ziplineRouteStyle('caneforest'), 'canopy-bounce');
  assert.equal(ziplineRouteStyle('unknown'), 'storybook-swoop');
});

test('zipline cable profiles meet their anchors and remain finite', () => {
  for (const biome of ['sky', 'prismhollow', 'caneforest', 'ocean', 'candy', 'unknown']) {
    assert.equal(ziplineCableLift(biome, 0), 0);
    assert.ok(Math.abs(ziplineCableLift(biome, 1)) < 1e-9);
    for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      assert.ok(Number.isFinite(ziplineCableLift(biome, t)));
    }
  }
});

test('zipline profiles are biome-distinct and clamp out-of-range progress', () => {
  const sky = ziplineCableLift('sky', 0.25);
  const crystal = ziplineCableLift('prismhollow', 0.25);
  assert.notEqual(sky, crystal);
  assert.equal(ziplineCableLift('sky', -1), 0);
  assert.equal(ziplineCableLift('sky', 2), 0);
});
