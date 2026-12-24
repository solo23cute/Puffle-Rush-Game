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

test('named realms receive distinct signature rhythms within safe animation bounds', () => {
  const realms = ['sakura', 'bamboo', 'coral', 'mangrove', 'glacier', 'obsidian', 'starlit', 'geyser', 'honeycomb', 'saltflat'];
  const poses = realms.map((realm) => biomeSceneryMotion(realm, 8, 0.3));
  assert.equal(new Set(poses.map((pose) => JSON.stringify(pose))).size, realms.length);
  for (const pose of poses) {
    assert.ok(Math.abs(pose.sway) <= 0.1);
    assert.ok(Math.abs(pose.bob) <= 0.1);
    assert.ok(pose.pulse >= 0.9 && pose.pulse <= 1.1);
    assert.ok(Math.abs(pose.twist) <= 0.12);
    assert.ok(Math.abs(pose.tilt) <= 0.05);
    assert.ok(Math.abs(pose.driftX) <= 0.04);
    assert.ok(Math.abs(pose.driftZ) <= 0.026);
  }
  assert.notDeepEqual(biomeSceneryMotion('sakura', 8, 0.3), biomeSceneryMotion('CaneForest', 8, 0.3));
  assert.notEqual(
    Math.abs(biomeSceneryMotion('sakura', 8, 0.3).driftX),
    Math.abs(biomeSceneryMotion('CaneForest', 8, 0.3).driftX),
  );
});

test('unknown biomes use a safe cloud-like fallback and invalid time is tolerated', () => {
  assert.equal(biomeSceneryFamily('unlisted-realm'), 'cloud');
  const pose = biomeSceneryMotion('unlisted-realm', Number.NaN, Number.NaN);
  assert.ok(Object.values(pose).every(Number.isFinite));
});

test('each Volcano World has a distinct and bounded scenery animation rhythm', () => {
  const realms = ['infernorush','crystalvolcano','blueflamecavern','toxicmagma','shadowvolcano','frozenvolcano','rainbowmagma','thundervolcano','ancientlavatemple','cosmicvolcano'];
  const poses = realms.map((realm) => biomeSceneryMotion(realm, 8, 0.3));
  assert.equal(new Set(poses.map((pose) => JSON.stringify(pose))).size, realms.length);
  for (const pose of poses) {
    assert.ok(Math.abs(pose.sway) <= 0.1);
    assert.ok(Math.abs(pose.bob) <= 0.1);
    assert.ok(pose.pulse >= 0.9 && pose.pulse <= 1.1);
    assert.ok(Math.abs(pose.twist) <= 0.12);
  }
});
