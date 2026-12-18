import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeBranchRouteForBiome } from '../src/biome-branch-route.js';

test('known biome families receive distinct branch identities and signature hazards', () => {
  const cases = {
    crystal: ['crystal-cavern', 'spikes'],
    ocean: ['tidal-current', 'hurdle'],
    volcano: ['ember-run', 'fire'],
    forest: ['root-garden', 'branch'],
    cosmos: ['orbit-trail', 'block'],
    candy: ['sugar-sprint', 'gummyBear'],
  };
  for (const [biome, expected] of Object.entries(cases)) {
    const route = biomeBranchRouteForBiome(biome);
    assert.deepEqual([route.theme, route.hazard], expected);
  }
});
test('encounter profile overrides inferred biome family', () => {
  assert.deepEqual(biomeBranchRouteForBiome('unknown', { style: 'ocean' }), {
    theme: 'tidal-current', hazard: 'hurdle',
  });
});
test('unknown biomes safely use the cloud route and return independent objects', () => {
  const first = biomeBranchRouteForBiome('unknown');
  first.theme = 'changed';
  assert.deepEqual(biomeBranchRouteForBiome('unknown'), {
    theme: 'cloud-drift', hazard: 'bounceCloud',
  });
});
