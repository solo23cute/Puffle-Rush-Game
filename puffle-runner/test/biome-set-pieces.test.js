import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeSetPieceForBiome, biomeSetPieceSequence } from '../src/biome-set-pieces.js';

test('major biome families receive distinct signature set pieces', () => {
  const cases = [
    ['CaneForest', 'springcap-launch', 'mushroom-launcher'],
    ['BubblegumBayou', 'tidal-drift', 'floating-platform'],
    ['PrismHollow', 'prism-gate', 'energy-gate'],
    ['LuckyGalaxy', 'orbit-fold', 'gravity-arch'],
    ['SugarRush', 'marshmallow-pop', 'marshmallow-launcher'],
    ['PastelCloudway', 'cloud-surf', 'cloud-platform'],
  ];
  for (const [biome, id, prop] of cases) {
    const profile = biomeSetPieceForBiome(biome);
    assert.equal(profile.id, id);
    assert.equal(profile.prop, prop);
    assert.ok(profile.interaction);
    assert.ok(profile.feedback);
    assert.ok(profile.route);
  }
  assert.equal(new Set(cases.map(([biome]) => biomeSetPieceForBiome(biome).id)).size, 6);
});

test('biome matching is case-insensitive and unknown biomes safely use cloud profile', () => {
  assert.equal(biomeSetPieceForBiome('OCEAN_REEF').family, 'ocean');
  assert.equal(biomeSetPieceForBiome().id, 'cloud-surf');
});

test('set-piece sequences are deterministic, bounded, and do not share mutable records', () => {
  const first = biomeSetPieceSequence('SugarRush', 3, 7);
  const second = biomeSetPieceSequence('SugarRush', 3, 7);
  assert.deepEqual(first, second);
  assert.deepEqual(first.map((item) => item.sequenceIndex), [7, 8, 9]);
  assert.equal(biomeSetPieceSequence('SugarRush', 100).length, 12);
  assert.equal(biomeSetPieceSequence('SugarRush', -2).length, 0);
  first[0].id = 'changed';
  assert.equal(second[0].id, 'marshmallow-pop');
});
