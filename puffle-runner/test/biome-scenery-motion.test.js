import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeSceneryFamily, biomeSceneryMotion } from '../src/biome-scenery-motion.js';

test('scenery motion resolves signature families for major biome groups', () => {
  assert.equal(biomeSceneryFamily('CaneForest'), 'forest');
  assert.equal(biomeSceneryFamily('BubblegumBayou'), 'ocean');
  assert.equal(biomeSceneryFamily('PrismHollow'), 'crystal');
  assert.equal(biomeSceneryFamily('LuckyGalaxy'), 'galaxy');
  assert.equal(biomeSceneryFamily('SugarRush'), 'candy');
  assert.equal(biomeSceneryFamily('PastelCloudway'), 'cloud');
});

test('scenery motion is deterministic, finite, and returns bounded transforms', () => {
  for (const biome of ['CaneForest', 'BubblegumBayou', 'PrismHollow', 'LuckyGalaxy', 'SugarRush', 'PastelCloudway']) {
    const pose = biomeSceneryMotion(biome, 12.5, 0.7);
    assert.deepEqual(pose, biomeSceneryMotion(biome, 12.5, 0.7));
    for (const value of Object.values(pose)) assert.ok(Number.isFinite(value));
    assert.ok(pose.pulse >= 0.9 && pose.pulse <= 1.1);
    assert.ok(Math.abs(pose.bob) <= 0.1);
    assert.ok(Math.abs(pose.sway) <= 0.1);
  }
});

test('unknown biomes use a safe cloud-like fallback and invalid time is tolerated', () => {
  assert.equal(biomeSceneryFamily('unlisted-realm'), 'cloud');
  const pose = biomeSceneryMotion('unlisted-realm', Number.NaN, Number.NaN);
  assert.ok(Object.values(pose).every(Number.isFinite));
});
