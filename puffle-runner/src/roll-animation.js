/** Pure, deterministic pose values shared by the Puffle roll animation. */
export function rollingAnimationPose(t, index = 0) {
  const phase = t * 17.5 + index * Math.PI;
  return {
    bodyScale: 1.045 + Math.sin(t * 21) * 0.018,
    bodyYaw: Math.sin(t * 9) * 0.12,
    limbFlutter: Math.sin(phase) * 0.16,
  };
}
