import test from 'node:test';
import assert from 'node:assert/strict';

import { getSpecies, SPECIES, ABILITY_IDS } from '../src/hollow.js';
import { buildCrystalToon, CRYSTAL_TOON_VARIANTS } from '../src/crystal-character.js';
import { buildPet3D } from '../src/pet-3d.js';
import { PET_PUFFLES, PET_3D_PUFFLES, petUnlocked } from '../src/puffle-pets.js';
import {
  LEVEL_TYPES, CRYSTAL_LEVEL_TYPE_IDS, levelTypeForIndex, levelTypeCounts, applyLevelType,
} from '../src/level-types.js';
import { BIOMES } from '../src/catalog.js';
import { Save } from '../src/save.js';

const TOONS = [
  ['special.prismpip', 'Prism Pip', 'pip'],
  ['special.luluquartz', 'Lulu Quartz', 'lulu'],
  ['special.bixbyberyl', 'Bixby Beryl', 'bixby'],
];

function installMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  return () => {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  };
}

test('crystal toon characters are original selectable shop specials', () => {
  assert.deepEqual(CRYSTAL_TOON_VARIANTS, ['pip', 'lulu', 'bixby']);
  for (const [id, name, variant] of TOONS) {
    const species = getSpecies(id);
    assert.equal(species.name, name, id);
    assert.equal(species.crystalToon, variant, id);
    assert.ok(species.personality && species.blurb && species.skill, id);
    assert.ok(ABILITY_IDS.includes(species.ability), id);
    assert.equal(species.magnetised, true, `${id} sparkle magnet`);
    assert.equal(species.currency, 'blossoms', id);
    assert.ok(species.price > 0, id);
    assert.ok(SPECIES.some((s) => s.id === id), `${id} in collection`);
  }
  const ids = SPECIES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'species ids stay unique');
});

test('crystal toon model: faceted body, gloves, shoes, hose limbs, rig', () => {
  const featureSets = new Set();
  for (const [id, , variant] of TOONS) {
    const handle = buildCrystalToon(getSpecies(id));
    assert.equal(handle.crystalToon, variant, id);
    assert.equal(handle.speciesId, id, id);
    for (const feature of ['faceted-crystal-body', 'inner-glow-core', 'gem-shard-crest',
      'vintage-eyes', 'white-gloves', 'oversized-shoes', 'rubber-hose-limbs',
      'ink-outline', 'sparkle-trail']) {
      assert.ok(handle.features.includes(feature), `${id} ${feature}`);
    }
    featureSets.add(handle.features.join('|'));
    let meshes = 0;
    let translucent = 0;
    handle.pivot.traverse((o) => {
      if (!o.isMesh) return;
      meshes += 1;
      if (o.material?.transparent) translucent += 1;
    });
    assert.ok(meshes >= 45, `${id} dimensional (${meshes} meshes)`);
    assert.ok(translucent >= 8, `${id} translucent crystal (${translucent})`);
    // Shared animation rig: blink eyes, swinging paws, stepping feet,
    // nodding crest, spin aura and sparkle orbit.
    assert.equal(handle.rig.eyes.length, 2, id);
    assert.equal(handle.rig.paws.length, 2, id);
    assert.equal(handle.rig.feet.length, 2, id);
    for (const limb of [...handle.rig.paws, ...handle.rig.feet]) {
      assert.ok(limb.userData.rest, `${id} limb rest pose`);
    }
    assert.ok(handle.rig.crest.children.length >= 3, `${id} crest shards`);
    assert.equal(handle.spinAura.visible, false, id);
    assert.ok(handle.orbit.children.length >= 8, `${id} sparkle trail`);
    assert.equal(handle.pivot.userData.keepLook, true, id);
  }
  assert.equal(featureSets.size, 3, 'each crystal toon has its own crest design');
});

test('crystal toon unlock charges gems once and never double-charges', () => {
  const restore = installMemoryStorage();
  try {
    const save = new Save();
    const pip = getSpecies('special.prismpip');
    save.d.blossoms = pip.price - 1;
    assert.equal(save.buy('species', pip), false, 'cannot buy without enough gems');
    assert.equal(save.d.blossoms, pip.price - 1, 'failed buy does not charge');
    save.d.blossoms = pip.price + 50;
    assert.equal(save.buy('species', pip), true, 'buy succeeds');
    assert.equal(save.d.blossoms, 50, 'charged exactly once');
    assert.ok(save.owns('species', pip.id));
    assert.equal(save.d.selectedSpecies, pip.id, 'selected after buying');
    assert.equal(save.buy('species', pip), false, 'second buy refused');
    assert.equal(save.d.blossoms, 50, 'no double charge');
    // Additive save: the id round-trips through persistence.
    save.persist();
    const reloaded = new Save();
    assert.ok(reloaded.owns('species', pip.id), 'ownership survives reload');
  } finally {
    restore();
  }
});

