/**
 * Catalog: the Sprite Hollow universe (from hollow.js) plus trails, boards and
 * daily missions. Everything the run, the collection book and the codex read.
 */
import {
  SPECIES,
  BIOMES,
  RARITIES,
  RARITY_KEYS,
  POWERUPS,
  TYPES,
  TYPE_BY_ID,
  SHINIES,
  SHINY_BY_ID,
  ABILITIES,
  ABILITY_IDS,
  STAGES,
  SKILLS,
  WEATHERS,
  CURRENCIES,
  SPECIALS,
  ORB_PACK,
  getSpecies,
  getPuffle,
  puffleId,
  rollWild,
  stageForXp,
  vivid,
  ELEMENTS,
  TYPE_ELEMENT,
  elementOfType,
  SPRINKLEPUFF,
  CAPS,
  CAP_BY_ID,
  capForRealm,
  EGGS,
  EGG_BY_ID,
  STYLES,
  STYLE_BY_ID,
  PUFFLE_PATTERNS,
} from './hollow.js';

export {
  SPECIES,
  BIOMES,
  RARITIES,
  RARITY_KEYS,
  POWERUPS,
  TYPES,
  TYPE_BY_ID,
  SHINIES,
  SHINY_BY_ID,
  ABILITIES,
  ABILITY_IDS,
  STAGES,
  SKILLS,
  WEATHERS,
  CURRENCIES,
  SPECIALS,
  ORB_PACK,
  getSpecies,
  getPuffle,
  puffleId,
  rollWild,
  stageForXp,
  vivid,
  ELEMENTS,
  TYPE_ELEMENT,
  elementOfType,
  SPRINKLEPUFF,
  CAPS,
  CAP_BY_ID,
  capForRealm,
  EGGS,
  EGG_BY_ID,
  STYLES,
  STYLE_BY_ID,
  PUFFLE_PATTERNS,
};

const TRAIL_EFFECTS = {
  sakura: 'petals', sparkle: 'sparks', smoke: 'smoke', rainbow: 'ribbon',
  starfall: 'sparks', confetti: 'confetti', fire: 'fire', pinkfire: 'fire',
  'fire-blue': 'fire', 'fire-green': 'fire', 'fire-purple': 'fire', 'fire-rainbow': 'fire',
  lightning: 'lightning', 'lightning-blue': 'lightning', 'lightning-purple': 'lightning',
  'lightning-pink': 'lightning', 'lightning-green': 'lightning', 'lightning-red': 'lightning',
  'lightning-rainbow': 'lightning', cherryblossom: 'petals', bubble: 'bubbles', glitch: 'glitch',
  aurora: 'ribbon', frost: 'frost', lava: 'embers', shadow: 'smoke',
  cosmic: 'orbit', neon: 'glitch', golden: 'sparks', crystal: 'orbit',
  candy: 'confetti', nature: 'petals', dream: 'ribbon', ocean: 'bubbles',
  time: 'orbit', spirit: 'smoke',
  lightfall: 'rain', rosebeam: 'rain', rainbowfall: 'rain', sunfall: 'rain',
};

