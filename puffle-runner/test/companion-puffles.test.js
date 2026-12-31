import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  COMPANION_TYPES, COMPANION_FINISHES, COMPANION_PETS, COMPANION_BY_ID, COMPANION_KEYS,
  APPROVED_COMPANION_MODELS, MASTERED_DRIPPLE_ID, MASTERED_DRIPPLE_MODEL, MASTERED_DRIPPLE_PET,
  PUFFLE_GLITCH, GLITCH_NEST, companionKey, companionPetByKey, isCompanionKey,
} from '../src/companion-puffles.js';
import { TYPES, TYPE_BY_ID, SPECIES, ABILITY_IDS } from '../src/hollow.js';
import { CHARACTER_MODEL_ASSETS } from '../src/character-model-assets.js';
import { Save } from '../src/save.js';

const HEX = /^#[0-9a-f]{6}$/i;
const publicAssets = resolve(import.meta.dirname, '../public/assets');
const assetsByName = new Map(CHARACTER_MODEL_ASSETS.map((a) => [a.name, a]));

test('all twenty types in all eight finishes, plus Mastered Dripple', () => {
  assert.equal(COMPANION_TYPES.length, 20);
  assert.equal(COMPANION_FINISHES.length, 8);
  assert.equal(COMPANION_KEYS.length, 160);
  assert.equal(COMPANION_PETS.length, 161);
  for (const pet of COMPANION_PETS) {
    assert.equal(TYPE_BY_ID[pet.id], pet, pet.id);
    assert.ok(TYPES.includes(pet), pet.id);
    assert.equal(pet.pet, true, pet.id);
    assert.equal(pet.companion, true, pet.id);
    assert.equal(pet.bookFamilyName, 'Companion Puffles', pet.id);
    assert.ok(ABILITY_IDS.includes(pet.ability), pet.id);
    assert.ok(pet.personality && pet.skill && pet.blurb, pet.id);
    for (const [k, v] of Object.entries(pet.pal)) assert.match(v, HEX, `${pet.id}.${k}`);
    // Like the book and wild pets, each companion keeps its finish tier
    // as its one rarity in the collection.
    const mine = SPECIES.filter((s) => s.type === pet.id);
    assert.equal(mine.length, 1, pet.id);
    assert.equal(mine[0].companion, true, pet.id);
    assert.equal(mine[0].companionKey, pet.companionKey, pet.id);
  }
  assert.equal(new Set(COMPANION_PETS.map((p) => p.id)).size, 161);
  assert.equal(new Set(COMPANION_PETS.map((p) => p.name)).size, 161);
});

test('type ids and names stay unique across the whole roster', () => {
  assert.equal(new Set(TYPES.map((t) => t.id)).size, TYPES.length);
  assert.equal(new Set(TYPES.map((t) => t.name)).size, TYPES.length);
  assert.equal(Object.keys(COMPANION_BY_ID).length, 161);
});

test('approved preview models are bundled for the four preview types', () => {
  assert.equal(Object.keys(APPROVED_COMPANION_MODELS).length, 12);
  for (const [key, model] of Object.entries(APPROVED_COMPANION_MODELS)) {
    const pet = companionPetByKey(key);
    assert.ok(pet, `missing pet for ${key}`);
    assert.equal(pet.puffleModel, model);
    const asset = assetsByName.get(model);
    assert.ok(asset, `model not registered: ${model}`);
    assert.ok(existsSync(resolve(publicAssets, asset.file)), `Missing model asset: ${asset.file}`);
  }
  const mastered = COMPANION_BY_ID[MASTERED_DRIPPLE_ID];
  assert.equal(mastered, MASTERED_DRIPPLE_PET);
  assert.equal(mastered.puffleModel, MASTERED_DRIPPLE_MODEL);
  assert.ok(existsSync(resolve(publicAssets, assetsByName.get(MASTERED_DRIPPLE_MODEL).file)));
  // Every non-approved companion follows the game's existing pet pattern:
  // the shared Puffle body wearing its own palette, no dedicated GLB.
  const approvedIds = new Set(Object.keys(APPROVED_COMPANION_MODELS).map((k) => companionPetByKey(k).id));
  for (const pet of COMPANION_PETS) {
    if (!approvedIds.has(pet.id) && pet.id !== MASTERED_DRIPPLE_ID) {
      assert.equal(pet.puffleModel, '', pet.id);
    }
  }
});

