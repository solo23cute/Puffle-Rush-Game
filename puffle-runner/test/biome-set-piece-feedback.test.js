import test from 'node:test';
import assert from 'node:assert/strict';
import { biomeSetPieceFeedbackPose, biomeSetPieceFeedbackStyle } from '../src/biome-set-piece-feedback.js';

const FAMILIES = ['forest', 'ocean', 'crystal', 'galaxy', 'candy', 'cloud'];

test('every biome has a distinct launcher feedback palette and motion profile', () => {
  const styles = FAMILIES.map((family) => biomeSetPieceFeedbackStyle(family));
  assert.equal(new Set(styles.map((style) => style.color)).size, FAMILIES.length);
  assert.equal(new Set(styles.map((style) => style.rate)).size, FAMILIES.length);
});

test('launcher feedback poses stay finite and bounded over long runs', () => {
  for (const family of FAMILIES) {
    for (const time of [0, 0.5, 12, 1200, -4]) {
      const pose = biomeSetPieceFeedbackPose(family, time);
      for (const value of Object.values(pose)) assert.ok(Number.isFinite(value));
      assert.ok(pose.pulse >= 0.7 && pose.pulse <= 1.3);
      assert.ok(Math.abs(pose.bob) <= 0.14);
      assert.ok(pose.spin >= 0 && pose.spin < Math.PI * 2);
      assert.ok(pose.sparkle >= 0 && pose.sparkle <= 1);
    }
  }
});

test('unknown biomes safely use the cloud fallback', () => {
  assert.deepEqual(biomeSetPieceFeedbackStyle('unknown'), biomeSetPieceFeedbackStyle('cloud'));
  assert.deepEqual(biomeSetPieceFeedbackPose('unknown', 4), biomeSetPieceFeedbackPose('cloud', 4));
  assert.ok(Number.isFinite(biomeSetPieceFeedbackPose('forest', NaN).pulse));
});