export const TRAILS = [
  { id: 'sakura', name: 'Sakura Drift', price: 0, currency: 'coins', colors: [0xff9ad5, 0xffd0e6, 0xff6fae] },
  { id: 'sparkle', name: 'Stardust', price: 200, currency: 'coins', colors: [0xffeaa3, 0xffffff, 0xffc23c] },
  { id: 'smoke', name: 'Hollow Smoke', price: 350, currency: 'coins', colors: [0xb9a8ff, 0x8f7ad6, 0xe0d6ff] },
  { id: 'rainbow', name: 'Rainbow Wish', price: 600, currency: 'coins', colors: [0xff5f7f, 0xffa25f, 0xffe45f, 0x7ef0a0, 0x5fd0ff, 0x8f8fff, 0xd07fff] },
  // A full seven-colour ribbon, sold for gems.
  { id: 'prismtrail', name: 'Prism Ribbon', price: 60, currency: 'blossoms', colors: [0xff2f6f, 0xff6a3a, 0xffb02f, 0xffe84a, 0x7ef08a, 0x3fe0d0, 0x4aa8ff, 0xa06bff] },
  { id: 'starfall', name: 'Starfall', price: 950, currency: 'coins', colors: [0x8fd8ff, 0xffffff, 0x6fb0ff] },
  { id: 'confetti', name: 'Confetti Trail', price: 300, currency: 'coins', colors: [0xff6f8f, 0xffd34a, 0x7ef0a0, 0x7ec8ff, 0xc6a8ff] },
  { id: 'fire', name: 'Fire Trail', price: 450, currency: 'coins', colors: [0xff4a1c, 0xff8a2a, 0xffd34a] },
  { id: 'pinkfire', name: 'Pink Fire Trail', price: 500, currency: 'coins', colors: [0xff6fae, 0xff9ecf, 0xffc0e0] },
  { id: 'lightning', name: 'Lightning Trail', price: 550, currency: 'coins', colors: [0xfff3a8, 0xffffff, 0xffe066] },
  { id: 'cherryblossom', name: 'Cherry Blossom Trail', price: 400, currency: 'coins', colors: [0xffb3d9, 0xffd0e6, 0xff9ad5] },
  { id: 'bubble', name: 'Bubble Trail', price: 350, currency: 'coins', colors: [0x8fd8ff, 0xc6f6ff, 0xffffff] },
  { id: 'glitch', name: 'Glitch Trail', price: 700, currency: 'coins', colors: [0xc6ff4a, 0xff6fd8, 0x6ff0ff, 0xffd34a] },
  { id: 'aurora', name: 'Aurora Trail', price: 800, currency: 'coins', colors: [0xa8fff0, 0xc6b0ff, 0xff9ecf, 0x8ff0ff] },
  { id: 'frost', name: 'Frost Trail', price: 450, currency: 'coins', colors: [0xd8f6ff, 0xffffff, 0xa8f0ff] },
  { id: 'lava', name: 'Lava Trail', price: 500, currency: 'coins', colors: [0xff6a3c, 0xffa06a, 0xffd34a] },
  { id: 'shadow', name: 'Shadow Trail', price: 600, currency: 'coins', colors: [0x6f5a9c, 0x9d7bff, 0xb9a8ff] },
  { id: 'cosmic', name: 'Cosmic Trail', price: 750, currency: 'coins', colors: [0xa89aff, 0xc6b8ff, 0xffd6ff] },
  { id: 'neon', name: 'Neon Trail', price: 650, currency: 'coins', colors: [0x2ff0c8, 0x5fffd0, 0x8cffe8] },
  { id: 'golden', name: 'Golden Trail', price: 900, currency: 'blossoms', colors: [0xffd34a, 0xffe6a8, 0xfff3b0] },
  { id: 'crystal', name: 'Crystal Trail', price: 850, currency: 'coins', colors: [0x8ff0ff, 0xc6a8ff, 0xffffff] },
  { id: 'candy', name: 'Candy Trail', price: 400, currency: 'coins', colors: [0xff9ecf, 0xffd36e, 0xff6fae] },
  { id: 'nature', name: 'Nature Trail', price: 400, currency: 'coins', colors: [0x63d24a, 0x9dff7a, 0xc6ffd6] },
  { id: 'dream', name: 'Dream Trail', price: 550, currency: 'coins', colors: [0xe0d0ff, 0xc6b8e8, 0xffd6ff] },
  { id: 'ocean', name: 'Ocean Trail', price: 500, currency: 'coins', colors: [0x3fa8e0, 0x8fd8f0, 0xc6f6ff] },
  { id: 'time', name: 'Time Trail', price: 700, currency: 'coins', colors: [0xc6b8e8, 0xd8c8ff, 0xe0d6ff] },
  { id: 'spirit', name: 'Spirit Trail', price: 600, currency: 'coins', colors: [0xc8b6ff, 0xe4d8ff, 0xffffff] },
  { id: 'lightfall', name: 'Lightfall Trail', price: 700, currency: 'coins', colors: [0x2fe8ff, 0x8ff7ff, 0x1f9fff] },
  { id: 'rosebeam', name: 'Rosebeam Trail', price: 750, currency: 'coins', colors: [0xff2f9f, 0xff7fc8, 0xffd0ea] },
  { id: 'rainbowfall', name: 'Rainbow Rain Trail', price: 900, currency: 'coins', colors: [0x5fdc4e, 0xffe84a, 0xff8a2a, 0xff2f6a, 0xff2f9f] },
  { id: 'sunfall', name: 'Sunfall Trail', price: 800, currency: 'coins', colors: [0xb6ff4a, 0xffd24a, 0xff9a2a, 0xffe6a8] },
  // Fire ground trails in every colour: painted flames with flickering edges.
  { id: 'fire-blue', name: 'Blue Fire Trail', price: 650, currency: 'coins', colors: [0x2a7fff, 0x3fc8ff, 0xbdf3ff] },
  { id: 'fire-green', name: 'Green Fire Trail', price: 650, currency: 'coins', colors: [0x2ee66b, 0x8dff57, 0xeaffb0] },
  { id: 'fire-purple', name: 'Purple Fire Trail', price: 700, currency: 'coins', colors: [0x8a3ffc, 0xc65cff, 0xffb0ff] },
  { id: 'fire-rainbow', name: 'Rainbow Fire Trail', price: 1200, currency: 'coins', colors: [0xff3b30, 0xff9500, 0xffd60a, 0x32d74b, 0x0a84ff, 0xbf5af2] },
  // Lightning ground trails: a jagged electric arc painted on the track.
  { id: 'lightning-blue', name: 'Blue Lightning Trail', price: 700, currency: 'coins', colors: [0x3fc8ff, 0xbdf3ff, 0xffffff] },
  { id: 'lightning-purple', name: 'Purple Lightning Trail', price: 700, currency: 'coins', colors: [0xa06bff, 0xd8b0ff, 0xffffff] },
  { id: 'lightning-pink', name: 'Pink Lightning Trail', price: 700, currency: 'coins', colors: [0xff4fd8, 0xffb0ec, 0xffffff] },
  { id: 'lightning-green', name: 'Green Lightning Trail', price: 700, currency: 'coins', colors: [0x3dff8a, 0xb0ffd0, 0xffffff] },
  { id: 'lightning-red', name: 'Red Lightning Trail', price: 750, currency: 'coins', colors: [0xff3b30, 0xff9a8a, 0xffffff] },
  { id: 'lightning-rainbow', name: 'Rainbow Lightning Trail', price: 1300, currency: 'coins', colors: [0xff3b30, 0xff9500, 0xffd60a, 0x32d74b, 0x0a84ff, 0xbf5af2] },
].map((trail) => ({ ...trail, effect: TRAIL_EFFECTS[trail.id] }));

