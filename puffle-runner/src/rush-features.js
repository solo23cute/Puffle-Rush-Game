/**
 * Rush features: unlockable character variants, biome theme groups, the
 * daily Lucky Drop prize table, Speed Rush tuning and the pure geometry
 * behind the painted ground trail.
 *
 * Everything here is original to Puffle Rush. Variants are finishes worn by
 * Puffles already in the collection: buying or winning one also grants its
 * base Puffle, tints the body and pairs it with a matching ground trail.
 */
import { TYPES } from './hollow.js';

/* ── Speed Rush mode ────────────────────────────────────────────── */

/** Speed Rush: a faster run for a bigger score, on its own leaderboard. */
export const RUSH_MODE = {
  id: 'rush',
  name: 'Speed Rush',
  speed: 1.35, // run speed multiplier
  score: 1.5, // score multiplier
  trailPoints: 130, // a longer painted trail at rush pace (normal: 90)
};

/* ── character variants: 12 Puffles x 8 finishes = 96 ───────────── */

export const VARIANT_FINISHES = [
  { id: 'ember', name: 'Ember', tint: '#ff6a3c', trail: 'fire', rarity: 'rare', price: 900, currency: 'coins' },
  { id: 'frostbite', name: 'Frostbite', tint: '#8fdcff', trail: 'frost', rarity: 'rare', price: 900, currency: 'coins' },
  { id: 'volt', name: 'Volt', tint: '#ffe23a', trail: 'lightning', rarity: 'epic', price: 1600, currency: 'coins' },
  { id: 'bubblegum', name: 'Bubblegum', tint: '#ff8fc2', trail: 'pinkfire', rarity: 'rare', price: 900, currency: 'coins' },
  { id: 'galaxy', name: 'Galaxy', tint: '#8f7ae6', trail: 'cosmic', rarity: 'epic', price: 1600, currency: 'coins' },
  { id: 'golden', name: 'Golden', tint: '#ffd34a', trail: 'golden', rarity: 'legendary', price: 40, currency: 'blossoms' },
  { id: 'toxic', name: 'Toxic', tint: '#7ef02a', trail: 'fire-green', rarity: 'epic', price: 1600, currency: 'coins' },
  { id: 'rainbow', name: 'Rainbow', tint: '#ff6fd8', trail: 'rainbow', rarity: 'legendary', price: 40, currency: 'blossoms' },
];

const VARIANT_BASE_IDS = [
  'candy', 'crystal', 'shadow', 'celestial', 'nature', 'frost',
  'lava', 'lightning', 'ocean', 'cosmic', 'neon', 'galaxy',
];

/** The 96 unlockable Rush variants, in a stable order. */
export const RUSH_VARIANTS = VARIANT_BASE_IDS.flatMap((baseId) => {
  const base = TYPES.find((t) => t.id === baseId);
  const baseName = (base?.name || baseId).replace(/ Puffle$/, '');
  return VARIANT_FINISHES.map((finish) => ({
    id: `rush.${baseId}.${finish.id}`,
    name: `${finish.name} ${baseName}`,
    baseId,
    speciesId: `${baseId}.common`,
    finish: finish.id,
    finishName: finish.name,
    tint: finish.tint,
    trail: finish.trail,
    rarity: finish.rarity,
    price: finish.price,
    currency: finish.currency,
  }));
});

export const getVariant = (id) => RUSH_VARIANTS.find((v) => v.id === id) || null;

/* ── biome themes ───────────────────────────────────────────────── */

/**
 * Theme groups over the realms that already exist, frosty through volcanic.
 * Every id is a real BIOMES id (locked in by test); the realms tab shows the
 * theme a level belongs to.
 */
export const BIOME_THEMES = [
  { id: 'frosty', name: 'Frosty', icon: '❄', biomes: ['frost', 'opaltundra', 'tundra', 'frostfern'] },
  { id: 'volcanic', name: 'Volcanic', icon: '🌋', biomes: ['volcano', 'chocolatelava', 'cinnamonspire'] },
  { id: 'candy', name: 'Candy', icon: '🍬', biomes: ['candy', 'sugarcloud', 'donut', 'chocolate', 'lollipop', 'gummy', 'caneforest'] },
  { id: 'ocean', name: 'Ocean', icon: '🌊', biomes: ['ocean', 'lagoonlace', 'coral', 'biolum'] },
  { id: 'forest', name: 'Forest', icon: '🌿', biomes: ['spirit', 'bamboo', 'maple', 'sakura', 'cloudforest', 'berry'] },
  { id: 'desert', name: 'Desert', icon: '🏜', biomes: ['desert', 'savanna', 'saltflat', 'cinnamonspire'] },
  { id: 'cosmic', name: 'Cosmic', icon: '✦', biomes: ['galaxy', 'prismatica', 'spectrum', 'starwish', 'rainbowveil', 'luckygalaxy'] },
  { id: 'neon', name: 'Neon', icon: '⚡', biomes: ['neon', 'neonnectar', 'radioactive'] },
  { id: 'alien', name: 'Alien Candy', icon: '🛸', biomes: ['alien-saucer-landing', 'alien-moonmallow', 'alien-comet-cove', 'alien-bubblegum-nebula', 'alien-star-sprinkle', 'alien-gumdrop-galaxy', 'alien-moon-base', 'alien-rainbow-rocket'] },
];

