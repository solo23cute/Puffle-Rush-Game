import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeAtmospherePose } from '../src/biome-atmosphere.js';

test('all biome atmosphere profiles return finite, restrained light multipliers', () => {
  for (const biome of ['crystal', 'ocean', 'volcano', 'forest', 'cosmos', 'candy', 'unknown']) {
    const pose = biomeAtmospherePose(3.25, biome);
    for (const value of Object.values(pose)) {
      assert.ok(Number.isFinite(value));
      assert.ok(value >= 0.9 && value <= 1.1);
    }
  }
});
test('biome families have distinct breathing rhythms', () => {
  const signatures = ['crystal', 'ocean', 'volcano', 'forest', 'cosmos', 'candy']
    .map((biome) => JSON.stringify(biomeAtmospherePose(1.7, biome)));
  assert.equal(new Set(signatures).size, signatures.length);
});
test('aliases share their family rhythm and missing time stays safe', () => {
  assert.deepEqual(biomeAtmospherePose(2, 'reef'), biomeAtmospherePose(2, 'ocean'));
  assert.ok(Object.values(biomeAtmospherePose()).every(Number.isFinite));
});
