import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_COURSES, PLAN_META, PLAN_OBSTACLES } from '../src/levels.js';

test('every written realm course has a matching route profile', () => {
  const courseIds = Object.keys(PLAN_COURSES);
  assert.ok(courseIds.length >= 10, 'the written course catalog should cover many realms');

  for (const id of courseIds) {
    const events = PLAN_COURSES[id];
    const meta = PLAN_META[id];
    const laneCount = meta?.laneCount || 3;
    assert.ok([3, 5, 7, 9].includes(laneCount), `${id} needs a supported lane count`);
    assert.ok(Array.isArray(events) && events.length >= 18, `${id} needs a substantial course`);
    assert.ok(meta, `${id} needs speed and length metadata`);
    assert.ok(Number.isFinite(meta.speed) && meta.speed > 0, `${id} needs a positive speed`);
    assert.ok(Number.isFinite(meta.length) && meta.length > 0, `${id} needs a positive length`);

    const lanes = new Set();
    const types = new Set();
    let previousDistance = -Infinity;
    const eventsAtDistance = new Map();

    for (const event of events) {
      assert.ok(Number.isFinite(event.s) && event.s >= 0, `${id} has an invalid event distance`);
      assert.ok(event.s >= previousDistance, `${id} events must be sorted by distance`);
      assert.ok(event.s <= meta.length, `${id} has an event beyond its finish distance`);
      assert.ok(Number.isInteger(event.lane) && event.lane >= 0 && event.lane < laneCount, `${id} has an invalid lane`);
      assert.ok(Object.hasOwn(PLAN_OBSTACLES, event.type), `${id} uses an unknown event type: ${event.type}`);
      lanes.add(event.lane);
      types.add(event.type);
      eventsAtDistance.set(event.s, (eventsAtDistance.get(event.s) || 0) + 1);
      previousDistance = event.s;
    }

    assert.equal(lanes.size, laneCount, `${id} should use every authored running lane`);
    assert.ok(types.size >= 3, `${id} should mix at least three obstacle/pickup types`);
    for (const [distance, count] of eventsAtDistance) {
      assert.ok(count <= 2, `${id} blocks all three lanes at ${distance}m`);
    }
  }
});

test('gem fans span every lane in their registered course layout', () => {
  const fans = Object.entries(PLAN_COURSES).flatMap(([realm, events]) =>
    events.filter(({ type }) => type === 'v').map((event) => ({ realm, event })),
  );
  assert.ok(fans.length >= 4, 'several realms should offer the three-lane reward choice');
  assert.equal(PLAN_OBSTACLES.v, 'gem', 'the fan event must use the gem pickup model');
  for (const { realm, event } of fans) {
    assert.ok(event.s > 0, `${realm} fan must be placed after the start`);
    assert.ok(event.lane >= 0 && event.lane < (PLAN_META[realm]?.laneCount || 3), `${realm} fan needs a valid anchor lane`);
  }
});

test('gem-arc routes are spaced clear of same-lane hazards', () => {
  const arcs = Object.entries(PLAN_COURSES).flatMap(([realm, events]) =>
    events.filter(({ type }) => type === 'a').map((event) => ({ realm, events, event })),
  );
  assert.ok(arcs.length >= 4, 'several realms should feature the new jump-reward route');
  assert.equal(PLAN_OBSTACLES.a, 'gem', 'gem arcs must resolve to the gem pickup model');

  for (const { realm, events, event } of arcs) {
    const nearbyHazard = events.find((other) => other.type !== 'g' && other.type !== 'a'
      && other.lane === event.lane && Math.abs(other.s - event.s) <= 10);
    assert.equal(nearbyHazard, undefined, `${realm} gem arc overlaps a same-lane hazard`);
  }
});

test('written realm courses do not all reuse the same event sequence', () => {
  const signatures = Object.values(PLAN_COURSES).map((events) =>
    events.map(({ s, lane, type }) => `${s}:${lane}:${type}`).join('|'),
  );
  assert.equal(new Set(signatures).size, signatures.length, 'each realm should have its own written course');
});

test('Prism Hollow has a longer secret challenge with repeated high-value jump arcs', () => {
  const events = PLAN_COURSES.prismhollow;
  assert.ok(events.length >= 30, 'Prism Hollow should feel like a full bonus realm');
  assert.equal(PLAN_META.prismhollow.laneCount || 3, 3, 'the secret realm keeps its readable three-lane layout');
  assert.equal(PLAN_META.prismhollow.length, 760, 'the challenge route should fit its authored finish distance');
  const signatureTypes = new Set(events.map(({ type }) => type));
  assert.ok(signatureTypes.has('q'), 'the secret route should include a crystal gate');
  assert.ok(signatureTypes.has('r'), 'the secret route should include jagged crystal hazards');
  assert.ok(signatureTypes.has('t'), 'the secret route should include a shifting crystal platform');
  assert.equal(PLAN_OBSTACLES.q, 'prismGate');
  assert.equal(PLAN_OBSTACLES.r, 'shardCluster');
  assert.equal(PLAN_OBSTACLES.t, 'shiftingPlatform');
  const arcs = events.filter(({ type }) => type === 'a');
  assert.ok(arcs.length >= 3, 'the prism route should offer several elevated gem-arc challenges');
  assert.ok(arcs.every(({ lane }) => lane >= 0 && lane < 3), 'every prism arc must stay on a playable lane');
});

test('Prism Hollow crystal gauntlets leave a clear lane and reward a route change', () => {
  const events = PLAN_COURSES.prismhollow;
  const hazards = new Set(['q', 'r', 't']);
  for (const distance of [302, 410]) {
    const row = events.filter(({ s }) => s === distance);
    assert.equal(row.length, 2, `the ${distance}m gauntlet should use two lanes`);
    assert.ok(row.every(({ type }) => hazards.has(type)), 'both blocked lanes should use crystal hazards');
    const blocked = new Set(row.map(({ lane }) => lane));
    const safeLane = [0, 1, 2].find((lane) => !blocked.has(lane));
    assert.notEqual(safeLane, undefined, 'each gauntlet must preserve one open lane');
    const reward = events.find(({ s, lane, type }) => s === distance + 10 && lane === safeLane && type === 'g');
    assert.ok(reward, 'the open lane should lead into a gem reward');
  }
});
