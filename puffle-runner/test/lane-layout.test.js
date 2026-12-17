import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANE_COUNTS,
  assertLaneCount,
  isSupportedLaneCount,
  isValidLaneIndex,
  laneIndexToOffset,
  laneOffsetToIndex,
  laneIndices,
} from '../src/lane-layout.js';

test('supports the existing three-lane layout and the planned five-lane layout', () => {
  assert.deepEqual(SUPPORTED_LANE_COUNTS, [3, 5]);
  assert.equal(isSupportedLaneCount(3), true);
  assert.equal(isSupportedLaneCount(5), true);
  assert.equal(isSupportedLaneCount(4), false);
  assert.throws(() => assertLaneCount(4), RangeError);
});

test('centers lane offsets symmetrically without changing three-lane coordinates', () => {
  assert.deepEqual(laneIndices(3).map((lane) => laneIndexToOffset(lane, 3, 2.75)), [-2.75, 0, 2.75]);
  assert.deepEqual(laneIndices(5).map((lane) => laneIndexToOffset(lane, 5, 2.75)), [-5.5, -2.75, 0, 2.75, 5.5]);
});

test('lane index and world offset conversions round-trip for every supported lane', () => {
  for (const count of SUPPORTED_LANE_COUNTS) {
    for (const lane of laneIndices(count)) {
      const offset = laneIndexToOffset(lane, count, 2.75);
      assert.equal(laneOffsetToIndex(offset, count, 2.75), lane);
    }
  }
});

test('rejects invalid lane indices and invalid lane widths', () => {
  assert.equal(isValidLaneIndex(-1, 5), false);
  assert.equal(isValidLaneIndex(5, 5), false);
  assert.equal(isValidLaneIndex(2, 5), true);
  assert.throws(() => laneIndexToOffset(5, 5, 2.75), RangeError);
  assert.throws(() => laneIndexToOffset(0, 3, 0), RangeError);
  assert.throws(() => laneOffsetToIndex(NaN, 3, 2.75), RangeError);
});
