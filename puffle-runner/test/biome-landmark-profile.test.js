import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeLandmarkProfileForBiome } from '../src/biome-landmark-profile.js';

test('signature realms receive recognizable landmark motifs', () => {
  assert.equal(biomeLandmarkProfileForBiome('rosereef').motif, 'bloom');
  assert.equal(biomeLandmarkProfileForBiome('lemonlane').motif, 'fruit');
  assert.equal(biomeLandmarkProfileForBiome('frostfern').motif, 'fern');
  assert.equal(biomeLandmarkProfileForBiome('pearlpier').motif, 'pearl');
  assert.equal(biomeLandmarkProfileForBiome('starglitter').motif, 'star');
  assert.equal(biomeLandmarkProfileForBiome('cuddlecloud').motif, 'cloud');
  assert.equal(biomeLandmarkProfileForBiome('bubblegumBayou').motif, 'bubble');
  assert.equal(biomeLandmarkProfileForBiome('neonNectar').motif, 'honeycomb');
  assert.equal(biomeLandmarkProfileForBiome('opalTundra').motif, 'aurora');
  assert.equal(biomeLandmarkProfileForBiome('cinnamonSpire').motif, 'cinnamon');
});

test('landmark profiles are fresh values with bounded detail counts', () => {
  const a = biomeLandmarkProfileForBiome('creamrainbow');
  const b = biomeLandmarkProfileForBiome('creamrainbow');
  assert.deepEqual(a, b);
  assert.notEqual(a, b);
  for (const profile of [a, biomeLandmarkProfileForBiome('woolcosmos'), biomeLandmarkProfileForBiome('unknown')]) {
    assert.ok(profile.count >= 4 && profile.count <= 8);
    assert.ok(profile.height >= 3.5 && profile.height <= 4.5);
    assert.ok(profile.radius >= 0.6 && profile.radius <= 1.1);
  }
});

test('unknown realms use a safe prism landmark fallback', () => {
  assert.deepEqual(biomeLandmarkProfileForBiome('not-a-realm'), {
    motif: 'prism', height: 4.1, radius: 0.82, count: 5,
  });
});

test('all ten Volcano Worlds receive their own authored 3D landmark motif', () => {
  const expected = {
    infernorush: 'eruption', crystalvolcano: 'crystalCrown', blueflamecavern: 'blueFlame',
    toxicmagma: 'toxicVent', shadowvolcano: 'riftArch', frozenvolcano: 'glacierCrown',
    rainbowmagma: 'prismArc', thundervolcano: 'stormspire',
    ancientlavatemple: 'templePillar', cosmicvolcano: 'orbitHalo',
  };
  for (const [id, motif] of Object.entries(expected)) {
    assert.equal(biomeLandmarkProfileForBiome(id).motif, motif, id);
  }
});
