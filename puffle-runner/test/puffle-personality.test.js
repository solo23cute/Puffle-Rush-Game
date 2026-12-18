import test from 'node:test';
import assert from 'node:assert/strict';
import { pufflePersonalityPose } from '../src/puffle-personality.js';

test('idle body language is subtle, repeatable and bounded', () => {
  const first = pufflePersonalityPose(1.4);
  assert.deepEqual(first, pufflePersonalityPose(1.4));
  assert.ok(Math.abs(first.bob) <= 0.012);
  assert.ok(Math.abs(first.tilt) <= 0.018);
  assert.ok(Math.abs(first.crestWiggle) <= 0.035);
});

test('pickup celebration adds a visible happy bounce and crest wag', () => {
  const idle = pufflePersonalityPose(0.2);
  const happy = pufflePersonalityPose(0.2, { cheer: 0.2 });
  assert.ok(happy.bob > idle.bob);
  assert.ok(happy.stretchY > 1);
  assert.ok(Math.abs(happy.crestWiggle) > Math.abs(idle.crestWiggle));
});

test('hurt reaction adds a quick recoil and gentle squash', () => {
  const idle = pufflePersonalityPose(0.4);
  const hurt = pufflePersonalityPose(0.4, { hurt: 0.6 });
  assert.notEqual(hurt.tilt, idle.tilt);
  assert.ok(hurt.stretchY < 1);
  assert.ok(hurt.stretchX < 1);
});

test('running, airborne and special moves suppress idle-only sway', () => {
  const idle = pufflePersonalityPose(1.1);
  const running = pufflePersonalityPose(1.1, { moving: 8 });
  const airborne = pufflePersonalityPose(1.1, { airborne: true });
  const rolling = pufflePersonalityPose(1.1, { rolling: true });
  assert.notEqual(idle.bob, running.bob);
  assert.equal(airborne.bob, 0);
  assert.equal(rolling.bob, 0);
});

test('invalid inputs always produce finite, bounded cosmetic values', () => {
  const pose = pufflePersonalityPose(Number.NaN, {
    moving: Number.NaN, cheer: Number.NaN, hurt: Number.NaN,
  });
  for (const value of Object.values(pose)) assert.ok(Number.isFinite(value));
  assert.ok(pose.stretchX >= 0.9 && pose.stretchX <= 1.1);
  assert.ok(pose.stretchY >= 0.9 && pose.stretchY <= 1.1);
  assert.ok(pose.stretchZ >= 0.9 && pose.stretchZ <= 1.1);
});
