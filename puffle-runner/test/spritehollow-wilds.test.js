import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMAL_PUFFLES, MYTH_PUFFLES, SPRITE_PUFFLES, WILD_PUFFLES, WILD_BY_ID, WILD_TOTAL } from '../src/spritehollow-wilds.js';
import { TYPES, TYPE_BY_ID, SPECIES, ABILITY_IDS } from '../src/hollow.js';
import { PET3D_ARCHETYPES, buildPet3D } from '../src/pet-3d.js';

const HEX = /^#[0-9a-f]{6}$/;

test('the wild catalogues: 153 animal + 44 myth + 50 sprite = 247 pets', () => {
  assert.equal(ANIMAL_PUFFLES.length, 153);
  assert.equal(MYTH_PUFFLES.length, 44);
  assert.equal(SPRITE_PUFFLES.length, 50);
  assert.equal(WILD_PUFFLES.length, 247);
  assert.equal(WILD_TOTAL, 247);
});

test('every wild pet is a real type with one species entry, like the book pets', () => {
  for (const pet of WILD_PUFFLES) {
    assert.equal(TYPE_BY_ID[pet.id], pet, pet.id);
    assert.ok(TYPES.includes(pet), pet.id);
    assert.equal(pet.pet, true, pet.id);
    assert.equal(pet.wildPuffle, true, pet.id);
    assert.ok(['animal', 'myth', 'sprite'].includes(pet.wildSet), pet.id);
    const mine = SPECIES.filter((s) => s.type === pet.id);
    assert.equal(mine.length, 1, pet.id);
    assert.equal(mine[0].wildPuffle, true, pet.id);
    assert.ok(ABILITY_IDS.includes(pet.ability), pet.id);
    assert.ok(PET3D_ARCHETYPES.includes(pet.pet3d), `${pet.id} -> ${pet.pet3d}`);
    assert.ok(pet.personality && pet.skill && pet.blurb, pet.id);
    for (const [k, v] of Object.entries(pet.pal)) assert.match(v, HEX, `${pet.id}.${k}`);
  }
});

test('type ids and names stay unique across the whole roster', () => {
  assert.equal(new Set(TYPES.map((t) => t.id)).size, TYPES.length);
  assert.equal(new Set(TYPES.map((t) => t.name)).size, TYPES.length);
  assert.equal(Object.keys(WILD_BY_ID).length, 247);
});

test('the missing pets are really here now, by their SpriteHollow names', () => {
  const bookNames = new Set(WILD_PUFFLES.map((p) => p.bookName));
  for (const name of [
    'Baby Bunny Puffle', 'Moonbloom Hare Guardian', 'Worldtree Stag Guardian',
    'Sprite Prime Guardian', 'Pixie Puffle', 'Kitsune Puffle', 'Hollow Guardian Puffle',
    'Water Sprite Puffle', 'Dragon Sprite Puffle', 'Rainbow Lotus Puffle',
  ]) assert.ok(bookNames.has(name), name);
  // The seven myth names Puffle Rush already had keep their original as
  // bookName and wear the Mythic suffix on the display name.
  const griffin = WILD_PUFFLES.find((p) => p.bookName === 'Griffin Puffle');
  assert.equal(griffin.name, 'Griffin Puffle · Mythic');
});

test('wild pets build as 3D pets', () => {
  for (const pet of [ANIMAL_PUFFLES[0], MYTH_PUFFLES[10], SPRITE_PUFFLES[0], WILD_PUFFLES[246]]) {
    const species = SPECIES.find((s) => s.type === pet.id);
    const handle = buildPet3D(species);
    assert.equal(handle.pet3d, pet.pet3d, pet.id);
    let meshes = 0;
    handle.pivot.traverse((o) => { if (o.isMesh) meshes += 1; });
    assert.ok(meshes >= 10, `${pet.id} meshes ${meshes}`);
    assert.equal(handle.rig.eyes.length, 2, pet.id);
  }
});
