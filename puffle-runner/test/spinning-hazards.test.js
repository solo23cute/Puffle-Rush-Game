import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_COURSES, PLAN_OBSTACLES } from '../src/levels.js';

test('Prism Hollow includes readable spinning candy hazards', () => {
  const spinners = PLAN_COURSES.prismhollow.filter((item) => item.type === 'w');
  assert.equal(PLAN_OBSTACLES.w, 'candySpinner');
  assert.equal(spinners.length, 3);
  assert.deepEqual(spinners.map(({ s }) => s), [156, 346, 620]);
  assert.ok(spinners.every(({ lane }) => Number.isInteger(lane) && lane >= 0 && lane <= 2));
});
