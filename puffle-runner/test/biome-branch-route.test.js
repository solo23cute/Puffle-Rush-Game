import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeBranchRouteForBiome, biomeBranchChallengeSequence } from '../src/biome-branch-route.js';

test('known biome families receive distinct branch identities and signature hazards', () => {
  const cases = {
    crystal: ['crystal-cavern', 'spikes', 0x8e7bff],
    ocean: ['tidal-current', 'hurdle', 0x35c9e8],
    volcano: ['ember-run', 'fire', 0xff7654],
    forest: ['root-garden', 'branch', 0x67c978],
    cosmos: ['orbit-trail', 'block', 0x9b8cff],
    candy: ['sugar-sprint', 'gummyBear', 0xff83bd],
  };
  for (const [biome, expected] of Object.entries(cases)) {
    const route = biomeBranchRouteForBiome(biome);
    assert.deepEqual([route.theme, route.hazard, route.accent], expected);
  }
});
test('encounter profile overrides inferred biome family', () => {
  assert.deepEqual(biomeBranchRouteForBiome('unknown', { style: 'ocean' }), {
    theme: 'tidal-current', hazard: 'hurdle', accent: 0x35c9e8,
  });
});
test('unknown biomes safely use the cloud route and return independent objects', () => {
  const first = biomeBranchRouteForBiome('unknown');
  first.theme = 'changed';
  assert.deepEqual(biomeBranchRouteForBiome('unknown'), {
    theme: 'cloud-drift', hazard: 'bounceCloud', accent: 0x83c9ff,
  });
});


test('challenge branches use a learnable three-beat sequence led by their route signature', () => {
  assert.deepEqual(
    biomeBranchChallengeSequence({ style: 'crystal' }, 'spikes'),
    ['spikes', 'boulder', 'block'],
  );
  assert.deepEqual(
    biomeBranchChallengeSequence({ style: 'ocean' }, 'hurdle'),
    ['hurdle', 'hurdle', 'bridge'],
  );
});

test('challenge sequence falls back safely for unknown encounter profiles', () => {
  assert.deepEqual(
    biomeBranchChallengeSequence({ style: 'unknown' }),
    ['bounceCloud', 'boulder', 'hurdle'],
  );
});
