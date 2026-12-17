/**
 * Choose a conservative WebGL pixel-ratio ceiling for constrained devices.
 * Missing browser capability hints fall back to the existing quality limits.
 */
export function graphicsPixelRatioCap({
  isMobile = false,
  deviceMemory,
  hardwareConcurrency,
} = {}) {
  const baseline = isMobile ? 1.5 : 2;
  const memoryKnown = Number.isFinite(deviceMemory) && deviceMemory > 0;
  const coresKnown = Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0;
  const lowMemory = memoryKnown && deviceMemory <= 3;
  const fewCores = coresKnown && hardwareConcurrency <= 4;
  const veryLowMemory = memoryKnown && deviceMemory <= 2;
  const veryFewCores = coresKnown && hardwareConcurrency <= 2;

  if (veryLowMemory || veryFewCores) return Math.min(baseline, 0.9);
  if (lowMemory || fewCores) return Math.min(baseline, isMobile ? 1.15 : 1.5);
  return baseline;
}
