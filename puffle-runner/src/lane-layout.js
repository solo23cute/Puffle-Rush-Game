/**
 * Shared lane-layout math for straight and branching Puffle Rush courses.
 *
 * Course data uses zero-based lane indices (0..laneCount-1). World-space
 * movement uses centered offsets (-2..2 for five lanes, -1..1 for three).
 * Keeping that conversion in one place prevents controls, spawns and
 * collision code from quietly disagreeing about what a lane number means.
 */
export const SUPPORTED_LANE_COUNTS = Object.freeze([3, 5]);

export function isSupportedLaneCount(laneCount) {
  return SUPPORTED_LANE_COUNTS.includes(laneCount);
}

export function assertLaneCount(laneCount) {
  if (!isSupportedLaneCount(laneCount)) {
    throw new RangeError(`Lane count must be one of: ${SUPPORTED_LANE_COUNTS.join(', ')}`);
  }
  return laneCount;
}

export function isValidLaneIndex(laneIndex, laneCount) {
  return Number.isInteger(laneIndex)
    && Number.isInteger(laneCount)
    && laneCount > 0
    && laneIndex >= 0
    && laneIndex < laneCount;
}

export function laneIndexToOffset(laneIndex, laneCount, laneWidth) {
  assertLaneCount(laneCount);
  if (!isValidLaneIndex(laneIndex, laneCount)) {
    throw new RangeError(`Lane index ${laneIndex} is outside a ${laneCount}-lane course`);
  }
  if (!Number.isFinite(laneWidth) || laneWidth <= 0) {
    throw new RangeError('Lane width must be a positive finite number');
  }
  return (laneIndex - (laneCount - 1) / 2) * laneWidth;
}

export function laneOffsetToIndex(offset, laneCount, laneWidth) {
  assertLaneCount(laneCount);
  if (!Number.isFinite(offset)) throw new RangeError('Lane offset must be finite');
  if (!Number.isFinite(laneWidth) || laneWidth <= 0) {
    throw new RangeError('Lane width must be a positive finite number');
  }
  const index = Math.round(offset / laneWidth + (laneCount - 1) / 2);
  return Math.max(0, Math.min(laneCount - 1, index));
}

export function laneIndices(laneCount) {
  assertLaneCount(laneCount);
  return Array.from({ length: laneCount }, (_, index) => index);
}
