/** Smooth, bounded progress for a short visual transition between realm palettes. */
export function biomeTransitionProgress(elapsed = 0, duration = 2.4) {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 2.4;
  const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
  const t = Math.max(0, Math.min(1, safeElapsed / safeDuration));
  return t * t * (3 - 2 * t);
}
