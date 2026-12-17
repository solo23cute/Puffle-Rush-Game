/**
 * Pick the next structural event for Rolling Rush.
 *
 * A branch has priority when both milestones are reached together, so the
 * route always offers its left/right deck choice before starting a turn.
 */
export function nextRollingRouteEvent(distance, nextBranchAt, nextTurnAt) {
  if (![distance, nextBranchAt, nextTurnAt].every(Number.isFinite)) {
    throw new RangeError('Rolling route distances must be finite numbers');
  }
  if (distance >= nextBranchAt) return 'branch';
  if (distance >= nextTurnAt) return 'turn';
  return null;
}
