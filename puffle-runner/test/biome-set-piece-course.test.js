import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeSetPieceLauncherForBiome } from '../src/biome-set-piece-course.js';

test('every biome family maps to a supported playable launcher', () => {
  const expected = {
    forest: 'catapult',
    ocean: 'cannon',
    crystal: 'cannon',
    galaxy: 'bungee',
    candy: 'catapult',
    cloud: 'bungee',
  };
  for (const [biome, launcher] of Object.entries(expected)) {
    assert.equal(biomeSetPieceLauncherForBiome(biome), launcher);
  }
});

test('named realms resolve through their biome family', () => {
  assert.equal(biomeSetPieceLauncherForBiome('CoralReef'), 'cannon');
  assert.equal(biomeSetPieceLauncherForBiome('LuckyGalaxy'), 'bungee');
  assert.equal(biomeSetPieceLauncherForBiome('MushroomForest'), 'catapult');
  assert.equal(biomeSetPieceLauncherForBiome('unknown-world'), 'bungee');
});
