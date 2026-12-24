/**
 * Level types: the big design families Solo picked from reference pictures.
 *
 * Every level belongs to one type, in repeating worlds of eight levels:
 * Snowy Hills, then Crystal Cave, then Galaxy, then Candy Kingdom, and
 * round again. The type paints the sky, fog, track, rails, crystals,
 * foliage, rings and coins in game, and shows as a big readable badge on
 * the level-select card. The level keeps its own name and course; the type
 * is the design it is dressed in. All art is code-drawn colour, no picture
 * assets are copied.
 */

export const LEVEL_TYPE_BLOCK = 8;

export const LEVEL_TYPES = [
  {
    id: 'snowy-hills',
    name: 'Snowy Hills',
    icon: '❄',
    blurb: 'Bright snow, pine trees, wooden bridges, ice slides and colourful rings.',
    collectible: 'Colourful rings',
    decor: 'Snowmen, snowballs, fences and pine trees',
    card: '#dff3ff',
    cardInk: '#14507a',
    accent: '#2f9be8',
    sky: '#8fd4ff',
    fog: '#e6f5ff',
    grass: '#ffffff',
    grassAlt: '#e3f2ff',
    dirt: '#b98a5e',
    rock: '#cfe9ff',
    rockDark: '#7fb2d9',
    leaf: '#2e8b62',
    leafDark: '#1d6445',
    blossom: '#ffffff',
    crystal: '#7ce8ff',
    coin: '#ffcf3f',
    rings: [0xff4d6d, 0xffcf3f, 0x2f9be8, 0x7be495, 0xff8fd0, 0x9d7bff],
    look: {
      id: 'type-snowy-hills', name: 'Snowy Hills',
      skyTop: 0x4aa8e8, skyMid: 0x8fd4ff, skyBot: 0xeaf7ff, fog: 0xe6f5ff,
      track: [0xffffff, 0xe3f2ff, 0xcfe9ff, 0xfff6e0, 0xd8f7eb],
      rail: [0xb98a5e, 0x2e8b62, 0xff4d6d, 0x2f9be8], accent: 0x2f9be8,
    },
  },
  {
    id: 'crystal-cave',
    name: 'Crystal Cave',
    icon: '◆',
    blurb: 'Dark cave, glowing blue and purple crystals, mine tracks, ice slides and gems.',
    collectible: 'Glowing gems',
    decor: 'Crystal clusters, lanterns and mine tracks',
    card: '#2a1a4a',
    cardInk: '#e8dcff',
    accent: '#b06ae8',
    sky: '#160f33',
    fog: '#2a1a4a',
    grass: '#4a3577',
    grassAlt: '#3a2a63',
    dirt: '#6b4a2f',
    rock: '#8a6ac8',
    rockDark: '#3d2a66',
    leaf: '#7c5cd6',
    leafDark: '#553a9e',
    blossom: '#e8dcff',
    crystal: '#6ee7ff',
    coin: '#ffd34a',
    rings: [0x6ee7ff, 0xb06ae8, 0xff6fd8, 0xffd34a, 0x7cffe8, 0xff8fd0],
    look: {
      id: 'type-crystal-cave', name: 'Crystal Cave',
      skyTop: 0x0d0824, skyMid: 0x241447, skyBot: 0x4a2a7a, fog: 0x2a1a4a,
      track: [0x6ee7ff, 0xbfefff, 0x8a6ac8, 0x5a4396, 0xd8c8ff],
      rail: [0x6b4a2f, 0xffd34a, 0xb06ae8, 0x6ee7ff], accent: 0x6ee7ff,
    },
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    icon: '★',
    blurb: 'Starry space, planets and asteroids, glowing glass tracks, gold rails and portals.',
    collectible: 'Star rings',
    decor: 'Planets, asteroids, portals and neon arrows',
    card: '#1b0d4a',
    cardInk: '#ffe9a8',
    accent: '#ffd34a',
    sky: '#120a33',
    fog: '#2a1660',
    grass: '#3a2a77',
    grassAlt: '#2c1f63',
    dirt: '#8a6a1f',
    rock: '#6a5acd',
    rockDark: '#241447',
    leaf: '#ff8fd0',
    leafDark: '#b04a9e',
    blossom: '#fff6d8',
    crystal: '#8ff0ff',
    coin: '#ffe45e',
    rings: [0xffd34a, 0x6ee7ff, 0xff6fd8, 0x9d7bff, 0x7cffe8, 0xfff0a8],
    look: {
      id: 'type-galaxy', name: 'Galaxy',
      skyTop: 0x0a0624, skyMid: 0x2a1660, skyBot: 0x5a2a8a, fog: 0x2a1660,
      track: [0x8ff0ff, 0xd8b4fe, 0xfbcfe8, 0x3a2a77, 0xfff0a8],
      rail: [0xffd34a, 0x6ee7ff, 0xff6fd8, 0x9d7bff], accent: 0xffd34a,
    },
  },
  {
    id: 'candy-kingdom',
    name: 'Candy Kingdom',
    icon: '♥',
    blurb: 'The classic bright candy design: pink cliffs, sugar stars and sweet colours.',
    collectible: 'Sugar stars',
    decor: 'Candy trees, gumdrops and peppermint',
    card: '#ffe0f0',
    cardInk: '#8a2a5e',
    accent: '#ef5c9d',
    // Candy keeps each level's own palette; these are only card colours.
    sky: null, fog: null, grass: null, grassAlt: null, dirt: null,
    rock: null, rockDark: null, leaf: null, leafDark: null,
    blossom: null, crystal: null, coin: null,
    rings: [0xff36c8, 0xff57e0, 0xff2fa0, 0x9d5cff, 0x2fe6ff, 0x24ccff],
    look: null,
  },
];

const TYPE_BY_ID = new Map(LEVEL_TYPES.map((t) => [t.id, t]));
export const levelTypeById = (id) => TYPE_BY_ID.get(id) || null;

/** The type for a level index: worlds of eight, in the order above. */
export function levelTypeForIndex(index) {
  const i = Math.max(0, Math.floor(Number(index) || 0));
  return LEVEL_TYPES[Math.floor(i / LEVEL_TYPE_BLOCK) % LEVEL_TYPES.length];
}

/** How many of `total` levels wear each type. */
export function levelTypeCounts(total) {
  const counts = {};
  for (const type of LEVEL_TYPES) counts[type.id] = 0;
  for (let i = 0; i < total; i += 1) counts[levelTypeForIndex(i).id] += 1;
  return counts;
}

/**
 * Dress a biome palette in its level type. Candy Kingdom keeps the level's
 * own colours; the other types repaint sky, fog, ground, rock, foliage and
 * crystal so the whole level visibly changes. Name, id and course stay.
 */
export function applyLevelType(biome, index) {
  const type = levelTypeForIndex(index);
  if (!biome || type.id === 'candy-kingdom') return { ...biome, levelType: type.id };
  const out = { ...biome, levelType: type.id };
  for (const key of ['sky', 'fog', 'grass', 'grassAlt', 'dirt', 'rock', 'rockDark', 'leaf', 'leafDark', 'blossom', 'crystal']) {
    if (type[key]) out[key] = type[key];
  }
  return out;
}
