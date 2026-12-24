import { test } from 'node:test';
import assert from 'node:assert/strict';
import { petSpinPose, advancePetSpin, unwindPetSpin } from '../src/pet-spin.js';

test('pets hover (no spin) when the run is still', () => {
  const pose = petSpinPose({ speed: 0 });
  assert.equal(pose.spinning, false);
  assert.equal(pose.spinRate, 0);
  assert.equal(pose.drop, 0);
});

test('pets curl into a spin ball once the run is moving', () => {
  const pose = petSpinPose({ speed: 12 });
  assert.equal(pose.spinning, true);
  assert.ok(pose.spinRate > 20);
  assert.ok(pose.curl < 1);
  assert.equal(pose.drop, 1);
  assert.ok(pose.trailEvery > 0);
});

test('boost spin-dash is faster with a denser trail, even from slow pace', () => {
  const cruise = petSpinPose({ speed: 12 });
  const boost = petSpinPose({ speed: 12, boost: true });
  assert.ok(boost.spinRate > cruise.spinRate);
  assert.ok(boost.trailEvery < cruise.trailEvery);
  assert.equal(petSpinPose({ speed: 0, boost: true }).spinning, true);
});

test('airborne pets keep spinning but stay up with the player', () => {
  const pose = petSpinPose({ speed: 12, airborne: true });
  assert.equal(pose.spinning, true);
  assert.ok(pose.drop < 1);
});

test('spin angle advances and wraps; unwind eases back upright', () => {
  assert.ok(advancePetSpin(0, 0.1, 20) > 0);
  assert.ok(advancePetSpin(6, 1, 20) < Math.PI * 2);
  let angle = 2.5;
  for (let i = 0; i < 200; i++) angle = unwindPetSpin(angle, 1 / 60);
  assert.equal(angle, 0);
});
