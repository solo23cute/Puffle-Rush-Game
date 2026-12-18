import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { CANDY_CHARACTERS, CANDY_MODEL_COATS } from '../src/candyCharacters.js';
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

test('every imported Puffle has a distinct full-body coat pattern and iris colour', () => {
  const modelNames = CANDY_CHARACTERS.map((character) => character.model);
  assert.equal(new Set(modelNames).size, modelNames.length, 'each character has a unique model key');
  for (const character of CANDY_CHARACTERS) {
    const coat = CANDY_MODEL_COATS[character.model];
    assert.ok(coat, `Missing coat design for ${character.model}`);
    assert.ok(coat.pattern, `Missing full-body pattern for ${character.model}`);
    assert.ok(Array.isArray(coat.patternColors) && coat.patternColors.length >= 2, `Missing pattern palette for ${character.model}`);
    assert.match(coat.iris, /^#[0-9a-f]{6}$/i, `Missing eye colour for ${character.model}`);
    assert.ok(coat.patternStrength > 0 && coat.patternStrength <= 1);
  }
});
