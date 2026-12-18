import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeRollChallengeHazards } from '../src/biome-roll-challenge.js';

const expected = {
  crystal: ['spikes', 'boulder', 'block'],
  ocean: ['boulder', 'hurdle', 'bridge'],
  volcanic: ['fire', 'spikes', 'boulder'],
  forest: ['branch', 'hurdle', 'block'],
  cosmic: ['block', 'boulder', 'fire'],
  candy: ['gummyBear', 'gumball', 'bounceGumdrop'],
  cloud: ['bounceCloud', 'boulder', 'hurdle'],
};

test('each biome rolling profile selects its signature obstacle family', () => {
  for (const [style, hazards] of Object.entries(expected)) {
    assert.deepEqual(biomeRollChallengeHazards({ style }), hazards);
  }
});

test('unknown and missing profiles safely use the cloud obstacle family', () => {
  assert.deepEqual(biomeRollChallengeHazards(), expected.cloud);
  assert.deepEqual(biomeRollChallengeHazards({ style: 'unknown' }), expected.cloud);
});

test('returned hazard arrays cannot mutate the shared profile data', () => {
  const first = biomeRollChallengeHazards({ style: 'crystal' });
  first.push('unexpected');
  assert.deepEqual(biomeRollChallengeHazards({ style: 'crystal' }), expected.crystal);
});
