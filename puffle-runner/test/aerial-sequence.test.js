import test from 'node:test';
import assert from 'node:assert/strict';
import { aerialSequenceForBiome } from '../src/aerial-sequence.js';

test('aerial ribbons contain six ordered, elevated collectible points', () => {
  const sequence = aerialSequenceForBiome('prismhollow');
  assert.equal(sequence.length, 6);
  assert.deepEqual(sequence.map((gem) => Number(gem.distance.toFixed(1))), [0, 2.8, 5.6, 8.4, 11.2, 14]);
  assert.ok(sequence.every((gem) => gem.height >= 1 && gem.height <= 2.5));
});

test('signature biomes create visibly different aerial paths', () => {
  const sky = aerialSequenceForBiome('pastelcloudway');
  const crystal = aerialSequenceForBiome('prismhollow');
  const ocean = aerialSequenceForBiome('lagoonlace');
  assert.notDeepEqual(sky.map((gem) => gem.lane), crystal.map((gem) => gem.lane));
  assert.notDeepEqual(crystal.map((gem) => gem.lane), ocean.map((gem) => gem.lane));
});

test('wide courses keep every aerial pickup inside the playable lane range', () => {
  for (const laneCount of [3, 5, 7, 9]) {
    for (const sequenceIndex of [0, 1, 2, 3]) {
      const sequence = aerialSequenceForBiome('starglitter', sequenceIndex, laneCount);
      assert.equal(sequence.length, 6);
      assert.ok(sequence.every(({ lane }) => lane >= 0 && lane < laneCount));
      assert.ok(sequence.every(({ height }) => Number.isFinite(height)));
    }
  }
});

test('successive aerial ribbons reverse their route for variety', () => {
  const first = aerialSequenceForBiome('sky', 0);
  const second = aerialSequenceForBiome('sky', 1);
  assert.deepEqual(second.map((gem) => gem.lane), [...first].reverse().map((gem) => gem.lane));
});
