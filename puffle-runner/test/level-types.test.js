import test from 'node:test';
import assert from 'node:assert/strict';

import { BIOMES } from '../src/catalog.js';
import {
  LEVEL_TYPES, LEVEL_TYPE_BLOCK, levelTypeForIndex, levelTypeCounts, applyLevelType,
} from '../src/level-types.js';

test('the four level types Solo picked are present', () => {
  assert.deepEqual(
    LEVEL_TYPES.map((t) => t.name),
    ['Snowy Hills', 'Crystal Cave', 'Galaxy', 'Candy Kingdom'],
  );
  for (const type of LEVEL_TYPES) {
    assert.ok(type.blurb && type.collectible && type.decor, `${type.id} needs words`);
    assert.ok(type.card && type.cardInk && type.accent, `${type.id} needs card colours`);
    assert.equal(type.rings.length, 6, `${type.id} needs ring colours`);
  }
});

test('every one of the levels has a type, split across all four', () => {
  const counts = levelTypeCounts(BIOMES.length);
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), BIOMES.length);
  for (const type of LEVEL_TYPES) {
    assert.ok(counts[type.id] >= 90, `${type.name} only has ${counts[type.id]} levels`);
  }
  BIOMES.forEach((biome, i) => {
    assert.ok(levelTypeForIndex(i), `level ${i + 1} (${biome.id}) has no type`);
  });
});

test('types run in clear worlds of eight levels', () => {
  for (let start = 0; start + LEVEL_TYPE_BLOCK <= BIOMES.length; start += LEVEL_TYPE_BLOCK) {
    const type = levelTypeForIndex(start).id;
    for (let i = start; i < start + LEVEL_TYPE_BLOCK; i += 1) {
      assert.equal(levelTypeForIndex(i).id, type, `level ${i + 1} breaks its world`);
    }
  }
  assert.equal(levelTypeForIndex(0).id, 'snowy-hills');
  assert.equal(levelTypeForIndex(8).id, 'crystal-cave');
  assert.equal(levelTypeForIndex(16).id, 'galaxy');
  assert.equal(levelTypeForIndex(24).id, 'candy-kingdom');
  assert.equal(levelTypeForIndex(32).id, 'snowy-hills');
});

test('type dressing repaints sky, fog and track colours, candy keeps its own', () => {
  const biome = BIOMES[0];
  const snow = applyLevelType(biome, 0);
  assert.equal(snow.levelType, 'snowy-hills');
  assert.equal(snow.sky, '#8fd4ff');
  assert.equal(snow.grass, '#ffffff');
  assert.equal(snow.name, biome.name);
  const cave = applyLevelType(biome, 8);
  assert.equal(cave.sky, '#160f33');
  assert.equal(cave.crystal, '#6ee7ff');
  const galaxy = applyLevelType(biome, 16);
  assert.equal(galaxy.fog, '#2a1660');
  const candy = applyLevelType(biome, 24);
  assert.equal(candy.levelType, 'candy-kingdom');
  assert.equal(candy.sky, biome.sky);
  assert.equal(candy.grass, biome.grass);
});
