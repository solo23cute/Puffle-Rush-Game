/**
 * Biome signature set-piece descriptors for authored endless-runner segments.
 * These describe presentation and interaction intent; callers still own
 * collision, timing, scoring, and difficulty so the profiles stay data-only.
 */
import { getVolcanoWorld } from './volcano-worlds.js';

const SET_PIECES = Object.freeze({
  forest: Object.freeze({
    id: 'springcap-launch',
    prop: 'mushroom-launcher',
    interaction: 'spring-launch',
    accent: 'petal-burst',
    feedback: 'leaf-sparkle',
    route: 'canopy-hop',
    motion: 'elastic',
  }),
  ocean: Object.freeze({
    id: 'tidal-drift',
    prop: 'floating-platform',
    interaction: 'current-boost',
    accent: 'bubble-trail',
    feedback: 'water-ripple',
    route: 'reef-current',
    motion: 'buoyant',
  }),
  crystal: Object.freeze({
    id: 'prism-gate',
    prop: 'energy-gate',
    interaction: 'roll-charge',
    accent: 'prism-shards',
    feedback: 'crystal-pulse',
    route: 'shard-sprint',
    motion: 'resonant',
  }),
  galaxy: Object.freeze({
    id: 'orbit-fold',
    prop: 'gravity-arch',
    interaction: 'gravity-shift',
    accent: 'orbit-ribbons',
    feedback: 'star-warp',
    route: 'orbital-weave',
    motion: 'orbital',
  }),
  candy: Object.freeze({
    id: 'marshmallow-pop',
    prop: 'marshmallow-launcher',
    interaction: 'soft-bounce',
    accent: 'sugar-confetti',
    feedback: 'gumdrop-pop',
    route: 'sugar-skip',
    motion: 'squishy',
  }),
  volcanic: Object.freeze({
    id: 'magma-vent-run',
    prop: 'molten-arch-and-vent',
    interaction: 'eruption-launch',
    accent: 'ember-burst',
    feedback: 'heat-wave-pulse',
    route: 'molten-rail-sprint',
    motion: 'eruptive',
  }),
  cosmic: Object.freeze({
    id: 'gravity-lava-fold',
    prop: 'floating-volcanic-island',
    interaction: 'gravity-shift',
    accent: 'cosmic-magma-ribbon',
    feedback: 'star-warp',
    route: 'gravity-fold-circuit',
    motion: 'orbital',
  }),
  cloud: Object.freeze({
    id: 'cloud-surf',
    prop: 'cloud-platform',
    interaction: 'updraft',
    accent: 'wind-ribbons',
    feedback: 'soft-glow',
    route: 'sky-drift',
    motion: 'float',
  }),
});

function familyForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  if (/prism|crystal|opal|geode|glacier|obsidian/.test(id)) return 'crystal';
  if (/volcano|magma|inferno|flame|lava|thunder|toxic/.test(id)) return 'volcanic';
  if (/galaxy|star|cosmos|moon|violet|nebula|starlit/.test(id)) return 'galaxy';
  if (/ocean|reef|lagoon|bayou|tropical|palmie|coral|sea|mangrove/.test(id)) return 'ocean';
  if (/forest|fern|tundra|autumn|amber|maple|mint|bamboo|sakura|savanna|lavender|garden|meadow|mushroom/.test(id)) return 'forest';
  if (/candy|sugar|donut|gummy|chocolate|berry|peach|lollipop|waffle|honeycomb/.test(id)) return 'candy';
  return 'cloud';
}

/** Return a fresh, immutable-by-convention descriptor for a biome set piece. */
export function biomeSetPieceForBiome(biomeId = '') {
  const volcano = getVolcanoWorld(biomeId);
  if (volcano) {
    return {
      family: volcano.family,
      id: volcano.signature,
      prop: volcano.family === 'cosmic' ? 'floating-volcanic-island' : 'molten-arch-and-vent',
      interaction: volcano.mechanics[0],
      accent: 'magma-glow',
      feedback: 'volcanic-pulse',
      route: volcano.route,
      motion: volcano.family === 'cosmic' ? 'orbital' : 'eruptive',
    };
  }
  const family = familyForBiome(biomeId);
  return { family, ...SET_PIECES[family] };
}

/** Stable cycle for choosing a set piece without randomizing the biome identity. */
export function biomeSetPieceSequence(biomeId = '', count = 1, offset = 0) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(12, Math.floor(count))) : 1;
  const safeOffset = Number.isFinite(offset) ? Math.floor(offset) : 0;
  const primary = biomeSetPieceForBiome(biomeId);
  return Array.from({ length: safeCount }, (_, index) => ({
    ...primary,
    sequenceIndex: safeOffset + index,
  }));
}

export { familyForBiome as biomeSetPieceFamily };
