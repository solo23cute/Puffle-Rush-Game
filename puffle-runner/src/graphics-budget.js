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


/**
 * Throttle expensive scene rendering on constrained phones while leaving the
 * fixed-step game simulation running at its normal update rate.
 * Returns zero when the browser's normal display refresh should be used.
 */
export function graphicsFrameIntervalMs({
  isMobile = false,
  deviceMemory,
  hardwareConcurrency,
} = {}) {
  if (!isMobile) return 0;
  const lowMemory = Number.isFinite(deviceMemory) && deviceMemory > 0 && deviceMemory <= 3;
  const fewCores = Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0 && hardwareConcurrency <= 4;
  return lowMemory || fewCores ? 1000 / 30 : 0;
}


/**
 * Bound the particle pool on lower-resource devices. The pool size controls
 * both per-tick CPU simulation work and the GPU point buffer size.
 */
export function graphicsParticleBudget({
  isMobile = false,
  deviceMemory,
  hardwareConcurrency,
} = {}) {
  const memoryKnown = Number.isFinite(deviceMemory) && deviceMemory > 0;
  const coresKnown = Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0;
  const veryLowMemory = memoryKnown && deviceMemory <= 2;
  const veryFewCores = coresKnown && hardwareConcurrency <= 2;
  const lowMemory = memoryKnown && deviceMemory <= 3;
  const fewCores = coresKnown && hardwareConcurrency <= 4;

  if (veryLowMemory || veryFewCores) return 360;
  if (isMobile && (lowMemory || fewCores)) return 600;
  if (isMobile) return 900;
  return 1200;
}
