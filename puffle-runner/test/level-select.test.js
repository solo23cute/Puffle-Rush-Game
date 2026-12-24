import test from 'node:test';
import assert from 'node:assert/strict';

import { BIOMES } from '../src/catalog.js';
import { PLAN_COURSES } from '../src/levels.js';
import { STAGES, stageForRealm, isStageRealm } from '../src/stages.js';
import { NEW_LEVEL_IDS, levelListReport } from '../src/ui.js';

test('every level is listed once, named, and designed with colours', () => {
  const report = levelListReport(BIOMES.length);
  assert.equal(report.ok, true, JSON.stringify(report));
  assert.equal(report.listed, report.levels);
  for (const biome of BIOMES) {
    assert.ok(biome.name?.trim(), `${biome.id} needs a name`);
    assert.ok(biome.biome?.trim(), `${biome.id} needs a theme`);
    for (const field of ['grass', 'crystal', 'rock', 'sky']) {
      assert.ok(biome[field], `${biome.id} needs a ${field} colour for its level card`);
    }
  }
});

test('every written course belongs to a listed level', () => {
  const ids = new Set(BIOMES.map((b) => b.id));
  for (const id of Object.keys(PLAN_COURSES)) {
    assert.ok(ids.has(id), `written course ${id} is missing from the level list`);
  }
  for (const id of NEW_LEVEL_IDS) {
    assert.ok(ids.has(id), `new level ${id} is missing from the level list`);
  }
});

test('each stage card starts the level it names', () => {
  for (const stage of STAGES) {
    assert.equal(
      BIOMES[stage.realm]?.id,
      stage.key,
      `stage ${stage.n} (${stage.name}) points at realm ${stage.realm} (${BIOMES[stage.realm]?.id}) instead of ${stage.key}`,
    );
    assert.equal(isStageRealm(stage.realm), true);
    assert.equal(stageForRealm(stage.realm).key, stage.key);
  }
});