// The four boards the player can buy.
const SHOP_BOARDS = [
  { id: 'petal', name: 'Petal Board', price: 0, currency: 'coins', deck: '#ffb3d4', rim: '#ff5f9e', glow: '#ffd0e6' },
  { id: 'cloud', name: 'Cloud Board', price: 500, currency: 'coins', deck: '#e6f7ff', rim: '#8fd0ff', glow: '#ffffff' },
  { id: 'crystal', name: 'Crystal Board', price: 1200, currency: 'coins', deck: '#dcc4ff', rim: '#8f5fff', glow: '#e8d8ff' },
  { id: 'aurora', name: 'Aurora Board', price: 2500, currency: 'coins', deck: '#a8fff0', rim: '#3fd0d6', glow: '#c6fff6' },
];

const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);

/** A floor skin name as a board name: 'candyTile' reads as 'Candy Tile'. */
const prettySkinName = (name) =>
  name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Every floor skin in the game, by name. The names match the floor skins in
 * world.js, so a floor board wears the same picture as the floor under it.
 */
export const FLOOR_SKIN_NAMES = [
  'gummy', 'sugar', 'rainbow', 'nebula', 'pixel', 'ember', 'light', 'rose', 'wood',
  'blush', 'iridescent', 'caustics', 'sunlitSea', 'candyTile', 'gumdrop', 'gummyBear',
  'goldStar', 'gingham', 'bokeh', 'redStreak', 'leopard', 'butterfly', 'halftone',
  'redCloud', 'rainbowDrip', 'pastelChecker', 'puffyStar', 'gummyHeart', 'sweetShop',
  'pastelFruit', 'galaxySwirl', 'kawaii', 'crochet', 'teddy', 'butterflyGlow', 'bubble',
  'nebulaWash', 'starCloud', 'pastelBurst', 'rainbowSpiral', 'candyCuddle', 'candyFruit',
  'candyStar', 'rainbowGummy', 'marshmallowSwirl', 'buttercream', 'rainbowRoad',
  'crochetRainbow', 'starDust', 'rainbowNebula', 'glitterWave', 'vaporCloud', 'puzzle',
  'toyBrick', 'rainbowBrick', 'bubbleGlitter', 'rainbowMist', 'moonCloud', 'lightRibbon',
  'gemSparkle', 'swirlBow', 'violetNebula', 'flutterDust', 'petalFrost', 'glossStar',
  'rainbowBeam', 'glitterSpiral', 'cosmicJelly', 'mallowGlitter', 'pearlBubble',
  'glitterSilk', 'leopardPastel', 'tieDyePop', 'checkerGloss', 'wishCloud', 'lullabyStar',
  'prismSmoke', 'spectrumCloud', 'opalGlass', 'silkMarble', 'wishStarTile', 'sashStar',
  'sorbetFluff', 'rainbowSwirlGlow', 'moonStarGlow', 'planetPuff', 'orchidDream',
  'bubbleGlow', 'starShine', 'glitterMarble', 'pastelRay', 'jigsawPastel',
  'brickStudsPastel', 'rainbowBrickGlow', 'checkerSoft', 'pastelSky', 'toyBlockPop',
  'toyTrain', 'toyBalloon', 'toyDino', 'toyRocket', 'toyCrayon', 'toyRobot', 'toyKite',
  'toyBall', 'toyBubbles', 'violetNebulaDrift', 'deepStarField', 'rainbowGalaxyBand',
  'marbledNebulaCloud', 'pastelCloudway', 'berrySwirlFloor', 'crochetCosmos', 'sugarRush',
  'bubblegumBayou', 'neonNectar', 'opalTundra', 'cinnamonSpire', 'lagoonLace',
  'peachParfait', 'mintMeridian', 'violetVortex', 'roseReef', 'lemonLane', 'frostFern',
  'amberAutumn', 'pearlPier', 'glitterSwirl', 'iridescentRibbon', 'candyMoonDrift',
  'candyflossNebula', 'starglitterGalaxy', 'gummyStarSky', 'fruitParadeGloss',
  'woolCosmos', 'mallowSwirl', 'creamRainbow', 'woolRainbow', 'cuddleCloud',
  // The six coats the player sent pictures for: mossy bark, a violet galaxy,
  // candy cane, iridescent chrome, steampunk brass and gold coins.
  'coat-moss', 'coat-galaxy', 'coat-candycane', 'coat-chrome', 'coat-steam', 'coat-coins',
  'coat-cloud', 'coat-biolum',
];

