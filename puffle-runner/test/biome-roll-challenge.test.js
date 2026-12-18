import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeRollChallengeHazards, biomeRollChallengeHazardForRow } from '../src/biome-roll-challenge.js';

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


test('signature hazards cycle predictably through each biome pattern', () => {
  for (const [style, hazards] of Object.entries(expected)) {
    assert.deepEqual(
      hazards.map((_, index) => biomeRollChallengeHazardForRow({ style }, index)),
      hazards,
    );
    assert.equal(biomeRollChallengeHazardForRow({ style }, hazards.length), hazards[0]);
  }
});

test('signature hazard cadence safely handles invalid row indices and profiles', () => {
  assert.equal(biomeRollChallengeHazardForRow({ style: 'unknown' }, -4), expected.cloud[0]);
  assert.equal(biomeRollChallengeHazardForRow({ style: 'crystal' }, Number.NaN), expected.crystal[0]);
});
