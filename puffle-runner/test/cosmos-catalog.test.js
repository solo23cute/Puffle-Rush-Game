import test from 'node:test';
import assert from 'node:assert/strict';
import { POWERUPS, getSpecies } from '../src/hollow.js';
import { FOODS } from '../src/foods.js';
import { Save } from '../src/save.js';
import {
  COSMOS_COUNTS,
  cosmosBloodline,
  cosmosGalaxy,
  cosmosWorld,
  cosmosDish,
  cosmosPowerUpForWorld,
  cosmosBiome,
  scanCosmosBloodlines,
} from '../src/cosmos-catalog.js';

test('cosmos catalog exposes the agreed scale without allocating catalogs', () => {
  assert.deepEqual(COSMOS_COUNTS, {
    bloodlines: 1_000_000,
    galaxies: 100,
    worlds: 10_000,
    dishes: 400,
    worldsPerGalaxy: 100,
    bloodlinesPerWorld: 100,
    bloodlinesPerFamily: 10,
  });
});

test('bloodline IDs and generated identity are deterministic and bounded', () => {
  const a = cosmosBloodline(456789);
  assert.deepEqual(cosmosBloodline(456789), a);
  assert.equal(a.id, 'cosmos.bloodline.456789');
  assert.equal(cosmosBloodline(1_000_001).bloodlineId, 1);
  assert.equal(cosmosBloodline(0).bloodlineId, 1);
});

test('bloodlines map consistently into 10,000 worlds and 100 galaxies', () => {
  for (const id of [1, 100, 101, 10_000, 10_001, 500_000, 1_000_000]) {
    const p = cosmosBloodline(id);
    const w = cosmosWorld(p.worldId);
    const g = cosmosGalaxy(p.galaxyId);
    assert.equal(w.galaxyId, p.galaxyId);
    assert.equal(g.id, p.galaxyId);
    assert.ok(p.worldId >= 1 && p.worldId <= 10_000);
    assert.ok(p.galaxyId >= 1 && p.galaxyId <= 100);
  }
});

test('each galaxy owns exactly 100 consecutive worlds', () => {
  for (const id of [1, 2, 50, 100]) {
    const g = cosmosGalaxy(id);
    assert.equal(g.worldEnd - g.worldStart + 1, 100);
    assert.equal(cosmosWorld(g.worldStart).galaxyId, id);
    assert.equal(cosmosWorld(g.worldEnd).galaxyId, id);
  }
});

test('dish catalog has 400 stable unique entries and valid power-up mappings', () => {
  const dishes = Array.from({ length: 400 }, (_, i) => cosmosDish(i + 1));
  assert.equal(new Set(dishes.map(x => x.id)).size, 400);
  assert.equal(new Set(dishes.map(x => x.name)).size, 400);
  for (const dish of dishes) {
    assert.ok(POWERUPS[dish.effect], `unknown power-up: ${dish.effect}`);
    assert.ok(dish.duration >= 6 && dish.duration <= 12);
    assert.ok(dish.potency >= 1 && dish.potency <= 4);
  }
});

test('world dish mapping returns a valid dish for every sampled world', () => {
  for (const worldId of [1, 2, 100, 101, 9999, 10000]) {
    const power = cosmosPowerUpForWorld(worldId);
    assert.ok(POWERUPS[power.effect]);
    assert.equal(power.id, cosmosWorld(worldId).dishId);
  }
});

test('scanner is paginated and caps its work per request', () => {
  const page = scanCosmosBloodlines({ startId: 1, limit: 12, element: 'star' });
  assert.ok(page.items.length <= 12);
  assert.ok(page.examined <= 10_000);
  assert.ok(page.items.every(x => x.element === 'star'));
  assert.equal(page.total, 1_000_000);
  assert.ok(page.nextId === null || page.nextId > 1);
});

test('scanner rejects unbounded page sizes and returns stable IDs', () => {
  const page = scanCosmosBloodlines({ startId: 42, limit: 5000 });
  assert.equal(page.items.length, 100);
  assert.equal(page.items[0].bloodlineId, 42);
  assert.equal(page.items[99].bloodlineId, 141);
});

test('generated bloodline metadata contains collection and appearance fields', () => {
  const p = cosmosBloodline(123456);
  assert.ok(p.familyId > 0);
  assert.ok(p.modelFamilyId > 0);
  assert.match(p.body[0], /^#[0-9a-f]{6}$/i);
  assert.ok(p.element);
  assert.ok(p.rarity);
});

test('cosmos worlds produce full palette-compatible playable biome data', () => {
  const biome = cosmosBiome(4321);
  assert.ok(biome.id.startsWith('cosmos-world-'));
  for (const key of ['grass','grassAlt','dirt','rock','rockDark','leaf','leafDark','blossom','crystal','sky','fog']) {
    assert.match(biome[key], /^#[0-9a-f]{6}$/i, key);
  }
  assert.equal(biome.cosmosWorldId, 4321);
  assert.ok(biome.galaxyId >= 1 && biome.galaxyId <= 100);
});

test('hatched cosmos bloodlines resolve into playable Puffle character definitions', () => {
  const puffle = getSpecies('cosmos.bloodline.123456');
  assert.equal(puffle.id, 'cosmos.bloodline.123456');
  assert.ok(puffle.name);
  assert.ok(puffle.body.length >= 2);
  assert.ok(puffle.ability);
  assert.equal(puffle.cosmicBloodline, true);
  assert.ok(puffle.familyId > 0);
});

test('all 400 generated dishes are in the live food pickup pool with supported power effects', () => {
  const dishes = FOODS.filter(food => Number.isInteger(food.dishId));
  assert.equal(dishes.length, 400);
  assert.equal(new Set(dishes.map(food => food.id)).size, 400);
  for (const dish of dishes) {
    assert.ok(dish.power);
    assert.ok(POWERUPS[dish.power.kind], 'unsupported dish power: ' + dish.power.kind);
    assert.ok(dish.power.duration >= 6 && dish.power.duration <= 12);
  }
});

test('generated bloodline and world names remain unique across a broad sample', () => {
  const bloodlineNames = new Set(Array.from({length:10000},(_,i)=>cosmosBloodline(i+1).name));
  const worldNames = new Set(Array.from({length:10000},(_,i)=>cosmosWorld(i+1).name));
  assert.equal(bloodlineNames.size,10000);
  assert.equal(worldNames.size,10000);
});

test('a Cosmos Bloodline Egg hatches and saves a playable Puffle character', () => {
  const save = new Save();
  save.data.eggs.cosmos = 1;
  const result = save.hatchEgg('cosmos');
  assert.ok(result);
  assert.equal(result.cosmos, true);
  assert.equal(result.isNew, true);
  assert.equal(save.data.eggs.cosmos, 0);
  assert.ok(save.data.species.includes(result.id));
  assert.equal(getSpecies(result.id).id, result.id);
  assert.ok(save.data.genomes[result.id]);
});
