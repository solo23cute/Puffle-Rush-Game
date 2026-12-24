import test from 'node:test';
import assert from 'node:assert/strict';
import { PET_PUFFLES, PET_BY_ID, petUnlocked, petsByHoliday } from '../src/puffle-pets.js';
import { TYPES, TYPE_BY_ID, getSpecies, ABILITY_IDS } from '../src/hollow.js';

test('pet puffles: classic, holiday and specialized, all original entries', () => {
  assert.equal(PET_PUFFLES.length, 36);
  const ids = new Set(PET_PUFFLES.map((p) => p.id));
  assert.equal(ids.size, 36);
  for (const holiday of ['christmas', 'halloween', 'easter', 'valentine', 'st-patricks', 'new-year', 'thanksgiving', 'special', 'classic']) {
    assert.ok(petsByHoliday(holiday).length >= 1, holiday);
  }
  for (const name of ['Christmas Puffle', 'Ghost Puffle', 'Rainbow Puffle', 'Gold Puffle', 'Gemstone Puffle', 'Diamond Puffle']) {
    assert.ok(PET_PUFFLES.some((p) => p.name === name), name);
  }
});

test('every pet is a real type that can follow as a teamed pet', () => {
  for (const pet of PET_PUFFLES) {
    assert.equal(TYPE_BY_ID[pet.id], pet);
    assert.ok(TYPES.includes(pet));
    assert.ok(ABILITY_IDS.includes(pet.ability), pet.id);
    assert.ok(pet.personality && pet.blurb && pet.pal?.fluff, pet.id);
    const species = getSpecies(`${pet.id}.common`);
    assert.equal(species.type, pet.id);
  }
  assert.equal(PET_BY_ID.christmaspuff.name, 'Christmas Puffle');
});

test('unlocks: coins, levels, and holiday season with a slow way in', () => {
  assert.equal(petUnlocked(PET_BY_ID.crimsonpuff, { coins: 29 }), false);
  assert.equal(petUnlocked(PET_BY_ID.crimsonpuff, { coins: 30 }), true);
  assert.equal(petUnlocked(PET_BY_ID.goldpuff, { levelsCompleted: 99 }), false);
  assert.equal(petUnlocked(PET_BY_ID.goldpuff, { levelsCompleted: 100 }), true);
  assert.equal(petUnlocked(PET_BY_ID.christmaspuff, { month: 12 }), true);
  assert.equal(petUnlocked(PET_BY_ID.christmaspuff, { month: 6 }), false);
  assert.equal(petUnlocked(PET_BY_ID.christmaspuff, { month: 6, levelsCompleted: 25 }), true);
});