/**
 * One free board for every Puffle skin. The deck takes the Puffle's own body
 * colour, the rim its fluff colour and the glow its aura, so each skin rides
 * a board in its own colours.
 */
const SKIN_BOARDS = SPECIES.map((s) => ({
  id: `skin-${s.id}`,
  name: `${s.name} Board`,
  price: 0,
  currency: 'coins',
  deck: hex(s.body?.[0] ?? 0xffb3d4),
  rim: hex(s.body?.[1] ?? 0xff5f9e),
  glow: hex(s.aura ?? s.fluff ?? 0xffd0e6),
  skin: true,
}));

/**
 * One free board for every floor skin. The deck takes the floor's own picture,
 * so the board wears the same pattern as the floor under it.
 */
const FLOOR_BOARDS = FLOOR_SKIN_NAMES.map((name) => ({
  id: `floor-${name}`,
  name: `${prettySkinName(name)} Board`,
  price: 0,
  currency: 'coins',
  deck: '#f4e6ff',
  rim: '#c6a8ff',
  glow: '#ffffff',
  floor: name,
}));

// Candy boards for the shop. Each one paints a sweet design on its deck.
const CANDY_BOARDS = [
  { id: 'candy-stripe', name: 'Candy Stripe Board', price: 600, currency: 'coins', deck: '#ffffff', rim: '#ff4d94', glow: '#ffd6e8', design: 'stripes', accents: ['#ff4d94', '#ffffff'] },
  { id: 'sprinkle-rush', name: 'Sprinkle Rush Board', price: 700, currency: 'coins', deck: '#fff4fb', rim: '#8fd8ff', glow: '#ffffff', design: 'sprinkles', accents: ['#ff4d94', '#ffe066', '#8ff0a8'] },
  { id: 'lollipop-swirl', name: 'Lollipop Swirl Board', price: 900, currency: 'coins', deck: '#ffffff', rim: '#b65cff', glow: '#e6d1ff', design: 'swirl', accents: ['#b65cff', '#ff9fd6'] },
  { id: 'mint-wafer', name: 'Mint Wafer Board', price: 1000, currency: 'coins', deck: '#5b3a29', rim: '#7dffd0', glow: '#c9fff0', design: 'wafer', accents: ['#7dffd0', '#ffffff'] },
  { id: 'donut-glaze', name: 'Donut Glaze Board', price: 1400, currency: 'coins', deck: '#ffc6e0', rim: '#ffffff', glow: '#ffe4f1', design: 'donut', accents: ['#ff7ab8', '#ffffff', '#ffe066'] },
  { id: 'fizz-soda', name: 'Fizz Soda Board', price: 1600, currency: 'coins', deck: '#3fd0ff', rim: '#ff3b6b', glow: '#bff1ff', design: 'bubbles', accents: ['#ffffff'] },
  { id: 'gummy-bear', name: 'Gummy Bear Board', price: 1800, currency: 'coins', deck: '#8ff0a8', rim: '#ffe066', glow: '#e6ffd1', design: 'gummy', accents: ['#ff7ab8', '#ffe066', '#8fd8ff'] },
  { id: 'rainbow-candy', name: 'Rainbow Candy Board', price: 2200, currency: 'coins', deck: '#ffffff', rim: '#ff7ab8', glow: '#ffffff', design: 'rainbow', accents: ['#ff4d94', '#ffe066', '#8ff0a8', '#8fd8ff', '#b65cff'] },
];

