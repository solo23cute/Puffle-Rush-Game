import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { CANDY_CHARACTERS } from '../src/candyCharacters.js';
import { CHARACTER_MODEL_ASSETS, DEFAULT_PUFFLE_MODEL } from '../src/character-model-assets.js';

const publicAssets = resolve(import.meta.dirname, '../public/assets');

test('every GLB character model has a unique runtime key and an existing public asset', () => {
  const all = [DEFAULT_PUFFLE_MODEL, ...CHARACTER_MODEL_ASSETS];
  assert.equal(new Set(all.map((asset) => asset.name)).size, all.length);
  assert.equal(new Set(all.map((asset) => asset.file)).size, all.length);
  for (const asset of all) {
    assert.ok(existsSync(resolve(publicAssets, asset.file)), `Missing model asset: ${asset.file}`);
  }
});

test('every playable Candy character points to a model in the runtime asset manifest', () => {
  const available = new Set(CHARACTER_MODEL_ASSETS.map((asset) => asset.name));
  for (const character of CANDY_CHARACTERS) {
    assert.ok(available.has(character.model), `No runtime model registered for ${character.id}`);
  }
  assert.equal(CANDY_CHARACTERS.length, 16);
});

test('the shared white Puffle body is explicitly registered as the default model', () => {
  assert.equal(DEFAULT_PUFFLE_MODEL.file, 'characters/white_mesh2.glb');
});
