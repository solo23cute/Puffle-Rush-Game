/**
 * Small cosmetic eye movements that make Puffles react to what they are doing.
 * Values are bounded and never affect movement, collision, or gameplay stats.
 */
export function puffleExpressionPose(t, {
  moving = 0,
  airborne = false,
  cheer = -1,
  hurt = 0,
  rolling = false,
} = {}) {
  const safeTime = Number.isFinite(t) ? t : 0;
  const motion = Number.isFinite(moving) ? Math.max(0, Math.min(1, moving / 8)) : 0;
  const excitement = cheer >= 0 ? Math.max(0, 1 - cheer / 0.8) : 0;
  const impact = Number.isFinite(hurt) ? Math.max(0, Math.min(1, hurt / 0.6)) : 0;
  const gazeX = rolling
    ? Math.sin(safeTime * 6.5) * 0.13
    : Math.sin(safeTime * 1.7) * 0.025 + motion * 0.045;
  const gazeY = Math.max(-0.1, Math.min(0.1,
    (airborne ? 0.055 : 0) + excitement * 0.055 - impact * 0.075
  ));
  // Pickups make the eyes brighten; hurt briefly narrows them. The change is
  // gentle enough to read as expression rather than a blink or eye pop.
  const eyeOpen = Math.max(0.82, Math.min(1.1,
    1 + excitement * 0.1 + (airborne ? 0.035 : 0) - impact * 0.18
  ));
  return { gazeX, gazeY, eyeOpen };
}