export const BOARDS = [...SHOP_BOARDS, ...CANDY_BOARDS, ...SKIN_BOARDS, ...FLOOR_BOARDS];

/** The boards sold in the shop; every other board is free. */
export const SHOP_BOARD_IDS = [...SHOP_BOARDS, ...CANDY_BOARDS].map((b) => b.id);

/** True when the board is free to use, so it needs no buying. */
export const isFreeBoard = (id) => !SHOP_BOARD_IDS.includes(id);

export const MISSION_POOL = [
  { type: 'blossoms', label: 'Collect {n} crystals', targets: [30, 45, 60], reward: { coins: 70, boosters: 1 } },
  { type: 'coins', label: 'Grab {n} candy stars', targets: [35, 55, 75], reward: { coins: 90, boosters: 1 } },
  { type: 'distance', label: 'Roll {n} m in one run', targets: [300, 450, 600], reward: { blossoms: 2, boosters: 1 } },
  { type: 'gates', label: 'Clear {n} realm portals', targets: [2, 3, 5], reward: { keys: 1, boosters: 1 } },
  { type: 'board', label: 'Ride a board {n} times', targets: [1, 2, 3], reward: { coins: 60, boosters: 1 } },
  { type: 'wild', label: 'Befriend {n} wild puffles', targets: [1, 2, 3], reward: { dust: 2, boosters: 1 } },
  { type: 'pickups', label: 'Gather {n} stars & crystals', targets: [70, 100, 140], reward: { blossoms: 1, boosters: 1 } },
];

const hash = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export function missionDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function missionWeekKey(d = new Date()) {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return missionDateKey(monday);
}

/** Deterministic three missions for a given day. */
export function makeDailyMissions(dateKey = missionDateKey()) {
  const seed = hash(dateKey);
  const picks = [...MISSION_POOL];
  const chosen = [];
  for (let i = 0; i < 3 && picks.length; i++) {
    const idx = (seed >>> (i * 5)) % picks.length;
    chosen.push(picks.splice(idx, 1)[0]);
  }
  return chosen.map((m, i) => {
    const target = m.targets[(seed >>> (i * 3)) % m.targets.length];
    return {
      id: `${dateKey}-${m.type}`,
      type: m.type,
      label: m.label.replace('{n}', target),
      target,
      progress: 0,
      done: false,
      reward: m.reward,
    };
  });
}

const WEEKLY_MISSION_POOL = [
  { type: 'distance', label: 'Reach {n} m in a run', targets: [2500, 4000, 6000], reward: { coins: 250, boosters: 2 } },
  { type: 'coins', label: 'Collect {n} stars', targets: [250, 400, 600], reward: { coins: 300 } },
  { type: 'wild', label: 'Meet {n} wild Puffles', targets: [2, 3, 5], reward: { blossoms: 6 } },
  { type: 'gates', label: 'Clear {n} biome portals', targets: [5, 8, 12], reward: { keys: 1, coins: 150 } },
  { type: 'board', label: 'Ride a board {n} times', targets: [3, 5, 8], reward: { blossoms: 5 } },
  { type: 'pickups', label: 'Gather {n} stars and crystals', targets: [250, 400, 600], reward: { coins: 200, blossoms: 3 } },
];