export const biomeTheme = (biomeId) =>
  BIOME_THEMES.find((t) => t.biomes.includes(biomeId)) || null;

/* ── daily Lucky Drop ───────────────────────────────────────────── */

/** Trail ids the Lucky Drop can hand out: the fire and lightning sets. */
export const LUCKY_DROP_TRAILS = [
  'fire', 'pinkfire', 'fire-blue', 'fire-green', 'fire-purple', 'fire-rainbow',
  'lightning', 'lightning-blue', 'lightning-purple', 'lightning-pink',
  'lightning-green', 'lightning-red', 'lightning-rainbow',
];

/**
 * One Lucky Drop prize. Pure: the caller (Save) applies it.
 * Weights: 30% variant (12 points of that are epic/legendary only),
 * 15% fire/lightning trail, 55% currency. Duplicates are converted by Save.
 */
export function luckyDropPrize(rng = Math.random, ownedVariants = [], ownedTrails = []) {
  const roll = rng();
  if (roll < 0.3) {
    const rareOnly = roll < 0.12;
    const pool = RUSH_VARIANTS.filter(
      (v) => !ownedVariants.includes(v.id) && (!rareOnly || v.rarity === 'epic' || v.rarity === 'legendary')
    );
    if (pool.length) {
      const variant = pool[Math.floor(rng() * pool.length)];
      return { kind: 'variant', id: variant.id, name: variant.name, rarity: variant.rarity };
    }
  }
  if (roll < 0.45) {
    const pool = LUCKY_DROP_TRAILS.filter((id) => !ownedTrails.includes(id));
    if (pool.length) return { kind: 'trail', id: pool[Math.floor(rng() * pool.length)] };
  }
  const sub = rng();
  if (sub < 0.55) return { kind: 'coins', amount: 150 + Math.floor(rng() * 350) };
  if (sub < 0.8) return { kind: 'blossoms', amount: 4 + Math.floor(rng() * 10) };
  if (sub < 0.93) return { kind: 'crystals', amount: 1 + Math.floor(rng() * 3) };
  return { kind: 'keys', amount: 1 };
}

/* ── painted ground trail geometry (pure) ───────────────────────── */

const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/**
 * Build a flat ribbon strip painted on the ground along a recorded path.
 *
 * `points` runs oldest -> newest, each { x, y, z } with y already at track
 * surface height. The strip tapers and fades toward the tail, follows lane
 * changes smoothly (each vertex pair is offset perpendicular to the local
 * path direction), cycles `colors` along its length, flickers its width for
 * fire and zig-zags its centre line for lightning.
 *
 * Returns plain arrays ready for a BufferGeometry: 2 vertices per point.
 */
export function groundTrailStrip(points, {
  colors = [0xffffff],
  width = 0.62,
  effect = 'ribbon',
  time = 0,
  lift = 0.04,
} = {}) {
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  const rgba = new Float32Array(n * 2 * 4);
  const indices = [];
  if (n < 2) return { positions, colors: rgba, indices, count: n };

  // Distance along the path, for colour cycling and flicker phase.
  const dist = [0];
  for (let i = 1; i < n; i++) {
    dist.push(dist[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  }

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // Perpendicular in the ground plane.
    const px = -dz;
    const pz = dx;
    const age = n <= 1 ? 1 : i / (n - 1); // 0 tail -> 1 head
    let half = (width / 2) * (0.18 + 0.82 * age); // taper to the tail
    if (effect === 'fire') half *= 0.82 + 0.3 * Math.abs(Math.sin(time * 14 + dist[i] * 2.6));
    if (effect === 'lightning') half *= 0.55;
    // Lightning zig-zags across the path; everything else stays centred.
    const jag = effect === 'lightning' ? (i % 2 === 0 ? 1 : -1) * 0.16 * age : 0;
    const cx = p.x + px * jag;
    const cz = p.z + pz * jag;
    const y = p.y + lift;
    positions.set([cx - px * half, y, cz - pz * half, cx + px * half, y, cz + pz * half], i * 6);
    const [r, g, b] = rgb(colors[Math.floor(dist[i] / 1.4) % colors.length]);
    const glow = effect === 'fire' ? 0.85 + 0.3 * Math.sin(time * 16 + dist[i] * 3.1) : 1;
    const alpha = Math.pow(age, 1.35) * 0.92;
    rgba.set([r * glow, g * glow, b * glow, alpha, r * glow, g * glow, b * glow, alpha], i * 8);
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  return { positions, colors: rgba, indices, count: n };
}
