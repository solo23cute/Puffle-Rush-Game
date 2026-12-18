import test from 'node:test';
import assert from 'node:assert/strict';
import {
  biomeSetPieceLaneForBiome,
  biomeSetPieceLauncherForBiome,
} from '../src/biome-set-piece-course.js';

const FAMILIES = [
  ['forest', 'mushroom-forest'],
  ['ocean', 'coral-reef'],
  ['crystal', 'prism-hollow'],
  ['galaxy', 'lucky-galaxy'],
  ['candy', 'berry-swirl'],
  ['cloud', 'cuddle-cloud'],
];

test('every biome keeps its established signature launcher identity', () => {
  assert.deepEqual(
    FAMILIES.map(([, id]) => biomeSetPieceLauncherForBiome(id)),
    ['catapult', 'cannon', 'cannon', 'bungee', 'catapult', 'bungee'],
  );
});

test('each biome cycles its signature launcher across all three central lanes', () => {
  for (const [family, id] of FAMILIES) {
    const lanes = [0, 1, 2].map((index) => biomeSetPieceLaneForBiome(id, index, 3));
    assert.equal(new Set(lanes).size, 3, family + ' should visit each central lane');
    assert.deepEqual([...lanes].sort((a, b) => a - b), [-1, 0, 1]);
  }
});

test('lane sequence is deterministic and safe on wider tracks', () => {
  for (const [, id] of FAMILIES) {
    for (const laneCount of [3, 5, 7, 9]) {
      for (let index = 0; index < 12; index += 1) {
        const lane = biomeSetPieceLaneForBiome(id, index, laneCount);
        assert.ok(Number.isInteger(lane));
        assert.ok(lane >= -Math.floor((laneCount - 1) / 2));
        assert.ok(lane <= Math.floor((laneCount - 1) / 2));
        assert.equal(lane, biomeSetPieceLaneForBiome(id, index, laneCount));
      }
    }
  }
});

test('invalid sequence values and unknown biomes safely fall back', () => {
  assert.equal(biomeSetPieceLaneForBiome('unknown', NaN, 3), 1);
  assert.equal(biomeSetPieceLaneForBiome('unknown', -4, 3), 1);
  assert.equal(biomeSetPieceLaneForBiome('unknown', 2, 3), -1);
});
