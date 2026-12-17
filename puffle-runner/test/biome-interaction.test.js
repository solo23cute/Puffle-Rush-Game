import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeInteractionForBiome } from '../src/biome-interaction.js';

test('reactive landmarks use distinct signature styles for major biome families', () => {
  assert.equal(biomeInteractionForBiome('PrismHollow').style, 'crystal');
  assert.equal(biomeInteractionForBiome('LuckyGalaxy').style, 'galaxy');
  assert.equal(biomeInteractionForBiome('BubblegumBayou').style, 'ocean');
  assert.equal(biomeInteractionForBiome('CaneForest').style, 'forest');
  assert.equal(biomeInteractionForBiome('SugarRush').style, 'candy');
  assert.equal(biomeInteractionForBiome('PastelCloudway').style, 'cloud');
});

test('each signature profile has a finite positive pulse rate', () => {
  for (const id of ['PrismHollow', 'LuckyGalaxy', 'BubblegumBayou', 'CaneForest', 'SugarRush', 'PastelCloudway', 'unknown']) {
    const profile = biomeInteractionForBiome(id);
    assert.ok(Number.isFinite(profile.pulseRate));
    assert.ok(profile.pulseRate > 0);
  }
});

test('biome matching is case-insensitive and safely handles missing identities', () => {
  assert.deepEqual(biomeInteractionForBiome('OCEAN_REEF'), { style: 'ocean', pulseRate: 0.82 });
  assert.deepEqual(biomeInteractionForBiome(), { style: 'cloud', pulseRate: 0.94 });
});
