import test from 'node:test';
import assert from 'node:assert/strict';
import { aerialChallengeForBiome } from '../src/aerial-challenge.js';

test('aerial challenges leave a safe lane in every wave and supported course width', () => {
  for (const laneCount of [3, 5, 7, 9]) {
    for (const biome of ['pastelcloudway', 'prismhollow', 'lagoonlace', 'starglitter']) {
      const waves = aerialChallengeForBiome(biome, 0, laneCount);
      assert.equal(waves.length, 3);
      for (const wave of waves) {
        assert.ok(wave.safeLane >= 0 && wave.safeLane < laneCount);
        assert.ok(wave.blockedLanes.length <= 2);
        assert.ok(!wave.blockedLanes.includes(wave.safeLane));
        assert.ok(wave.openLaneCount >= 1);
      }
    }
  }
});

test('biome and alternating challenge index change the route', () => {
  const cloud = aerialChallengeForBiome('pastelcloudway', 0, 5);
  const crystal = aerialChallengeForBiome('prismhollow', 0, 5);
  const reversed = aerialChallengeForBiome('pastelcloudway', 1, 5);
  assert.notDeepEqual(cloud.map((wave) => wave.safeLane), crystal.map((wave) => wave.safeLane));
  assert.notDeepEqual(cloud.map((wave) => wave.safeLane), reversed.map((wave) => wave.safeLane));
});

test('waves are spaced for a clear reaction window', () => {
  const waves = aerialChallengeForBiome('lagoonlace', 0, 3);
  assert.deepEqual(waves.map((wave) => wave.distance), [0, 18, 36]);
});
