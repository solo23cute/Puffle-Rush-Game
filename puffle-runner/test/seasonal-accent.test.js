import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonalAccentForBiome } from '../src/seasonal-accent.js';

test('seasonal ornaments use biome-appropriate palettes', () => {
  assert.equal(seasonalAccentForBiome('FrostyGlacier'), 'winter');
  assert.equal(seasonalAccentForBiome('AutumnMaple'), 'autumn');
  assert.equal(seasonalAccentForBiome('PalmieBeach'), 'summer');
  assert.equal(seasonalAccentForBiome('PrismHollow'), 'spring');
});

test('seasonal palette selection is deterministic', () => {
  assert.equal(seasonalAccentForBiome('winterwonderland'), seasonalAccentForBiome('winterwonderland'));
  assert.equal(seasonalAccentForBiome(''), 'spring');
});
