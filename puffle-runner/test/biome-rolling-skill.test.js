import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeRollingSkillForBiome } from '../src/biome-rolling-skill.js';

test('rolling skill signatures cover the six main biome families', () => {
  const expected = {
    crystal: 'Shatter Spin',
    ocean: 'Current Surf',
    volcano: 'Ember Drift',
    forest: 'Bloom Weave',
    cosmos: 'Orbit Roll',
    candy: 'Sugar Surge',
  };
  for (const [biome, name] of Object.entries(expected)) {
    const skill = biomeRollingSkillForBiome(biome);
    assert.equal(skill.name, name);
    assert.ok(skill.colors.length >= 3);
    assert.ok(skill.colors.every(Number.isFinite));
    assert.ok(skill.speed > 0);
  }
});
test('biome aliases resolve to their family signature', () => {
  assert.equal(biomeRollingSkillForBiome('reef').name, 'Current Surf');
  assert.equal(biomeRollingSkillForBiome('caneforest').name, 'Bloom Weave');
  assert.equal(biomeRollingSkillForBiome('galaxy').name, 'Orbit Roll');
});
test('unknown biomes use an independent cloud palette', () => {
  const first = biomeRollingSkillForBiome('unknown');
  first.colors[0] = 0;
  assert.equal(biomeRollingSkillForBiome('unknown').name, 'Cloud Glide');
  assert.notEqual(biomeRollingSkillForBiome('unknown').colors[0], 0);
});
