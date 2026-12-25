import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  RUSH_VARIANTS,
  VARIANT_FINISHES,
  getVariant,
  BIOME_THEMES,
  biomeTheme,
  RUSH_MODE,
  luckyDropPrize,
  groundTrailStrip,
  LUCKY_DROP_TRAILS,
} from '../src/rush-features.js';
import { TRAILS, getTrail, SPECIES, BIOMES, POWERUPS } from '../src/catalog.js';
import { Save } from '../src/save.js';

const withSave = (fn) => {
  const store = new Map();
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  try {
    return fn(new Save(), store);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
};

test('96 unlockable Rush variants: 12 Puffles x 8 finishes, unique ids', () => {
  assert.equal(RUSH_VARIANTS.length, 96);
  assert.equal(VARIANT_FINISHES.length, 8);
  assert.equal(new Set(RUSH_VARIANTS.map((v) => v.id)).size, 96);
  assert.equal(new Set(RUSH_VARIANTS.map((v) => v.baseId)).size, 12);
  for (const v of RUSH_VARIANTS) {
    assert.ok(SPECIES.some((s) => s.id === v.speciesId), v.id);
    assert.ok(getTrail(v.trail), v.id);
    assert.match(v.tint, /^#[0-9a-f]{6}$/i, v.id);
    assert.ok(v.price > 0 && ['coins', 'blossoms'].includes(v.currency), v.id);
  }
  // Variants sit on top of the existing collection, untouched.
  assert.ok(SPECIES.length > 417);
});

test('fire and lightning ground trails come in every colour', () => {
  const fire = TRAILS.filter((t) => t.effect === 'fire');
  const lightning = TRAILS.filter((t) => t.effect === 'lightning');
  assert.deepEqual(
    fire.map((t) => t.id).sort(),
    ['fire', 'fire-blue', 'fire-green', 'fire-purple', 'fire-rainbow', 'pinkfire']
  );
  assert.deepEqual(
    lightning.map((t) => t.id).sort(),
    ['lightning', 'lightning-blue', 'lightning-green', 'lightning-pink', 'lightning-purple', 'lightning-rainbow', 'lightning-red']
  );
  assert.equal(TRAILS.length, 41);
  assert.equal(new Set(TRAILS.map((t) => t.id)).size, 41);
  for (const id of LUCKY_DROP_TRAILS) assert.ok(TRAILS.some((t) => t.id === id), id);
});

test('biome themes cover frosty to volcanic with real biome ids', () => {
  const biomeIds = new Set(BIOMES.map((b) => b.id));
  for (const theme of BIOME_THEMES) {
    assert.ok(theme.biomes.length >= 3, theme.id);
    for (const id of theme.biomes) assert.ok(biomeIds.has(id), `${theme.id}:${id}`);
  }
  assert.equal(biomeTheme('frost').id, 'frosty');
  assert.equal(biomeTheme('volcano').id, 'volcanic');
  assert.ok(BIOMES.length >= 180);
});

test('in-run power-ups include magnet, shield, boost and 2x coins', () => {
  for (const id of ['magnet', 'shield', 'boost', 'doubleRewards']) {
    assert.ok(POWERUPS[id], id);
    assert.ok(POWERUPS[id].duration > 0, id);
  }
});

test('ground trail strip paints flat, tapers and fades to the tail', () => {
  const points = Array.from({ length: 20 }, (_, i) => ({ x: Math.sin(i / 4), y: 2, z: -i * 0.3 }));
  const strip = groundTrailStrip(points, { colors: [0xff0000, 0x00ff00], width: 0.66, effect: 'ribbon' });
  assert.equal(strip.count, 20);
  assert.equal(strip.positions.length, 20 * 2 * 3);
  assert.equal(strip.indices.length, 19 * 6);
  // Flat on the ground: every vertex sits at surface height + lift.
  for (let i = 0; i < strip.positions.length; i += 3) {
    assert.ok(Math.abs(strip.positions[i + 1] - 2.04) < 1e-6);
  }
  // Alpha fades toward the tail, width tapers toward the tail.
  const tailAlpha = strip.colors[3];
  const headAlpha = strip.colors[(19 * 2) * 4 + 3];
  assert.ok(headAlpha > tailAlpha && tailAlpha >= 0);
  const widthAt = (i) => Math.hypot(
    strip.positions[i * 6] - strip.positions[i * 6 + 3],
    strip.positions[i * 6 + 2] - strip.positions[i * 6 + 5]
  );
  assert.ok(widthAt(19) > widthAt(0) * 2);
  // Lane changes are followed: the ribbon centre tracks the path x.
  const centreX = (i) => (strip.positions[i * 6] + strip.positions[i * 6 + 3]) / 2;
  assert.ok(Math.abs(centreX(19) - points[19].x) < 0.01);
});

test('fire flickers and lightning zig-zags in the strip', () => {
  const points = Array.from({ length: 16 }, (_, i) => ({ x: 0, y: 0, z: -i * 0.3 }));
  const fireA = groundTrailStrip(points, { colors: [0xff6a3c], effect: 'fire', time: 0 });
  const fireB = groundTrailStrip(points, { colors: [0xff6a3c], effect: 'fire', time: 0.4 });
  assert.notDeepEqual([...fireA.positions], [...fireB.positions]);
  const bolt = groundTrailStrip(points, { colors: [0x3fc8ff], effect: 'lightning' });
  const centres = points.map((_, i) => (bolt.positions[i * 6] + bolt.positions[i * 6 + 3]) / 2);
  assert.ok(centres.some((x) => x > 0.05) && centres.some((x) => x < -0.05));
});

test('lucky drop prize table: rare variants, trails, currency', () => {
  const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };
  const rare = luckyDropPrize(seq(0.05, 0), [], []);
  assert.equal(rare.kind, 'variant');
  assert.ok(['epic', 'legendary'].includes(rare.rarity));
  const anyVariant = luckyDropPrize(seq(0.2, 0), [], []);
  assert.equal(anyVariant.kind, 'variant');
  const trail = luckyDropPrize(seq(0.4, 0), [], []);
  assert.equal(trail.kind, 'trail');
  assert.ok(LUCKY_DROP_TRAILS.includes(trail.id));
  const coins = luckyDropPrize(seq(0.9, 0.1, 0.5), [], []);
  assert.equal(coins.kind, 'coins');
  // Everything owned: falls through to currency, never a duplicate prize.
  const all = luckyDropPrize(seq(0.05, 0.1, 0.5), RUSH_VARIANTS.map((v) => v.id), LUCKY_DROP_TRAILS);
  assert.equal(all.kind, 'coins');
});

test('save: buy/equip variant, daily lucky drop, rush leaderboard', () => {
  withSave((save) => {
    const variant = getVariant('rush.lava.ember');
    save.d.coins = 5000;
    assert.equal(save.buyVariant(variant.id), true);
    assert.ok(save.ownsVariant(variant.id));
    assert.ok(save.d.species.includes('lava.common'));
    assert.equal(save.buyVariant(variant.id), false);
    // Trail not owned yet: equipping keeps the current trail.
    save.selectVariant(variant.id);
    assert.equal(save.d.selectedSpecies, 'lava.common');
    assert.equal(save.d.bodyColor, variant.tint);
    assert.equal(save.d.selectedTrail, 'sakura');
    save.d.trails.push('fire');
    save.selectVariant(variant.id);
    assert.equal(save.d.selectedTrail, 'fire');
    save.selectVariant('');
    assert.equal(save.d.bodyColor, '');

    // Lucky Drop: once a day, streaks on consecutive days.
    assert.equal(save.luckyDropReady('2026-12-24'), true);
    const first = save.claimLuckyDrop(() => 0.9, '2026-12-24');
    assert.equal(first.streak, 1);
    assert.equal(save.claimLuckyDrop(() => 0.9, '2026-12-24').kind, 'cooldown');
    const second = save.claimLuckyDrop(() => 0.9, '2026-12-25');
    assert.equal(second.streak, 2);
    const third = save.claimLuckyDrop(() => 0.9, '2026-12-27');
    assert.equal(third.streak, 1);

    // Speed Rush toggle + its own local board.
    assert.equal(save.setRushMode(true), true);
    save.recordRun({ species: 'lava.common', distance: 500, score: 900, coins: 40, gates: 2, speed: 21, mode: 'rush' });
    save.recordRun({ species: 'lava.common', distance: 800, score: 700, coins: 30, gates: 3, speed: 15, mode: 'normal' });
    const rush = save.leaderboard('rush');
    assert.equal(rush.length, 1);
    assert.equal(rush[0].distance, 500);
    assert.equal(save.leaderboard('distance')[0].distance, 800);
    assert.ok(RUSH_MODE.speed > 1 && RUSH_MODE.score > 1);
  });
});

test('old saves keep everything and gain the new fields', () => {
  const store = new Map();
  const previous = globalThis.localStorage;
  const old = {
    coins: 777, species: ['nature.common', 'special.sprinklepuff'],
    selectedSpecies: 'nature.common', trails: ['sakura', 'fire'],
    selectedTrail: 'fire', best: 1234, leaderboards: [{ species: 'nature.common', distance: 900, score: 10, coins: 5, speed: 12, date: '2026-12-20' }],
  };
  store.set('sprite-hollow-run.v2', JSON.stringify(old));
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  try {
    const save = new Save();
    assert.equal(save.d.coins, 777);
    assert.equal(save.d.best, 1234);
    assert.equal(save.d.selectedTrail, 'fire');
    assert.deepEqual(save.d.rushVariants, []);
    assert.equal(save.d.rushMode, false);
    assert.equal(save.leaderboard('distance')[0].distance, 900);
    assert.equal(save.leaderboard('rush').length, 0);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});

test('game paints the trail on the ground, pets included', () => {
  const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  assert.match(game, /new GroundTrail\(this\.scene/);
  assert.match(game, /groundTrail\.push\(p\.x, groundY, p\.z, p\.grounded\)/);
  assert.match(game, /petTrail\.push\(/);
  assert.match(game, /RUSH_MODE\.speed/);
  assert.match(game, /mode: this\.save\.d\.rushMode \? 'rush' : 'normal'/);
  // No more body-height orbit trail particles.
  assert.doesNotMatch(game, /orbitX|orbitY/);
});

import { ALIEN_PUFFLES, petUnlocked } from '../src/puffle-pets.js';
import { TYPES, TYPE_BY_ID } from '../src/hollow.js';
import { PLAN_COURSES, PLAN_META, ALIEN_LEVEL_IDS } from '../src/levels.js';
import { levelTypeForIndex, ALIEN_FIRST_INDEX } from '../src/level-types.js';

test('alien levels appended after 600, nothing renumbered', () => {
  assert.equal(ALIEN_FIRST_INDEX, 600);
  assert.equal(BIOMES.length, 752);
  assert.equal(BIOMES[599].id, 'candy600-lollipop-lane-8');
  assert.deepEqual(BIOMES.slice(600, 608).map((b) => b.id), ALIEN_LEVEL_IDS);
  for (let i = 600; i < 608; i += 1) {
    assert.equal(levelTypeForIndex(i).id, 'alien-candy');
    assert.equal(BIOMES[i].biome, 'Alien Candy');
    assert.equal(PLAN_META[BIOMES[i].id]?.laneCount, 7);
    assert.ok(PLAN_COURSES[BIOMES[i].id]?.length >= 44);
    assert.deepEqual(
      [...new Set(PLAN_COURSES[BIOMES[i].id].map((r) => r.lane))].sort((a, b) => a - b),
      [0, 1, 2, 3, 4, 5, 6]
    );
  }
  assert.equal(levelTypeForIndex(599).id, 'lollipop-lane');
  assert.equal(biomeTheme('alien-saucer-landing').id, 'alien');
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(world, /addAlienTown/);
});

test('8 alien puffles: collectible pets on the puffle model, tiers', () => {
  assert.equal(ALIEN_PUFFLES.length, 8);
  for (const pet of ALIEN_PUFFLES) {
    assert.equal(TYPE_BY_ID[pet.id], pet, pet.id);
    assert.ok(TYPES.includes(pet));
    assert.equal(pet.pet, true);
    assert.ok(['antennae', 'saucer', 'ring', 'glasscrown'].includes(pet.accessory), pet.id);
    assert.ok(SPECIES.some((s) => s.id === `${pet.id}.common`), pet.id);
    // Rarity tiers exist for every alien puffle species.
    assert.ok(SPECIES.filter((s) => s.type === pet.id).length >= 4, pet.id);
  }
  assert.equal(TYPE_BY_ID.alien.accessory, 'antennae');
  const puffle = readFileSync(new URL('../src/puffle.js', import.meta.url), 'utf8');
  assert.match(puffle, /type === 'antennae'/);
  assert.match(puffle, /type === 'saucer'/);
  // Tiered unlocks: first landing is cheap, the captain takes levels.
  assert.equal(petUnlocked(ALIEN_PUFFLES[0], { coins: 120 }), true);
  assert.equal(petUnlocked(ALIEN_PUFFLES[7], { levelsCompleted: 319 }), false);
  assert.equal(petUnlocked(ALIEN_PUFFLES[7], { levelsCompleted: 320 }), true);
});

test('stats: opens, days, streak, first/last, preserved on old saves', () => {
  withSave((save) => {
    let stats = save.recordOpen(new Date('2026-12-20T12:00:00'));
    assert.equal(stats.openCount, 1);
    assert.equal(stats.daysPlayed, 1);
    assert.equal(stats.currentStreak, 1);
    assert.equal(stats.firstPlayedAt, '2026-12-20');
    stats = save.recordOpen(new Date('2026-12-20T18:00:00'));
    assert.equal(stats.openCount, 2);
    assert.equal(stats.daysPlayed, 1);
    assert.equal(stats.currentStreak, 1);
    stats = save.recordOpen(new Date('2026-12-21T09:00:00'));
    assert.equal(stats.currentStreak, 2);
    assert.equal(stats.bestStreak, 2);
    stats = save.recordOpen(new Date('2026-12-24T09:00:00'));
    assert.equal(stats.currentStreak, 1);
    assert.equal(stats.bestStreak, 2);
    assert.equal(stats.daysPlayed, 3);
    assert.equal(stats.lastPlayedAt, '2026-12-24');
    save.addPlayTime(3661);
    assert.equal(save.stats().timePlayed, 3661);
  });
});

test('high score path: saves, leaderboard, unlock and next level still work', () => {
  withSave((save, store) => {
    save.d.unlockedRealms = [0, 1, 2];
    save.d.blossoms = 999;
    const first = save.recordResult({
      species: 'nature.common', distance: 800, score: 5000, coins: 60,
      gates: 2, speed: 16, realm: 2, mode: 'normal',
    });
    assert.equal(first.newBest, true);
    assert.equal(first.newHighScore, true);
    assert.equal(save.d.bestScore, 5000);
    // Leaderboard updated with the high-score run on top.
    assert.equal(save.leaderboard('distance')[0].score, 5000);
    // Level completion/unlock still works right after the high score.
    assert.equal(save.unlockRealm(3), true);
    assert.ok(save.isRealmUnlocked(3));
    save.d.startRealm = 3;
    save.persist();
    // A worse run never lowers the high score; a glitched NaN run
    // cannot poison it either.
    const worse = save.recordResult({ species: 'nature.common', distance: 100, score: 200, realm: 3 });
    assert.equal(worse.newHighScore, false);
    assert.equal(save.d.bestScore, 5000);
    const glitch = save.recordResult({ species: 'nature.common', distance: NaN, score: NaN, realm: 3 });
    assert.equal(glitch.bestScore, 5000);
    assert.ok(Number.isFinite(save.d.best));
    // And it all survives a reload: no soft-lock, next level playable.
    const reloaded = new Save();
    assert.equal(reloaded.d.bestScore, 5000);
    assert.equal(reloaded.d.best, 800);
    assert.ok(reloaded.isRealmUnlocked(3));
    assert.equal(reloaded.d.startRealm, 3);
    assert.equal(reloaded.leaderboard('distance')[0].distance, 800);
    assert.ok(store.size > 0);
  });
});
