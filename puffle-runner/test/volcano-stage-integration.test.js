import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES } from '../src/catalog.js';
import { PLAN_COURSES, PLAN_META, PLAN_OBSTACLES } from '../src/levels.js';
import { STAGES, stageForRealm, isStageRealm } from '../src/stages.js';
import { VOLCANO_WORLDS } from '../src/volcano-worlds.js';

test('all ten Volcano Worlds are registered as realms, stages, and authored courses', () => {
  assert.equal(VOLCANO_WORLDS.length, 10);
  for (let i = 0; i < VOLCANO_WORLDS.length; i += 1) {
    const world = VOLCANO_WORLDS[i];
    const realmIndex = 422 + i;
    const biome = BIOMES[realmIndex];
    const stage = STAGES.find((entry) => entry.key === world.id);
    assert.equal(biome?.id, world.id, `missing realm ${world.id}`);
    assert.equal(stage?.realm, realmIndex, `stage realm mismatch for ${world.id}`);
    assert.equal(stage?.name, world.name);
    assert.ok(isStageRealm(realmIndex), `${world.id} is not a playable stage`);
    assert.equal(stageForRealm(realmIndex).key, world.id);
    assert.ok(Array.isArray(PLAN_COURSES[world.id]) && PLAN_COURSES[world.id].length >= 35, `${world.id} needs a substantial written course`);
    assert.equal(PLAN_META[world.id]?.laneCount, 5, `${world.id} should use five lanes`);
    assert.ok(PLAN_META[world.id].length >= 850, `${world.id} needs a full course length`);
    for (const row of PLAN_COURSES[world.id]) {
      assert.ok(Number.isFinite(row.s) && row.s > 0, `${world.id} has an invalid course distance`);
      assert.ok(Number.isInteger(row.lane) && row.lane >= 0 && row.lane < 5, `${world.id} has a lane outside its five-lane course`);
      assert.ok(['h','f','b','g','d','p','c','a','v','w','q','r','t','e','j','k','l','m','n','o','u','x','y','z'].includes(row.type), `${world.id} has an unsupported obstacle code`);
      assert.ok(PLAN_OBSTACLES[row.type], `${world.id} obstacle ${row.type} has no runtime mapping`);
    }
  }
});

test('volcano stage numbers are unique and grouped after the original twelve stages', () => {
  const volcanoStages = STAGES.filter((stage) => VOLCANO_WORLDS.some((world) => world.id === stage.key));
  assert.equal(volcanoStages.length, 10);
  assert.deepEqual(volcanoStages.map((stage) => stage.n), [13,14,15,16,17,18,19,20,21,22]);
  assert.equal(new Set(STAGES.map((stage) => stage.n)).size, STAGES.length);
});

test('every Volcano World includes its signature collidable hazards in the authored course', () => {
  const required = {
    infernorush: ['e','j','l'], crystalvolcano: ['o','r','t'],
    blueflamecavern: ['e','k','u'], toxicmagma: ['l','k','e'],
    shadowvolcano: ['m','j','x'], frozenvolcano: ['n','j','l'],
    rainbowmagma: ['o','m','y'], thundervolcano: ['e','u','l'],
    ancientlavatemple: ['j','u','m'], cosmicvolcano: ['m','x','o'],
  };
  for (const [id, codes] of Object.entries(required)) {
    const present = new Set(PLAN_COURSES[id].map((row) => row.type));
    for (const code of codes) assert.ok(present.has(code), `${id} is missing signature hazard ${code}`);
  }
});

test('all Volcano Worlds have populated scenery prop recipes', () => {
  const allowed = new Set(['cloud','castle','lollipop','cottage','cottonTree','iceCone','moon','sun']);
  for (const world of VOLCANO_WORLDS) {
    const props = PLAN_META[world.id]?.props;
    assert.ok(Array.isArray(props) && props.length >= 2, `${world.id} must have actual scenery props`);
    for (const prop of props) assert.ok(allowed.has(prop), `${world.id} has unsupported scenery prop ${prop}`);
  }
});
