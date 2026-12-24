import test from 'node:test';
import assert from 'node:assert/strict';
import { VOLCANO_WORLDS, VOLCANO_WORLD_BY_ID, getVolcanoWorld } from '../src/volcano-worlds.js';
import { biomeSetPieceForBiome } from '../src/biome-set-pieces.js';
import { biomeBranchRouteForBiome } from '../src/biome-branch-route.js';

const EXPECTED = [
  'infernorush', 'crystalvolcano', 'blueflamecavern', 'toxicmagma',
  'shadowvolcano', 'frozenvolcano', 'rainbowmagma', 'thundervolcano',
  'ancientlavatemple', 'cosmicvolcano',
];

test('the ten Volcano Worlds have distinct authored identities', () => {
  assert.equal(VOLCANO_WORLDS.length, 10);
  assert.deepEqual(VOLCANO_WORLDS.map(({ id }) => id), EXPECTED);
  assert.equal(Object.keys(VOLCANO_WORLD_BY_ID).length, 10);
  assert.equal(getVolcanoWorld('CRYSTALVOLCANO')?.name, 'Crystal Volcano');
  assert.equal(getVolcanoWorld('missing'), null);
  for (const world of VOLCANO_WORLDS) {
    assert.ok(world.name && world.signature && world.route, world.id);
    assert.ok(world.hazards.length >= 3, world.id);
    assert.ok(world.mechanics.length >= 3, world.id);
    for (const colour of Object.values(world.palette)) {
      assert.match(colour, /^#[0-9a-f]{6}$/i, `${world.id} has a valid colour`);
    }
  }
});

test('volcanic and cosmic identities select non-cloud set pieces and branch routes', () => {
  for (const id of EXPECTED) {
    const setPiece = biomeSetPieceForBiome(id);
    const route = biomeBranchRouteForBiome(id);
    assert.notEqual(setPiece.family, 'cloud', `${id} must not fall back to cloud props`);
    assert.ok(route.theme && route.hazard, `${id} needs a branch route`);
  }
  assert.equal(biomeSetPieceForBiome('infernorush').family, 'volcanic');
  assert.equal(biomeSetPieceForBiome('crystalvolcano').family, 'crystal');
  assert.equal(biomeSetPieceForBiome('rainbowmagma').family, 'cosmic');
});
