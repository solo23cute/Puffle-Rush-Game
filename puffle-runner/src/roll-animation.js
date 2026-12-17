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