test('crystal puffle pets: three fluffy crystal variants, distinct from Geode Golem', () => {
  const crystalPets = PET_3D_PUFFLES.filter((p) => p.pet3d.startsWith('crystalpuff-'));
  assert.deepEqual(crystalPets.map((p) => p.name), [
    'Amethyst Crystal Puffle', 'Rose Crystal Puffle', 'Aqua Crystal Puffle',
  ]);
  assert.equal(PET_PUFFLES.length + PET_3D_PUFFLES.length, 73, '73 pets total');
  const golem = buildPet3D(getSpecies('geodegolem.common'));
  assert.ok(golem.features.includes('rock-body'));
  const featureSets = new Set();
  for (const pet of crystalPets) {
    assert.equal(pet.pet, true, pet.id);
    assert.ok(pet.personality && pet.blurb && pet.skill, pet.id);
    assert.ok(ABILITY_IDS.includes(pet.ability), pet.id);
    const species = getSpecies(`${pet.id}.common`);
    assert.equal(species.pet3d, pet.pet3d, pet.id);
    assert.deepEqual(species.unlock, pet.unlock, pet.id);
    const handle = buildPet3D(species);
    for (const feature of ['crystal-fluff', 'gem-shards-in-fur', 'inner-glow',
      'faceted-body', 'sparkle-stars', 'spin-aura']) {
      assert.ok(handle.features.includes(feature), `${pet.id} ${feature}`);
    }
    assert.ok(!handle.features.includes('rock-body'), `${pet.id} is fluff, not rock`);
    assert.ok(!handle.features.includes('crystal-crown'), `${pet.id} is not the golem`);
    featureSets.add(handle.features.join('|'));
    // Team-follow + spin-dash rig, like every other pet.
    assert.equal(handle.rig.paws.length, 2, pet.id);
    assert.equal(handle.rig.feet.length, 2, pet.id);
    assert.equal(handle.spinAura.visible, false, pet.id);
  }
  assert.equal(featureSets.size, 3, 'each crystal pet variant is distinct');
  // Unlocks ride the existing economy.
  const byId = Object.fromEntries(crystalPets.map((p) => [p.id, p]));
  assert.equal(petUnlocked(byId.amethystpuff, { levelsCompleted: 84 }), false);
  assert.equal(petUnlocked(byId.amethystpuff, { levelsCompleted: 85 }), true);
  assert.equal(petUnlocked(byId.rosepuff, { coins: 169 }), false);
  assert.equal(petUnlocked(byId.rosepuff, { coins: 170 }), true);
  assert.equal(petUnlocked(byId.aquapuff, { coins: 190 }), true);
});

test('crystal level types dress levels 393-416 in-level, count and ids preserved', () => {
  assert.equal(LEVEL_TYPES.length, 92);
  assert.deepEqual([...CRYSTAL_LEVEL_TYPE_IDS], ['amethyst-hollow', 'prism-peaks', 'geode-garden']);
  assert.equal(BIOMES.length, 752, '752 levels: 432 preserved + 168 Candy expansion + 8 Alien Candy + 144 remaining Candy designs');
  const counts = levelTypeCounts(BIOMES.length);
  for (const id of CRYSTAL_LEVEL_TYPE_IDS) assert.equal(counts[id], 8, id);
  // Earlier worlds keep their type; the crystal worlds follow Popcorn.
  assert.equal(levelTypeForIndex(384).id, 'popcorn-movie-night');
  assert.equal(levelTypeForIndex(392).id, 'amethyst-hollow');
  assert.equal(levelTypeForIndex(400).id, 'prism-peaks');
  assert.equal(levelTypeForIndex(408).id, 'geode-garden');
  assert.equal(levelTypeForIndex(416).id, 'snowy-hills');
  for (const id of CRYSTAL_LEVEL_TYPE_IDS) {
    const type = LEVEL_TYPES.find((t) => t.id === id);
    assert.equal(type.scenery, id, `${id} in-level scenery key`);
    assert.ok(type.look && type.look.track.length === 5, `${id} track dressing`);
    assert.equal(type.rings.length, 6, `${id} ring colours`);
    assert.ok(type.collectible && type.decor && type.blurb, `${id} words`);
  }
  const dressed = applyLevelType(BIOMES[392], 392);
  assert.equal(dressed.levelType, 'amethyst-hollow');
  assert.equal(dressed.name, BIOMES[392].name, 'level keeps its name/id');
  assert.equal(dressed.crystal, '#c6a8ff');
});
