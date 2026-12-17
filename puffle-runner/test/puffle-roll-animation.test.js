import test from 'node:test';
import assert from 'node:assert/strict';
import { rollingAnimationPose } from '../src/roll-animation.js';

test('rolling pose adds a gentle body wobble and plush pulse', () => {
  const a = rollingAnimationPose(0);
  const b = rollingAnimationPose(0.1);
  assert.ok(a.bodyScale > 1 && a.bodyScale < 1.07);
  assert.ok(Number.isFinite(a.bodyYaw));
  assert.ok(Number.isFinite(a.limbFlutter));
  assert.notEqual(a.bodyYaw, b.bodyYaw);
  assert.notEqual(a.bodyScale, b.bodyScale);
});

test('rolling limbs alternate and remain in a restrained range', () => {
  const left = rollingAnimationPose(0.12, 0);
  const right = rollingAnimationPose(0.12, 1);
  assert.ok(Math.abs(left.limbFlutter) <= 0.16);
  assert.ok(Math.abs(right.limbFlutter) <= 0.16);
  assert.ok(Math.abs(left.limbFlutter + right.limbFlutter) < 1e-9);
});