/** Three deterministic weekly challenges; progress resets when the week changes. */
export function makeWeeklyMissions(weekKey = missionWeekKey()) {
  const seed = hash(`${weekKey}-weekly`);
  const picks = [...WEEKLY_MISSION_POOL];
  const chosen = [];
  for (let i = 0; i < 3 && picks.length; i++) {
    const idx = (seed >>> (i * 5)) % picks.length;
    chosen.push(picks.splice(idx, 1)[0]);
  }
  return chosen.map((m, i) => {
    const target = m.targets[(seed >>> (i * 3)) % m.targets.length];
    return {
      id: `${weekKey}-weekly-${m.type}`,
      type: m.type,
      label: m.label.replace('{n}', target),
      target,
      progress: 0,
      done: false,
      reward: m.reward,
    };
  });
}

export const getTrail = (id) => TRAILS.find((t) => t.id === id) || TRAILS[0];
export { RUSH_VARIANTS, VARIANT_FINISHES, getVariant, BIOME_THEMES, biomeTheme, RUSH_MODE } from './rush-features.js';
export const getBoard = (id) => BOARDS.find((b) => b.id === id) || BOARDS[0];

/**
 * Level floors sold for cherry blossom coins. Each id matches the floor skin
 * name in world.js; the floor joins the random pool once it is bought.
 */
export const FLOOR_SHOP = [
  { id: 'cosmicJelly', name: 'Cosmic Jelly', price: 15, currency: 'blossoms', colors: ['#ff9ad8', '#b98aff', '#7ac8ff'], blurb: 'Ringed planets, gold moons and glitter waves across pastel space.' },
  { id: 'mallowGlitter', name: 'Mallow Twirl', price: 22, currency: 'blossoms', colors: ['#ffa8dc', '#c9a8ff', '#9edcff'], blurb: 'A soft marshmallow swirl crusted with sugar and tiny stars.' },
  { id: 'pearlBubble', name: 'Pearl Bubbles', price: 30, currency: 'blossoms', colors: ['#b8f4e8', '#ffc6e8', '#d0c8ff'], blurb: 'Pearl glitter rain with floating rainbow soap bubbles.' },
  { id: 'glitterSilk', name: 'Glitter Silk', price: 40, currency: 'blossoms', colors: ['#ff5ec8', '#5ee0a0', '#5aa8ff'], blurb: 'Bright silk ribbons of rainbow, veined with gold glitter.' },
];

export const getFloor = (id) => FLOOR_SHOP.find((f) => f.id === id) || FLOOR_SHOP[0];

/**
 * Floors that only join the random pool on set days or at set hours.
 * `when` is 'weekend', 'day', 'sunset' or 'night'; the day check uses the
 * real calendar and the hour check uses the game's own day/sunset/night switch.
 */
export const TIME_FLOORS = [
  { id: 'leopardPastel', name: 'Leopard Candy', when: 'weekend', label: 'WEEKENDS', colors: ['#bff4ec', '#d8c8ff', '#ffc2ea'], blurb: 'Pastel leopard spots that only roam on Saturday and Sunday.' },
  { id: 'checkerGloss', name: 'Day Checker', when: 'day', label: 'DAY', colors: ['#bff4ea', '#cfe0ff', '#ffd6ee'], blurb: 'Big glossed pastel squares for daytime runs.' },
  { id: 'tieDyePop', name: 'Sunset Tie-Dye', when: 'sunset', label: 'SUNSET', colors: ['#ffc2ea', '#c9a8ff', '#ffe0a8'], blurb: 'Soft rainbow tie-dye that blooms at sunset.' },
  { id: 'wishCloud', name: 'Wish Cloud', when: 'night', label: 'NIGHT', colors: ['#c08aff', '#8a7af0', '#ff9ad8'], blurb: 'A violet cloud of gold stars and moons for night runs.' },
];

/** True when a time floor can appear right now. */
export const timeFloorOpen = (floor, mood = 'day', now = new Date()) =>
  floor.when === 'weekend' ? [0, 6].includes(now.getDay()) : floor.when === mood;

export const CURRENCY_NAME = { coins: 'coins', blossoms: 'blossoms', keys: 'tokens', shards: 'shards', dust: 'dust', crystals: 'crystals', boosters: 'boosters', fragments: 'fragments' };

export const PRICE_LABEL = (item) =>
  item.price === 0 ? 'Free' : `${item.price} ${CURRENCY_NAME[item.currency] || item.currency}`;

// Procedural Puffle Rush cosmos: generated on demand, not stored as million-row arrays.
export {
  COSMOS_COUNTS,
  cosmosBloodline,
  cosmosGalaxy,
  cosmosWorld,
  cosmosDish,
  cosmosPowerUpForWorld,
  scanCosmosBloodlines,
  cosmosBiome,
} from './cosmos-catalog.js';
