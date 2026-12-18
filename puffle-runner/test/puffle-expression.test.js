import test from 'node:test';
import assert from 'node:assert/strict';
import { puffleExpressionPose } from '../src/puffle-expression.js';

test('idle Puffle eye movement stays subtle and deterministic', () => {
  const pose = puffleExpressionPose(1.25);
  assert.deepEqual(pose, puffleExpressionPose(1.25));
  assert.ok(Math.abs(pose.gazeX) <= 0.03);
  assert.equal(pose.gazeY, 0);
});

test('rolling gives the eyes a distinct bounded side glance', () => {
  const pose = puffleExpressionPose(0.7, { rolling: true });
  assert.ok(Math.abs(pose.gazeX) <= 0.13);
});

test('airborne and happy reactions lift the gaze while hurt reactions lower it', () => {
  assert.ok(puffleExpressionPose(0, { airborne: true }).gazeY > 0);
  assert.ok(puffleExpressionPose(0, { cheer: 0 }).gazeY > 0);
  assert.ok(puffleExpressionPose(0, { hurt: 0.6 }).gazeY < 0);
});

test('invalid inputs remain finite and gaze stays within safe bounds', () => {
  const pose = puffleExpressionPose(Number.NaN, { moving: Number.NaN, hurt: Number.NaN });
  assert.ok(Number.isFinite(pose.gazeX));
  assert.ok(Number.isFinite(pose.gazeY));
  assert.ok(Math.abs(pose.gazeX) <= 0.1);
  assert.ok(Math.abs(pose.gazeY) <= 0.1);
});

test('pickup and airborne reactions brighten the eyes while hurt narrows them', () => {
  const idle = puffleExpressionPose(0);
  const happy = puffleExpressionPose(0, { cheer: 0 });
  const airborne = puffleExpressionPose(0, { airborne: true });
  const hurt = puffleExpressionPose(0, { hurt: 0.6 });
  assert.ok(happy.eyeOpen > idle.eyeOpen);
  assert.ok(airborne.eyeOpen > idle.eyeOpen);
  assert.ok(hurt.eyeOpen < idle.eyeOpen);
  for (const pose of [idle, happy, airborne, hurt]) {
    assert.ok(pose.eyeOpen >= 0.82 && pose.eyeOpen <= 1.1);
  }
});
