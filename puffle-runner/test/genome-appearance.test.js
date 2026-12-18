import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGenomeAppearance } from '../src/genome-appearance.js';

const species = {
  id: 'nature.common',
  body: ['#55cc88', '#267755'],
  aura: '#55cc88',
  fluff: '#a5e8bd',
  iris: '#ffffff',
  ability: 'leaf-burst',
};

const genome = {
  version: 1,
  genes: {
    shell: 'crystal-lattice',
    core: 'starlight',
    locomotion: 'elastic-roll',
    senses: 'prism-sense',
    pigment: 'aurora',
    mutation: 'crystal-crest',
  },
  phenotype: { expression: 1 },
};

test('inherited genes create a cosmetic palette without mutating catalog species', () => {
  const dressed = applyGenomeAppearance(species, genome);
  assert.deepEqual(dressed.body, ['#b8f0d0', '#7e8fe0']);
  assert.equal(dressed.aura, '#b8a2ff');
  assert.equal(dressed.fluff, '#9beaff');
  assert.equal(dressed.iris, '#c5a2ff');
  assert.equal(dressed.ability, species.ability);
  assert.equal(species.body[0], '#55cc88');
});

test('player-selected dye and skin palette remain in control of the coat', () => {
  const dyed = applyGenomeAppearance({ ...species, dye: '#ff7eb6', body: ['#ff7eb6', '#b84d7c'] }, genome);
  assert.deepEqual(dyed.body, ['#ff7eb6', '#b84d7c']);
  const skinned = applyGenomeAppearance({ ...species, fromSkin: true, body: ['#123456', '#071a2b'] }, genome);
  assert.deepEqual(skinned.body, ['#123456', '#071a2b']);
  assert.equal(skinned.aura, '#b8a2ff');
});

test('unknown and missing genes safely retain the species palette', () => {
  const unknown = applyGenomeAppearance(species, { genes: { pigment: 'unknown', core: 'unknown' } });
  assert.deepEqual(unknown.body, species.body);
  assert.equal(unknown.aura, species.aura);
  assert.equal(applyGenomeAppearance(species, null), species);
});
