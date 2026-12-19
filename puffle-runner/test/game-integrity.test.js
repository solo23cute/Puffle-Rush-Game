import test from 'node:test';
import assert from 'node:assert/strict';

import { BIOMES, SPECIES } from '../src/catalog.js';
import { PLAN_COURSES, PLAN_META, PLAN_OBSTACLES } from '../src/levels.js';
import { STAGES } from '../src/stages.js';
import { PASTEL_WASH_REALM_IDS, usesPastelWash } from '../src/biome-style.js';
import { Save, realmUnlockPrice } from '../src/save.js';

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
    const laneCount = PLAN_META[courseId]?.laneCount || 3;
    let previousDistance = -Infinity;
    const byDistance = new Map();

    for (const event of events) {
      assert.ok(Number.isFinite(event.s) && event.s >= 0, `${courseId} has an invalid distance`);
      assert.ok(Number.isInteger(event.lane) && event.lane >= 0 && event.lane < laneCount, `${courseId} has an invalid lane`);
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


function installMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  return () => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  };
}

test('save loading preserves player progress and writes a backup', () => {
  const raw = JSON.stringify({
    coins: 1234,
    blossoms: 27,
    realm: 2,
    unlockedRealms: [0, 1, 2],
    species: ['candy.common'],
    selectedSpecies: 'candy.common',
  });
  const restore = installMemoryStorage({ 'sprite-hollow-run.v2': raw });
  try {
    const save = new Save();
    assert.equal(save.d.coins, 1234);
    assert.equal(save.d.blossoms, 27);
    assert.equal(save.d.realm, 2);
    assert.ok(save.d.species.includes('candy.common'));
    assert.equal(localStorage.getItem('sprite-hollow-run.v2.backup'), raw);
    save.persist();
    assert.equal(JSON.parse(localStorage.getItem('sprite-hollow-run.v2')).coins, 1234);
  } finally {
    restore();
  }
});

test('malformed save data restores the last readable backup', () => {
  const backup = JSON.stringify({ coins: 77, blossoms: 9, realm: 1 });
  const restore = installMemoryStorage({
    'sprite-hollow-run.v2': '{not valid json',
    'sprite-hollow-run.v2.backup': backup,
  });
  try {
    const save = new Save();
    assert.equal(save.d.coins, 77);
    assert.equal(save.d.blossoms, 9);
    assert.ok(Array.isArray(save.d.unlockedRealms), 'recovered backups must receive current schema defaults');
    assert.equal(save.isRealmUnlocked(1), true, 'recovered backups must retain normalized realm progress');
    const restored = JSON.parse(localStorage.getItem('sprite-hollow-run.v2'));
    assert.equal(restored.coins, 77);
    assert.equal(restored.blossoms, 9);
  } finally {
    restore();
  }
});


test('currency spending rejects invalid prices and currencies without changing balances', () => {
  const restore = installMemoryStorage();
  try {
    const save = new Save();
    save.d.coins = 100;
    for (const price of [-1, NaN, Infinity, -Infinity]) {
      assert.equal(save.canAfford(price, 'coins'), false);
      assert.equal(save.spend(price, 'coins'), false);
    }
    assert.equal(save.spend(1, 'not-a-currency'), false);
    assert.equal(save.spend(101, 'coins'), false);
    assert.equal(save.d.coins, 100);
    assert.equal(save.spend(40, 'coins'), true);
    assert.equal(save.d.coins, 60);
  } finally {
    restore();
  }
});

test('paid realm unlocks are sequential and charge only after validation', () => {
  const restore = installMemoryStorage();
  try {
    const save = new Save();
    save.d.unlockedRealms = [0, 1, 2];
    save.d.realm = 2;
    const price = realmUnlockPrice(3).amount;
    save.d.blossoms = price - 1;

    assert.equal(save.unlockRealm(4), false, 'cannot skip the next realm');
    assert.equal(save.unlockRealm(3), false, 'cannot unlock without enough blossoms');
    assert.equal(save.d.blossoms, price - 1, 'failed unlocks must not charge currency');
    assert.deepEqual(save.d.unlockedRealms, [0, 1, 2]);

    save.d.blossoms = price;
    assert.equal(save.unlockRealm(3), true);
    assert.equal(save.d.blossoms, 0);
    assert.deepEqual(save.d.unlockedRealms, [0, 1, 2, 3]);
    assert.equal(save.unlockRealm(3), false, 'an already-open realm cannot be charged twice');
    assert.equal(save.d.blossoms, 0);
  } finally {
    restore();
  }
});

test('memory-game realm unlocks open exactly one next realm for free', () => {
  const restore = installMemoryStorage();
  try {
    const save = new Save();
    save.d.unlockedRealms = [0, 1, 2];
    save.d.blossoms = 19;
    const first = save.unlockNextFree();
    const second = save.unlockNextFree();

    assert.equal(first, 3);
    assert.equal(second, 4);
    assert.equal(save.d.memorySolved, 2);
    assert.equal(save.d.blossoms, 19, 'free unlocks must not spend currency');
    assert.deepEqual(save.d.unlockedRealms, [0, 1, 2, 3, 4]);
  } finally {
    restore();
  }
});


test('pastel colour wash is limited to explicitly soft starter realms', () => {
  const biomeIds = new Set(BIOMES.map((biome) => biome.id));
  assert.ok(PASTEL_WASH_REALM_IDS.length > 0);
  for (const id of PASTEL_WASH_REALM_IDS) {
    assert.ok(biomeIds.has(id), `pastel wash realm ${id} must exist in the biome catalog`);
    assert.equal(usesPastelWash(id), true);
  }
  for (const biome of BIOMES) {
    if (!PASTEL_WASH_REALM_IDS.includes(biome.id)) {
      assert.equal(usesPastelWash(biome.id), false, `${biome.id} should retain its authored palette`);
    }
  }
  assert.equal(usesPastelWash('unknown-realm'), false);
});


test('save loading falls back safely when browser storage is unavailable', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('storage access denied'); },
  });
  try {
    assert.doesNotThrow(() => {
      const save = new Save();
      assert.equal(save.d.coins, 0);
      assert.ok(Array.isArray(save.d.unlockedRealms));
    });
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});
