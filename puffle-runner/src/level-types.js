/**
 * Level types: the big design families Solo picked from reference pictures.
 *
 * Every level belongs to one type, in repeating worlds of eight levels:
 * Snowy Hills, Marigold Festival, Crystal Cave, Lantern Festival, Galaxy,
 * Ice Castle, Candy Kingdom, Toy Workshop, Holiday Train, and round again.
 * The type paints the sky, fog, track, rails, crystals,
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
    id: 'marigold-festival',
    name: 'Marigold Festival',
    icon: '✿',
    blurb: 'A festival street at dusk: orange marigolds, colourful banners, candles and a pink-purple track.',
    collectible: 'Star coins',
    decor: 'Marigolds, banners, candles and sugar-skull arches',
    card: '#3d1454',
    cardInk: '#ffe3b3',
    accent: '#ff8c1a',
    sky: '#2a1454',
    fog: '#4a1e5e',
    grass: '#7a2ea0',
    grassAlt: '#5e1f7a',
    dirt: '#8a4a1f',
    rock: '#c94f9e',
    rockDark: '#4a1454',
    leaf: '#ff8c1a',
    leafDark: '#c95e00',
    blossom: '#ffb347',
    crystal: '#ffd34a',
    coin: '#ffcf3f',
    rings: [0xff8c1a, 0xff4d9d, 0x9d4edd, 0xffd34a, 0x2ec4b6, 0xffb347],
    look: {
      id: 'type-marigold-festival', name: 'Marigold Festival',
      skyTop: 0x1e0a3d, skyMid: 0x4a1e6e, skyBot: 0x8a2a6e, fog: 0x4a1e5e,
      track: [0x8a2ea0, 0xd63384, 0xff8c1a, 0x5e1f7a, 0xffb347],
      rail: [0xd63384, 0xff8c1a, 0xffd34a, 0x2ec4b6], accent: 0xff8c1a,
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
    id: 'lantern-festival',
    name: 'Lantern Festival',
    icon: '🏮',
    blurb: 'A lantern-lit street at night: red and gold lanterns, pagodas, cherry blossom and a red track.',
    collectible: 'Gold star coins',
    decor: 'Lanterns, pagodas, cherry blossom and lion dancers',
    card: '#7a0f14',
    cardInk: '#ffe9a8',
    accent: '#ffb347',
    sky: '#1a1033',
    fog: '#4a1420',
    grass: '#a4161a',
    grassAlt: '#8a1116',
    dirt: '#6b3410',
    rock: '#d62828',
    rockDark: '#5e0a10',
    leaf: '#e86a92',
    leafDark: '#b03a5e',
    blossom: '#ffd1dc',
    crystal: '#ffd34a',
    coin: '#ffd34a',
    rings: [0xffd34a, 0xff6b35, 0xff9eb5, 0x2ec4b6, 0xffe9a8, 0xe63946],
    look: {
      id: 'type-lantern-festival', name: 'Lantern Festival',
      skyTop: 0x120a2e, skyMid: 0x3d1454, skyBot: 0x7a1e3d, fog: 0x4a1420,
      track: [0xa4161a, 0xd62828, 0xffd34a, 0x8a1116, 0x2a9d8f],
      rail: [0xffd34a, 0xe63946, 0xffb347, 0x2a9d8f], accent: 0xffb347,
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
    id: 'ice-castle',
    name: 'Ice Castle',
    icon: '🏰',
    blurb: 'A sparkling ice castle under the aurora: candy-cane rails, snowflakes, Christmas trees and gifts.',
    collectible: 'Star coins',
    decor: 'Ice towers, candy canes, snowflakes and gift boxes',
    card: '#dff6ff',
    cardInk: '#14507a',
    accent: '#38b6e8',
    sky: '#16265e',
    fog: '#bfefff',
    grass: '#eaf9ff',
    grassAlt: '#cfefff',
    dirt: '#7fb2d9',
    rock: '#a8e6ff',
    rockDark: '#4a7ab5',
    leaf: '#2e8b62',
    leafDark: '#1d6445',
    blossom: '#ffb3d9',
    crystal: '#b3f0ff',
    coin: '#ffd34a',
    rings: [0xe63946, 0xffffff, 0x7ce8ff, 0xffd34a, 0x2e8b62, 0xffb3d9],
    look: {
      id: 'type-ice-castle', name: 'Ice Castle',
      skyTop: 0x0d1a4a, skyMid: 0x2a5e8a, skyBot: 0x7ce8c8, fog: 0xbfefff,
      track: [0xeaf9ff, 0xbfefff, 0x8fd4ff, 0xd8f7eb, 0xffe0f0],
      rail: [0xe63946, 0xffffff, 0x2e8b62, 0xffd34a], accent: 0x38b6e8,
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
  {
    id: 'toy-workshop',
    name: 'Toy Workshop',
    icon: '⚙',
    blurb: 'A cosy toy workshop: warm wood, conveyor belts of gifts, gears, nutcrackers and candy-cane rails.',
    collectible: 'Star coins',
    decor: 'Gift boxes, gears, nutcrackers and Christmas trees',
    card: '#f7e3c3',
    cardInk: '#6b3410',
    accent: '#c0392b',
    sky: '#f2d8a7',
    fog: '#f7e3c3',
    grass: '#b98a5e',
    grassAlt: '#a67c52',
    dirt: '#8a5a2f',
    rock: '#d9a05b',
    rockDark: '#6b4a2f',
    leaf: '#2e7d4f',
    leafDark: '#1d5c38',
    blossom: '#e74c3c',
    crystal: '#ffd34a',
    coin: '#ffd34a',
    rings: [0xe74c3c, 0x2e7d4f, 0xffd34a, 0xffffff, 0xff9eb5, 0x38b6e8],
    look: {
      id: 'type-toy-workshop', name: 'Toy Workshop',
      skyTop: 0xd9a05b, skyMid: 0xf2d8a7, skyBot: 0xfff3d8, fog: 0xf7e3c3,
      track: [0xb98a5e, 0xd9a05b, 0x8a5a2f, 0xf7e3c3, 0xe8c88a],
      rail: [0xe74c3c, 0xffffff, 0x2e7d4f, 0xffd34a], accent: 0xc0392b,
    },
  },
  {
    id: 'holiday-train',
    name: 'Holiday Train',
    icon: '🚂',
    blurb: 'A snowy train station at night: a steam train, candy-cane rails, gifts, bells and the aurora.',
    collectible: 'Star coins and bells',
    decor: 'Steam train, clock tower, gifts and Christmas trees',
    card: '#143d2b',
    cardInk: '#ffe9a8',
    accent: '#e74c3c',
    sky: '#12244d',
    fog: '#d8ecff',
    grass: '#ffffff',
    grassAlt: '#e3f2ff',
    dirt: '#6b4a2f',
    rock: '#cfe9ff',
    rockDark: '#5e7a8a',
    leaf: '#1d6445',
    leafDark: '#12402c',
    blossom: '#e74c3c',
    crystal: '#ffd34a',
    coin: '#ffd34a',
    rings: [0xffd34a, 0xe74c3c, 0x2e8b62, 0xffffff, 0xffb347, 0x7ce8ff],
    look: {
      id: 'type-holiday-train', name: 'Holiday Train',
      skyTop: 0x0d1a3d, skyMid: 0x1e3a6e, skyBot: 0x3ddc97, fog: 0xd8ecff,
      track: [0xffffff, 0xe3f2ff, 0xb98a5e, 0x6b4a2f, 0xd8f7eb],
      rail: [0xe74c3c, 0x2e8b62, 0xffffff, 0xffd34a], accent: 0xe74c3c,
    },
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
