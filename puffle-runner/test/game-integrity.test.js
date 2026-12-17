import test from 'node:test';
import assert from 'node:assert/strict';

import { BIOMES, SPECIES } from '../src/catalog.js';
import { PLAN_COURSES, PLAN_META, PLAN_OBSTACLES } from '../src/levels.js';
import { STAGES } from '../src/stages.js';

const uniqueIds = (items, label) => {
  const ids = items.map((item) => item.id);
  assert.ok(ids.every(Boolean), `${label} entries must all have an id`);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.equal(new Set(ids).size, ids.length, `${label} ids must be unique; duplicates: ${[...new Set(duplicates)].join(', ')}`);
};

test('realm catalog has unique, named entries', () => {
  uniqueIds(BIOMES, 'Biome');
  assert.ok(BIOMES.every((biome) => typeof biome.name === 'string' && biome.name.trim()));
});

test('Puffle species catalog has unique, named entries', () => {
  uniqueIds(SPECIES, 'Species');
  assert.ok(SPECIES.every((species) => typeof species.name === 'string' && species.name.trim()));
});

test('stage definitions have unique keys and valid run tuning', () => {
  const keys = STAGES.map((stage) => stage.key);
  assert.ok(keys.every(Boolean), 'Every stage must have a key');
  assert.equal(new Set(keys).size, keys.length, 'Stage keys must be unique');
  for (const stage of STAGES) {
    assert.ok(Number.isFinite(stage.speed) && stage.speed > 0, `${stage.key} needs a positive speed`);
    assert.ok(Number.isFinite(stage.length) && stage.length > 0, `${stage.key} needs a positive length`);
    assert.ok(Number.isFinite(stage.gravity) && stage.gravity < 0, `${stage.key} needs downward gravity`);
    assert.ok(Number.isFinite(stage.jumpForce) && stage.jumpForce > 0, `${stage.key} needs a positive jump force`);
  }
});

test('written courses contain valid, ordered, playable lane events', () => {
  const validTypes = new Set(Object.keys(PLAN_OBSTACLES));
  const blockingTypes = new Set(['h', 'c', 'd', 'p']);

  assert.deepEqual(
    Object.keys(PLAN_META).sort(),
    Object.keys(PLAN_COURSES).sort(),
    'Every written course must have matching level metadata'
  );

  for (const [courseId, events] of Object.entries(PLAN_COURSES)) {
    assert.ok(events.length > 0, `${courseId} must not be empty`);
    let previousDistance = -Infinity;
    const byDistance = new Map();

    for (const event of events) {
      assert.ok(Number.isFinite(event.s) && event.s >= 0, `${courseId} has an invalid distance`);
      assert.ok(Number.isInteger(event.lane) && event.lane >= 0 && event.lane <= 2, `${courseId} has an invalid lane`);
      assert.ok(validTypes.has(event.type), `${courseId} has unknown event type ${event.type}`);
      assert.ok(event.s >= previousDistance, `${courseId} events must be sorted by distance`);
      previousDistance = event.s;

      const laneKey = `${event.s}:${event.lane}`;
      assert.ok(!byDistance.has(laneKey), `${courseId} repeats lane ${event.lane} at ${event.s}m`);
      byDistance.set(laneKey, event.type);
    }

    const blockedByDistance = new Map();
    for (const event of events) {
      if (!blockingTypes.has(event.type)) continue;
      const blocked = blockedByDistance.get(event.s) || new Set();
      blocked.add(event.lane);
      blockedByDistance.set(event.s, blocked);
    }
    for (const [distance, blocked] of blockedByDistance) {
      assert.ok(blocked.size < 3, `${courseId} blocks all three lanes at ${distance}m`);
    }
  }
});
