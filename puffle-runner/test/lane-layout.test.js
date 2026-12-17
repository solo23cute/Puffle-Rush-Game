import test from 'node:test';
import { PLAN_COURSES, PLAN_META } from '../src/levels.js';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANE_COUNTS,
  assertLaneCount,
  isSupportedLaneCount,
  isValidLaneIndex,
  laneIndexToOffset,
  laneOffsetToIndex,
  laneIndices,
  laneTrackHalfWidth,
  laneCameraScale,
} from '../src/lane-layout.js';

test('supports three-, five-, seven- and nine-lane layouts', () => {
  assert.deepEqual(SUPPORTED_LANE_COUNTS, [3, 5, 7, 9]);
  assert.equal(isSupportedLaneCount(3), true);
  assert.equal(isSupportedLaneCount(5), true);
  assert.equal(isSupportedLaneCount(7), true);
  assert.equal(isSupportedLaneCount(9), true);
  assert.equal(isSupportedLaneCount(4), false);
  assert.throws(() => assertLaneCount(4), RangeError);
});

test('centers lane offsets symmetrically without changing three-lane coordinates', () => {
  assert.deepEqual(laneIndices(3).map((lane) => laneIndexToOffset(lane, 3, 2.75)), [-2.75, 0, 2.75]);
  assert.deepEqual(laneIndices(5).map((lane) => laneIndexToOffset(lane, 5, 2.75)), [-5.5, -2.75, 0, 2.75, 5.5]);
  assert.deepEqual(laneIndices(7).map((lane) => laneIndexToOffset(lane, 7, 2.75)), [-8.25, -5.5, -2.75, 0, 2.75, 5.5, 8.25]);
  assert.deepEqual(laneIndices(9).map((lane) => laneIndexToOffset(lane, 9, 2.75)), [-11, -8.25, -5.5, -2.75, 0, 2.75, 5.5, 8.25, 11]);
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


test('calculates a safe deck half-width for wider odd-lane courses', () => {
  assert.equal(laneTrackHalfWidth(3, 2.75), 5.375);
  assert.equal(laneTrackHalfWidth(5, 2.75), 8.125);
  assert.equal(laneTrackHalfWidth(7, 2.75), 10.875);
  assert.ok(11.0 >= laneTrackHalfWidth(7, 2.75), 'the seven-lane showcase deck leaves the configured outer shoulder');
  assert.equal(laneTrackHalfWidth(9, 2.75), 13.625);
  assert.ok(14.25 >= laneTrackHalfWidth(9, 2.75), 'the nine-lane deck leaves the configured outer shoulder');
  assert.throws(() => laneTrackHalfWidth(7, 2.75, -1), RangeError);
});


test('Bubblegum Bayou authors valid obstacles across its seven lanes', () => {
  assert.equal(PLAN_META.bubblegumbayou.laneCount, 9);
  const lanes = new Set(PLAN_COURSES.bubblegumbayou.map((item) => item.lane));
  assert.deepEqual([...lanes].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(PLAN_COURSES.bubblegumbayou.every((item) => item.lane >= 0 && item.lane < 9));
});


test('scales camera framing smoothly for wider course layouts', () => {
  assert.equal(laneCameraScale(3), 1);
  assert.ok(laneCameraScale(5) > laneCameraScale(3));
  assert.ok(laneCameraScale(7) > laneCameraScale(5));
  assert.ok(laneCameraScale(9) > laneCameraScale(7));
  assert.ok(laneCameraScale(9) < 1.75);
  assert.throws(() => laneCameraScale(4), RangeError);
});
