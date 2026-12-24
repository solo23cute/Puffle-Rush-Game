import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_PUFFLES, BOOK_EXISTING_IDS, BOOK_TOTAL, BOOK_TIERS } from '../src/spritehollow-puffles.js';
import { PET_PUFFLES, PET_3D_PUFFLES } from '../src/puffle-pets.js';
import { TYPES, TYPE_BY_ID, SPECIES, getSpecies, ABILITY_IDS } from '../src/hollow.js';
import { buildPet3D, PET3D_ARCHETYPES } from '../src/pet-3d.js';

test('SpriteHollow book: all 380 represented, 36 deduped, 344 new', () => {
  assert.equal(BOOK_TOTAL, 380);
  assert.equal(BOOK_EXISTING_IDS.length, 36);
  assert.equal(BOOK_PUFFLES.length, 344);
  assert.equal(BOOK_TIERS.length, 12);
  for (const id of BOOK_EXISTING_IDS) assert.ok(PET_PUFFLES.some((p) => p.id === id), id);
  const ids = new Set(TYPES.map((t) => t.id));
  assert.equal(ids.size, TYPES.length, 'no type id collisions');
  const names = new Set(TYPES.map((t) => t.name));
  assert.equal(names.size, TYPES.length, 'no type name collisions');
  // 73 original pets + 344 book pets.
  assert.equal(PET_PUFFLES.length + PET_3D_PUFFLES.length + BOOK_PUFFLES.length, 417);
  for (let stars = 1; stars <= 12; stars += 1) {
    assert.ok(BOOK_PUFFLES.some((p) => p.bookStars === stars), `tier ${stars}`);
  }
});

test('book pets are collectible teamed types with one species each', () => {
  for (const pet of BOOK_PUFFLES) {
    assert.equal(TYPE_BY_ID[pet.id], pet);
    assert.equal(pet.pet, true, pet.id);
    assert.ok(pet.bookName && pet.bookFamilyName && pet.bookTier, pet.id);
    assert.ok(ABILITY_IDS.includes(pet.ability), pet.id);
    assert.ok(PET3D_ARCHETYPES.includes(pet.pet3d), `${pet.id} ${pet.pet3d}`);
    for (const key of ['a', 'b', 'fluff', 'belly', 'cheek', 'iris', 'crystal', 'aura']) {
      assert.match(pet.pal[key], /^#[0-9a-f]{6}$/i, `${pet.id} pal.${key}`);
    }
    const mine = SPECIES.filter((s) => s.type === pet.id);
    assert.equal(mine.length, 1, `${pet.id} single tier species`);
    assert.equal(mine[0].bookPuffle, true, pet.id);
  }
});

test('book pets build procedural 3D models (sample across tiers)', () => {
  const sample = BOOK_PUFFLES.filter((_, i) => i % 29 === 0);
  assert.ok(sample.length >= 12);
  for (const pet of sample) {
    const species = SPECIES.find((s) => s.type === pet.id);
    const handle = buildPet3D(species);
    assert.equal(handle.pet3d, pet.pet3d, pet.id);
    let meshes = 0;
    handle.pivot.traverse((o) => { if (o.isMesh) meshes += 1; });
    assert.ok(meshes >= 10, `${pet.id} meshes ${meshes}`);
    assert.equal(handle.rig.eyes.length, 2, pet.id);
  }
  assert.ok(getSpecies('pb_classic_common.common').bookName);
});
