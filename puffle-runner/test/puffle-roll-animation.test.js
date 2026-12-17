import test from 'node:test';
import assert from 'node:assert/strict';
import { movementAnimationPose, rollingAnimationPose } from '../src/roll-animation.js';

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


test('dash pose stretches forward and pulses without non-finite values', () => {
  const pose = movementAnimationPose(0.2, { dashing: true });
  assert.ok(pose.dashStretch > 1);
  assert.ok(pose.dashLean < 0);
  assert.ok(Number.isFinite(pose.dashStretch));
});

test('spin pose adds a restrained wobble and bounce stays bounded', () => {
  const a = movementAnimationPose(0.1, { spinning: true, bounce: 0.5 });
  const b = movementAnimationPose(0.2, { spinning: true, bounce: 1 });
  assert.ok(Math.abs(a.spinWobble) <= 0.13);
  assert.ok(a.bounceStretch > 1 && a.bounceStretch < 1.06);
  assert.ok(a.bounceSquash < 1 && a.bounceSquash > 0.96);
  assert.notEqual(a.spinWobble, b.spinWobble);
  assert.equal(movementAnimationPose(0, { bounce: 4 }).bounceStretch, 1.055);
});

test('high-speed spin curls the Puffle and drives a fast full rotation', () => {
  const pose = movementAnimationPose(0.25, { spinning: true });
  assert.ok(pose.spinRotation > 0);
  assert.ok(pose.spinCurl > 0.92 && pose.spinCurl < 0.97);
  assert.ok(pose.spinPulse > 0.95 && pose.spinPulse < 1.05);
  assert.equal(movementAnimationPose(0.25).spinRotation, 0);
});
