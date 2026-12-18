/** Pure, deterministic pose values shared by the Puffle roll animation. */
export function movementAnimationPose(t, { dashing = false, spinning = false, bounce = 0 } = {}) {
  const dashPulse = dashing ? 0.5 + 0.5 * Math.sin(t * 34) : 0;
  return {
    dashStretch: dashing ? 1.035 + dashPulse * 0.025 : 1,
    dashLean: dashing ? -0.12 - dashPulse * 0.035 : 0,
    spinWobble: spinning ? Math.sin(t * 24) * 0.13 : 0,
    spinRotation: spinning ? t * 38 : 0,
    spinCurl: spinning ? 0.94 + Math.sin(t * 36) * 0.018 : 1,
    spinPulse: spinning ? 1 + Math.sin(t * 36) * 0.045 : 1,
    bounceStretch: 1 + Math.max(0, Math.min(1, bounce)) * 0.055,
    bounceSquash: 1 - Math.max(0, Math.min(1, bounce)) * 0.035,
  };
}

export function rollingAnimationPose(t, index = 0) {
  const phase = t * 17.5 + index * Math.PI;
  return {
    bodyScale: 1.045 + Math.sin(t * 21) * 0.018,
    bodyYaw: Math.sin(t * 9) * 0.12,
    limbFlutter: Math.sin(phase) * 0.16,
  };
}


/**
 * Cosmetic rolling personality inherited from an egg. These poses change
 * animation only; they never alter speed, collision, jump height or abilities.
 */
export function genomeRollingAnimationPose(t, locomotion = 'elastic-roll', index = 0) {
  const base = rollingAnimationPose(t, index);
  const phase = t * 17.5 + index * Math.PI;
  switch (locomotion) {
    case 'glide-roll':
      return { ...base, bodyScale: 1.015 + Math.sin(t * 12) * 0.008, bodyYaw: Math.sin(t * 5) * 0.045, limbFlutter: Math.sin(phase * 0.55) * 0.07 };
    case 'tide-roll':
      return { ...base, bodyScale: 1.04 + Math.sin(t * 7) * 0.025, bodyYaw: Math.sin(t * 6.5) * 0.19, limbFlutter: Math.sin(phase * 0.72) * 0.2 };
    case 'phase-roll':
      return { ...base, bodyScale: 1.025 + Math.sin(t * 25) * 0.012, bodyYaw: Math.sin(t * 13) * 0.075, limbFlutter: Math.sin(phase * 1.35) * 0.12 };
    case 'spring-roll':
      return { ...base, bodyScale: 1.055 + Math.max(0, Math.sin(t * 10)) * 0.035, bodyYaw: Math.sin(t * 8) * 0.1, limbFlutter: Math.sin(phase * 1.15) * 0.22 };
    case 'elastic-roll':
    default:
      return { ...base, bodyScale: 1.045 + Math.sin(t * 21) * 0.025, bodyYaw: Math.sin(t * 9) * 0.14, limbFlutter: Math.sin(phase) * 0.19 };
  }
}
