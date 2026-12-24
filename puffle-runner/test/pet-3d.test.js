import test from 'node:test';
import assert from 'node:assert/strict';
import { PET_PUFFLES, PET_3D_PUFFLES, petUnlocked } from '../src/puffle-pets.js';
import { TYPES, TYPE_BY_ID, getSpecies, ABILITY_IDS } from '../src/hollow.js';
import { buildPet3D, PET3D_ARCHETYPES } from '../src/pet-3d.js';
import { petSpinPose, advancePetSpin, unwindPetSpin } from '../src/pet-spin.js';

test('3D pet pack: 37 new original pets, unique ids and names', () => {
  assert.equal(PET_3D_PUFFLES.length, 37);
  const ids = new Set(TYPES.map((t) => t.id));
  assert.equal(ids.size, TYPES.length, 'no type id collisions');
  const names = new Set(TYPES.map((t) => t.name));
  assert.equal(names.size, TYPES.length, 'no type name collisions');
  for (const pet of PET_3D_PUFFLES) {
    assert.ok(!PET_PUFFLES.some((p) => p.id === pet.id), pet.id);
    assert.equal(pet.pet, true, pet.id);
    assert.equal(pet.holiday, '3d', pet.id);
    assert.ok(PET3D_ARCHETYPES.includes(pet.pet3d), `${pet.id} archetype ${pet.pet3d}`);
    assert.ok(pet.personality && pet.blurb && pet.skill, pet.id);
    assert.ok(ABILITY_IDS.includes(pet.ability), pet.id);
    assert.ok(['coins', 'levels'].includes(pet.unlock.kind), pet.id);
    assert.ok(pet.unlock.value > 0, pet.id);
    for (const key of ['a', 'b', 'fluff', 'belly', 'cheek', 'iris', 'crystal', 'aura']) {
      assert.match(pet.pal[key], /^#[0-9a-f]{6}$/i, `${pet.id} pal.${key}`);
    }
  }
  // Every archetype is used exactly once: 37 distinct designs.
  assert.equal(new Set(PET_3D_PUFFLES.map((p) => p.pet3d)).size, 37);
});

test('3D pets are real collection types that can follow as teamed pets', () => {
  for (const pet of PET_3D_PUFFLES) {
    assert.equal(TYPE_BY_ID[pet.id], pet);
    assert.ok(TYPES.includes(pet));
    const species = getSpecies(`${pet.id}.common`);
    assert.equal(species.type, pet.id);
    // Species passthrough is what buildPuffle keys the 3D model on.
    assert.equal(species.pet3d, pet.pet3d, pet.id);
    assert.equal(species.pet, true, pet.id);
    assert.equal(species.personality, pet.personality, pet.id);
    assert.deepEqual(species.unlock, pet.unlock, pet.id);
    assert.ok(species.fluff && species.aura, pet.id);
  }
});

test('every 3D pet builds a dimensional model with its own silhouette', () => {
  const featureSets = new Set();
  for (const pet of PET_3D_PUFFLES) {
    const species = getSpecies(`${pet.id}.common`);
    const handle = buildPet3D(species);
    assert.equal(handle.pet3d, pet.pet3d, pet.id);
    assert.equal(handle.speciesId, species.id, pet.id);
    assert.equal(handle.headMark, true, pet.id);
    assert.equal(handle.pivot.userData.keepLook, true, pet.id);
    // Dimensional, not a flat recolour: many shaded meshes, an outline
    // or rock/box body, a highlight, shadow and spin aura.
    let meshes = 0;
    let shadowCasters = 0;
    const materials = new Set();
    handle.pivot.traverse((o) => {
      if (o.isMesh) {
        meshes += 1;
        if (o.castShadow) shadowCasters += 1;
        materials.add(o.material);
      }
    });
    assert.ok(meshes >= 18, `${pet.id} meshes ${meshes}`);
    assert.ok(shadowCasters >= 10, `${pet.id} shadow casters ${shadowCasters}`);
    assert.ok(materials.size >= 6, `${pet.id} materials ${materials.size}`);
    assert.ok(handle.features.includes('highlight'), pet.id);
    assert.ok(handle.features.includes('spin-aura'), pet.id);
    assert.ok(handle.shadow && handle.aura && handle.spinAura, pet.id);
    assert.equal(handle.spinAura.visible, false, pet.id);
    // Distinct silhouette features beyond the shared body/face.
    const silhouette = handle.features.filter(
      (f) => !['highlight', 'spin-aura', 'outline', 'tuft', 'belly'].includes(f));
    assert.ok(silhouette.length >= 2, `${pet.id} silhouette ${silhouette}`);
    featureSets.add(handle.features.slice().sort().join(','));
    // Rig contract animatePuffle drives.
    assert.equal(handle.rig.eyes.length, 2, pet.id);
    assert.equal(handle.rig.paws.length, 2, pet.id);
    assert.equal(handle.rig.feet.length, 2, pet.id);
    for (const limb of [...handle.rig.paws, ...handle.rig.feet]) {
      assert.ok(limb.userData.rest, pet.id);
    }
    assert.ok(handle.rig.crest, pet.id);
    assert.ok(handle.anim && handle.inner && handle.root, pet.id);
  }
  // No two pets share the exact same feature set.
  assert.equal(featureSets.size, PET_3D_PUFFLES.length);
});

test('3D pets spin-dash with the existing pet-spin poses', () => {
  for (const pet of PET_3D_PUFFLES.slice(0, 6)) {
    const handle = buildPet3D(getSpecies(`${pet.id}.common`));
    const idle = petSpinPose({ speed: 0, boost: false, index: 0 });
    assert.equal(idle.spinning, false);
    const pose = petSpinPose({ speed: 9, boost: true, index: 2 });
    assert.equal(pose.spinning, true);
    assert.ok(pose.curl < 1 && pose.drop === 1);
    // The team code rotates root + scales by curl; the model must
    // accept that transform and unwind back upright.
    let angle = 0;
    for (let i = 0; i < 30; i += 1) angle = advancePetSpin(angle, 1 / 60, pose.spinRate);
    handle.root.rotation.x = angle;
    handle.root.scale.setScalar(0.38 * pose.curl);
    for (let i = 0; i < 120 && angle !== 0; i += 1) angle = unwindPetSpin(angle, 1 / 60);
    assert.equal(angle, 0, pet.id);
    handle.root.rotation.x = angle;
    assert.ok(handle.spinAura.children.length >= 3, pet.id);
  }
});

test('3D pet unlocks follow the existing coins/levels economy', () => {
  const byId = Object.fromEntries(PET_3D_PUFFLES.map((p) => [p.id, p]));
  assert.equal(petUnlocked(byId.biscuitdog, { coins: 49 }), false);
  assert.equal(petUnlocked(byId.biscuitdog, { coins: 50 }), true);
  assert.equal(petUnlocked(byId.prismpeacock, { levelsCompleted: 119 }), false);
  assert.equal(petUnlocked(byId.prismpeacock, { levelsCompleted: 120 }), true);
  // A spread of prices, nothing free and nothing absurd.
  const coinPrices = PET_3D_PUFFLES.filter((p) => p.unlock.kind === 'coins').map((p) => p.unlock.value);
  const levelPrices = PET_3D_PUFFLES.filter((p) => p.unlock.kind === 'levels').map((p) => p.unlock.value);
  assert.ok(coinPrices.length >= 20 && levelPrices.length >= 5);
  assert.ok(Math.min(...coinPrices) >= 50 && Math.max(...coinPrices) <= 200);
  assert.ok(Math.min(...levelPrices) >= 40 && Math.max(...levelPrices) <= 150);
});
