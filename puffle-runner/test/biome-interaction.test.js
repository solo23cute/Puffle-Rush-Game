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

test('each biome has a bounded, distinctive approach response', () => {
  const profiles = ['PrismHollow', 'LuckyGalaxy', 'BubblegumBayou', 'CaneForest', 'SugarRush', 'PastelCloudway']
    .map(biomeInteractionForBiome);
  for (const profile of profiles) {
    assert.ok(Number.isFinite(profile.pulseRate) && profile.pulseRate > 0);
    assert.ok(Number.isFinite(profile.approachRadius) && profile.approachRadius >= 24 && profile.approachRadius <= 52);
    assert.ok(Number.isFinite(profile.responseStrength) && profile.responseStrength >= 0.1 && profile.responseStrength <= 0.35);
  }
  assert.equal(new Set(profiles.map((profile) => profile.approachRadius)).size, profiles.length);
});

test('biome matching is case-insensitive and safely handles missing identities', () => {
  assert.deepEqual(biomeInteractionForBiome('OCEAN_REEF'), {
    style: 'ocean', pulseRate: 0.82, approachRadius: 48, responseStrength: 0.16,
  });
  assert.deepEqual(biomeInteractionForBiome(), {
    style: 'cloud', pulseRate: 0.94, approachRadius: 34, responseStrength: 0.2,
  });
});

test('Volcano Worlds use responsive volcanic or cosmic landmark styles', () => {
  for (const id of ['infernorush','blueflamecavern','toxicmagma','shadowvolcano','frozenvolcano','thundervolcano','ancientlavatemple']) {
    assert.equal(biomeInteractionForBiome(id).style, 'volcanic', id);
  }
  assert.equal(biomeInteractionForBiome('crystalvolcano').style, 'crystal');
  for (const id of ['rainbowmagma','cosmicvolcano']) {
    assert.equal(biomeInteractionForBiome(id).style, 'cosmic', id);
  }
});
