import test from 'node:test';
import assert from 'node:assert/strict';

import { BIOMES } from '../src/catalog.js';
import { PLAN_COURSES, PLAN_META } from '../src/levels.js';
import {
  LEVEL_TYPES, EXPANSION_LEVEL_TYPES, EXPANSION2_LEVEL_TYPES,
  EXPANSION_FIRST_INDEX, EXPANSION2_FIRST_INDEX, TOTAL_LEVEL_COUNT,
  levelTypeForIndex, levelTypeCounts,
} from '../src/level-types.js';

test('Puffle Rush has 752 levels, first 608 preserved for saves', () => {
  assert.equal(BIOMES.length, 752);
  assert.equal(TOTAL_LEVEL_COUNT, 752);
  assert.equal(EXPANSION_FIRST_INDEX, 432);
  assert.equal(EXPANSION2_FIRST_INDEX, 608);
  assert.equal(new Set(BIOMES.map((b) => b.id)).size, 752, 'level ids unique');
  assert.equal(new Set(BIOMES.slice(432, 600).map((b) => b.name)).size, 168, 'expansion names unique');
  assert.equal(new Set(BIOMES.slice(608).map((b) => b.name)).size, 144, 'remaining-design names unique');
  assert.ok(BIOMES.slice(432).every((b) => !BIOMES.slice(0, 432).some((old) => old.name === b.name)), 'expansion names do not collide with existing levels');
  assert.equal(BIOMES[600].id, 'alien-saucer-landing');
  assert.equal(BIOMES[607].id, 'alien-rainbow-rocket');
  assert.equal(BIOMES[608].id, 'candyrest-candy-runway-1');
  assert.equal(BIOMES[751].id, 'candyrest-crystal-comet-colony-8');
  // Save-critical anchors: existing indices never move.
  assert.equal(BIOMES[0].id, 'candy');
  assert.equal(BIOMES[422].id, 'infernorush');
  assert.equal(BIOMES[431].id, 'cosmicvolcano');
  assert.equal(BIOMES[432].id, 'candy600-taco-fiesta-1');
  assert.equal(BIOMES[599].id, 'candy600-lollipop-lane-8');
  // Existing levels keep their design type too.
  assert.equal(levelTypeForIndex(0).id, 'snowy-hills');
  assert.equal(levelTypeForIndex(408).id, 'geode-garden');
  assert.equal(levelTypeForIndex(416).id, 'snowy-hills');
  assert.equal(levelTypeForIndex(431).id, 'marigold-festival');
});

test('the missing 168 are 21 missing Candy Rush designs, eight levels each', () => {
  assert.equal(EXPANSION_LEVEL_TYPES.length, 21);
  assert.equal(LEVEL_TYPES.length, 92);
  const counts = levelTypeCounts(BIOMES.length);
  for (const type of EXPANSION_LEVEL_TYPES) {
    assert.equal(counts[type.id], 8, `${type.name} should dress eight levels`);
    assert.ok(type.blurb && type.collectible && type.decor, `${type.id} needs words`);
    assert.equal(type.rings.length, 6, `${type.id} needs ring colours`);
    assert.ok(type.look && type.look.track.length === 5, `${type.id} in-level track dressing`);
  }
  assert.equal(levelTypeForIndex(432).id, 'taco-fiesta');
  assert.equal(levelTypeForIndex(440).id, 'bubble-gum-pop');
  assert.equal(levelTypeForIndex(592).id, 'lollipop-lane');
  assert.equal(levelTypeForIndex(599).id, 'lollipop-lane');
  for (let i = 432; i < 600; i += 1) {
    assert.equal(BIOMES[i].biome, levelTypeForIndex(i).name, `level ${i + 1} wears its Candy design`);
  }
});

test('the remaining 144 are 18 more Candy Rush designs, eight levels each', () => {
  assert.equal(EXPANSION2_LEVEL_TYPES.length, 18);
  assert.deepEqual(EXPANSION2_LEVEL_TYPES.map((t) => t.name), [
    'Candy Runway', 'Burger Boulevard', 'Golden Coop Run', 'Gummy Bear Parade',
    'Crystal Nest Circuit', 'Gingerbread Aurora', 'Candy Cove Boardwalk',
    'Frost Crystal Grotto', 'Starlight Dreamland', 'Ice Cream Sundae',
    'Jungle Temple', 'Moonlit Star Stairway', 'Moonlit Graveyard',
    'Gummy Ghoul Village', 'Gummy UFO Landing', 'Sugar Saturn Rings',
    'Nebula Lollipop Planet', 'Crystal Comet Colony',
  ]);
  const counts = levelTypeCounts(BIOMES.length);
  for (const type of EXPANSION2_LEVEL_TYPES) {
    assert.equal(counts[type.id], 8, `${type.name} should dress eight levels`);
    assert.ok(type.blurb && type.collectible && type.decor, `${type.id} needs words`);
    assert.equal(type.rings.length, 6, `${type.id} needs ring colours`);
    assert.ok(type.look && type.look.track.length === 5, `${type.id} in-level track dressing`);
  }
  assert.equal(levelTypeForIndex(600).id, 'alien-candy');
  assert.equal(levelTypeForIndex(607).id, 'alien-candy');
  assert.equal(levelTypeForIndex(608).id, 'candy-runway');
  assert.equal(levelTypeForIndex(616).id, 'burger-boulevard');
  assert.equal(levelTypeForIndex(744).id, 'crystal-comet-colony');
  assert.equal(levelTypeForIndex(751).id, 'crystal-comet-colony');
  for (let i = 608; i < 752; i += 1) {
    assert.equal(BIOMES[i].biome, levelTypeForIndex(i).name, `level ${i + 1} wears its Candy design`);
  }
});

const assertTwistingCourse = (i) => {
  const id = BIOMES[i].id;
  assert.equal(PLAN_META[id]?.laneCount, 7, `${id} should use seven lanes`);
  assert.equal(PLAN_META[id]?.route, 'twists-turns', `${id} route style`);
  const rows = PLAN_COURSES[id];
  assert.ok(rows?.length >= 44, `${id} needs a substantial course`);
  assert.deepEqual(
    [...new Set(rows.map((r) => r.lane))].sort((a, b) => a - b),
    [0, 1, 2, 3, 4, 5, 6],
    `${id} should use all seven lanes`,
  );
  // Twists and turns: the line changes direction repeatedly.
  const lanes = rows.map((r) => r.lane);
  let turns = 0;
  for (let j = 2; j < lanes.length; j += 1) {
    const a = Math.sign(lanes[j - 1] - lanes[j - 2]);
    const b = Math.sign(lanes[j] - lanes[j - 1]);
    if (a !== 0 && b !== 0 && a !== b) turns += 1;
  }
  assert.ok(turns >= 4, `${id} only twists ${turns} times`);
  for (const row of rows) {
    assert.ok(row.s > 0 && row.s < PLAN_META[id].length, `${id} event inside course length`);
  }
};

test('every expansion level is a seven-lane twisting course using all lanes', () => {
  for (let i = 432; i < 600; i += 1) assertTwistingCourse(i);
  for (let i = 608; i < 752; i += 1) assertTwistingCourse(i);
});