test('duet needs a young and fully raised pair of the same key', () => {
  const key = companionKey('dripple', 'classic');
  assert.equal(PUFFLE_GLITCH.canDuet(key, [], {}, []), false);
  assert.equal(PUFFLE_GLITCH.canDuet(key, [key], { [key]: 50 }, []), false);
  assert.equal(PUFFLE_GLITCH.canDuet(key, [key], { [key]: PUFFLE_GLITCH.MAX_FRIENDSHIP }, []), true);
  // Once per puffle: a Mastered key can never duet again.
  assert.equal(PUFFLE_GLITCH.canDuet(key, [key], { [key]: PUFFLE_GLITCH.MAX_FRIENDSHIP }, [key]), false);
  assert.equal(PUFFLE_GLITCH.canDuet('not_a_companion', ['not_a_companion'], { not_a_companion: 100 }, []), false);
  assert.equal(PUFFLE_GLITCH.isYoung(0), true);
  assert.equal(PUFFLE_GLITCH.isYoung(PUFFLE_GLITCH.YOUNG_MAX_FRIENDSHIP), true);
  assert.equal(PUFFLE_GLITCH.isYoung(PUFFLE_GLITCH.YOUNG_MAX_FRIENDSHIP + 1), false);
  assert.equal(isCompanionKey(key), true);
  assert.equal(isCompanionKey('dripple_mastered'), false);
});

test('the static duet masters both and drops bonus coins', () => {
  const save = new Save();
  const key = companionKey('fizzit', 'infinite');
  save.raiseCompanion(key, PUFFLE_GLITCH.MAX_FRIENDSHIP);
  save.bondYoungCompanion(key);
  const coinsBefore = save.data.coins;
  const result = save.performStaticDuet(key);
  assert.ok(result);
  assert.equal(save.isCompanionMastered(key), true);
  assert.equal(result.bonusCoins, PUFFLE_GLITCH.duetBonusCoins());
  assert.equal(result.bonusCoins, 2 * PUFFLE_GLITCH.SPARKLE_BONUS_PER_PUFFLE);
  assert.equal(save.data.coins, coinsBefore + result.bonusCoins);
  // Kind rules: nothing was taken away and nothing was charged.
  assert.ok(save.data.youngCompanions.includes(key));
  assert.equal(save.companionFriendshipPoints(key), PUFFLE_GLITCH.MAX_FRIENDSHIP);
  // And it cannot be Mastered twice.
  assert.equal(save.performStaticDuet(key), null);
  assert.equal(PUFFLE_GLITCH.masteredStamp(key), 'Mastered · Fizzit · Infinite');
});

test('raising is capped and unknown keys are ignored', () => {
  const save = new Save();
  const key = companionKey('paige', 'frozen');
  assert.equal(save.raiseCompanion(key, 250), PUFFLE_GLITCH.MAX_FRIENDSHIP);
  assert.equal(save.companionFriendshipPoints(key), PUFFLE_GLITCH.MAX_FRIENDSHIP);
  assert.equal(save.raiseCompanion('not_a_companion', 10), 0);
  assert.equal(save.bondYoungCompanion('not_a_companion'), false);
  assert.equal(save.bondYoungCompanion(key), true);
  assert.equal(save.bondYoungCompanion(key), false);
});

test('the nest hint is friendly when no pair is ready', () => {
  const hint = PUFFLE_GLITCH.hintFor([], {}, []);
  assert.ok(hint.includes('is humming…'));
  assert.ok(hint.includes('can duet here'));
  const key = companionKey('emburr', 'classic');
  const ready = PUFFLE_GLITCH.hintFor([key], { [key]: PUFFLE_GLITCH.MAX_FRIENDSHIP }, []);
  assert.ok(ready.includes('Static Duet is ready'));
  assert.equal(GLITCH_NEST.kind, 'bonus-room');
});

test('buying bonds a young companion and team XP raises its friendship', () => {
  const save = new Save();
  const key = companionKey('dripple', 'classic');
  const pet = SPECIES.find((s) => s.companionKey === key);
  assert.ok(pet);
  save.data.coins = 1000;
  assert.equal(save.buy('species', pet), true);
  assert.ok(save.data.youngCompanions.includes(key));
  save.addPetXp(pet.id, 75);
  assert.equal(save.companionFriendshipPoints(key), 75);
  save.addPetXp(pet.id, 50);
  assert.equal(save.companionFriendshipPoints(key), PUFFLE_GLITCH.MAX_FRIENDSHIP);
});

test('a Dripple Static Duet unlocks the approved Mastered Dripple', () => {
  const save = new Save();
  const key = companionKey('dripple', 'frozen');
  save.raiseCompanion(key, PUFFLE_GLITCH.MAX_FRIENDSHIP);
  save.bondYoungCompanion(key);
  assert.ok(save.performStaticDuet(key));
  assert.ok(save.data.species.includes(MASTERED_DRIPPLE_ID));
});
