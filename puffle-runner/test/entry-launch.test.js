import test from 'node:test';
import assert from 'node:assert/strict';
import { entryLaunchStyle } from '../src/entry-launch.js';

test('sweet biomes enter on marshmallow and candy bounce rides', () => {
  assert.equal(entryLaunchStyle('candy', 1), 'marshmallow');
  assert.equal(entryLaunchStyle('candy', 2), 'donut');
  assert.equal(entryLaunchStyle('spaghetti', 1), 'marshmallow');
});

test('forest and crystal dimensions use their own signature launch rides', () => {
  assert.equal(entryLaunchStyle('caneforest', 1), 'mushroom');
  assert.equal(entryLaunchStyle('prismhollow', 1), 'horseshoe');
});

test('entry launch selection cycles predictably across stages', () => {
  assert.equal(entryLaunchStyle('caneforest', 4), 'mushroom');
  assert.equal(entryLaunchStyle('unknown-biome', 1), 'marshmallow');
});
