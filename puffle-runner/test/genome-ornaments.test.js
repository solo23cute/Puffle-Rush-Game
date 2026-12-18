import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addGenomeOrnaments } from '../src/genome-ornaments.js';

const mutations = ['glow-freckles', 'crystal-crest', 'fin-frills', 'star-markings', 'soft-horns', 'petal-tuft'];

test('every inherited mutation creates visible 3D ornament geometry', () => {
  for (const mutation of mutations) {
    const parent = new THREE.Group();
    const group = addGenomeOrnaments(parent, {
      geneticAccent: '#9beaff',
      genome: { genes: { mutation } },
    });
    assert.ok(group, mutation + ' should create an ornament group');
    assert.equal(group.name, 'puffleGenomeMutation');
    assert.ok(group.children.length > 0, mutation + ' should contain meshes');
    assert.equal(parent.children[0], group);
    assert.ok(group.children.every((part) => part.isMesh && part.userData.noSkin));
  }
});

test('missing and unknown mutations do not add empty decorations', () => {
  const parent = new THREE.Group();
  assert.equal(addGenomeOrnaments(parent, {}), null);
  assert.equal(addGenomeOrnaments(parent, { genome: { genes: { mutation: 'unknown' } } }), null);
  assert.equal(parent.children.length, 0);
});
