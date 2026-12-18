import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeRollingEncounterForBiome } from '../src/biome-rolling-encounters.js';

test('major biome families receive distinct rolling encounter signatures', () => {
  const cases = [
    ['PrismHollow', 'crystal', 'shatter-spin', 'falling-shards'],
    ['BubblegumBayou', 'ocean', 'current-surf', 'cross-current'],
    ['SodaVolcano', 'volcanic', 'ember-drift', 'lava-pulse'],
    ['CaneForest', 'forest', 'bloom-weave', 'root-weave'],
    ['StarlightCrochet', 'cosmic', 'orbit-roll', 'orbiting-gates'],
    ['SugarRush', 'candy', 'sugar-surge', 'bouncing-sweets'],
    ['PastelCloudway', 'cloud', 'cloud-glide', 'gust-ribbons'],
  ];
  for (const [id, style, rollSkill, hazard] of cases) {
    const profile = biomeRollingEncounterForBiome(id);
    assert.equal(profile.style, style);
    assert.equal(profile.rollSkill, rollSkill);
    assert.equal(profile.hazard, hazard);
  }
});

test('encounter cues and roll windows are safe and readable data', () => {
  for (const id of ['PrismHollow', 'BubblegumBayou', 'SodaVolcano', 'CaneForest', 'StarlightCrochet', 'SugarRush', 'PastelCloudway', 'unknown']) {
    const profile = biomeRollingEncounterForBiome(id);
    assert.ok(profile.cue.length > 20);
    assert.ok(Number.isFinite(profile.rollWindow));
    assert.ok(profile.rollWindow >= 1 && profile.rollWindow <= 1.5);
  }
});

test('matching is case-insensitive and missing ids use a stable fallback', () => {
  assert.deepEqual(biomeRollingEncounterForBiome('OCEAN_REEF'), biomeRollingEncounterForBiome('ocean_reef'));
  assert.deepEqual(biomeRollingEncounterForBiome(), biomeRollingEncounterForBiome('unknown'));
});
