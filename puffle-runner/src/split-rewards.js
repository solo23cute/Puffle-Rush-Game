/**
 * Choose which split deck carries the hidden gem trail.
 * Values below one half select the left deck; the rest select the right.
 */
export function splitBonusSide(randomValue) {
  if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) {
    throw new RangeError('Split reward roll must be in the range [0, 1)');
  }
  return randomValue < 0.5 ? -1 : 1;
}
