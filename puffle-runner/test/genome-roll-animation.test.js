import test from 'node:test';
import assert from 'node:assert/strict';
import { genomeRollingAnimationPose } from '../src/roll-animation.js';

test('all inherited locomotion alleles produce finite rolling poses', () => {
  for (const gene of ['elastic-roll', 'glide-roll', 'tide-roll', 'phase-roll', 'spring-roll']) {
    const pose = genomeRollingAnimationPose(1.25, gene);
    for (const value of Object.values(pose)) assert.ok(Number.isFinite(value), gene);
  }
});

test('each locomotion allele has a stable, distinct animation profile', () => {
  const genes = ['elastic-roll', 'glide-roll', 'tide-roll', 'phase-roll', 'spring-roll'];
  const signatures = genes.map((gene) => {
    const pose = genomeRollingAnimationPose(0.73, gene);
    return [pose.bodyScale, pose.bodyYaw, pose.limbFlutter].map((n) => n.toFixed(5)).join(':');
  });
  assert.equal(new Set(signatures).size, genes.length);
});

test('unknown and missing locomotion genes safely use elastic rolling', () => {
  assert.deepEqual(genomeRollingAnimationPose(0.8, 'unknown'), genomeRollingAnimationPose(0.8, 'elastic-roll'));
  assert.deepEqual(genomeRollingAnimationPose(0.8), genomeRollingAnimationPose(0.8, 'elastic-roll'));
});

test('limb pose is deterministic for a given time and limb index', () => {
  assert.deepEqual(genomeRollingAnimationPose(2.1, 'tide-roll', 1), genomeRollingAnimationPose(2.1, 'tide-roll', 1));
  assert.notDeepEqual(genomeRollingAnimationPose(2.1, 'tide-roll', 0), genomeRollingAnimationPose(2.1, 'tide-roll', 1));
});
