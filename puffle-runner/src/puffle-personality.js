/**
 * Cosmetic body-language poses for Puffles.
 * These bounded values affect presentation only, never movement or gameplay.
 */
export function pufflePersonalityPose(t, {
  moving = 0,
  airborne = false,
  cheer = -1,
  hurt = 0,
  rolling = false,
  dashing = false,
  spinning = false,
} = {}) {
  const time = Number.isFinite(t) ? t : 0;
  const motion = Number.isFinite(moving) ? Math.max(0, Math.min(1, moving / 8)) : 0;
  const hasCheer = Number.isFinite(cheer) && cheer >= 0;
  const cheerProgress = hasCheer ? Math.max(0, Math.min(1, cheer / 0.8)) : 0;
  const celebration = hasCheer ? 1 - cheerProgress : 0;
  const impact = Number.isFinite(hurt) ? Math.max(0, Math.min(1, hurt / 0.6)) : 0;
  const specialMove = rolling || dashing || spinning;
  const idle = specialMove || airborne ? 0 : 1 - motion;

  // A gentle breathing sway gives a waiting Puffle a little life.
  const idleWave = Math.sin(time * 1.8);
  const happyWave = hasCheer ? Math.sin(cheerProgress * Math.PI) : 0;
  const hurtWave = Math.sin(time * 42);

  return {
    bob: idle * idleWave * 0.012 + celebration * happyWave * 0.035,
    tilt: idle * Math.sin(time * 1.25) * 0.018
      + celebration * Math.sin(time * 16) * 0.045
      + impact * hurtWave * 0.055,
    stretchX: 1 + celebration * 0.025 - impact * 0.018,
    stretchY: 1 + celebration * 0.04 - impact * 0.035,
    stretchZ: 1 + celebration * 0.025 - impact * 0.018,
    crestWiggle: (idle * Math.sin(time * 2.4) * 0.035
      + celebration * Math.sin(time * 19) * 0.16
      + impact * hurtWave * 0.035),
  };
}
