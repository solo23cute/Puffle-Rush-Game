/**
 * Deterministic, on-demand Puffle Rush cosmos catalog.
 * No million-row arrays or per-world asset bundles are allocated.
 */
export const COSMOS_COUNTS = Object.freeze({
  bloodlines: 1_000_000,
  galaxies: 100,
  worlds: 10_000,
  dishes: 400,
  worldsPerGalaxy: 100,
  bloodlinesPerWorld: 100,
  bloodlinesPerFamily: 10,
});

const STEMS = ['Star', 'Moon', 'Nova', 'Void', 'Frost', 'Ember', 'Tide', 'Grove', 'Storm', 'Prism'];
const MIDDLES = ['whisper', 'bloom', 'spark', 'drift', 'glimmer', 'song', 'flare', 'dream', 'dancer', 'keeper'];
const ENDINGS = ['ling', 'puff', 'kin', 'let', 'wing', 'tail', 'heart', 'glow', 'sprite', 'bound'];
const SUFFIX_A = ['', 'a', 'ion', 'is', 'yx', 'ora', 'ine', 'ath', 'ul', 'eth'];
const SUFFIX_B = ['en', 'ar', 'um', 'elle', 'oth', 'ix', 'une', 'ael', 'ys', 'or'];
const SUFFIX_C = ['ic', 'al', 'ine', 'or', 'ara', 'eon', 'ith', 'us', 'ym', 'ath'];
const token = (index, suffixes) => STEMS[Math.floor(index / 10)] + suffixes[index % 10];
const ELEMENTS = ['star', 'moon', 'crystal', 'void', 'frost', 'ember', 'tide', 'grove', 'storm', 'prism'];
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'ancient', 'divine', 'cosmic', 'celestial'];
const COLORS = ['#ffd75e', '#b39dff', '#8fe4f0', '#8fd98f', '#ff9ec4', '#ff8a5c', '#5aa9e6', '#c6a8ff', '#dfe9ff', '#fff6c9'];
const WEATHER = ['Starfall', 'Aurora Winds', 'Cosmic Rain', 'Meteor Shower', 'Nebula Mist'];
const WORLD_SUFFIXES = ['Reach', 'Deep', 'Haven', 'Drift', 'Cradle', 'Vale', 'Garden', 'Crossing', 'Sanctum', 'Frontier'];
const DISH_BASES = ['Moonberry', 'Starfruit', 'Crystal', 'Ember', 'Tide', 'Grove', 'Storm', 'Prism', 'Void', 'Nova', 'Honey', 'Frost', 'Solar', 'Lunar', 'Comet', 'Dusk', 'Dawn', 'Mist', 'Coral', 'Amber'];
const DISH_STYLES = ['Tart', 'Pie', 'Stew', 'Sorbet', 'Broth', 'Cake', 'Roll', 'Jam', 'Fizz', 'Latte', 'Pudding', 'Skewer', 'Bun', 'Cream', 'Tea', 'Crisp', 'Muffin', 'Soup', 'Gelato', 'Toast'];
// These are all existing Puffle Rush power-up IDs in hollow.js.
const DISH_EFFECTS = ['magnet', 'shield', 'boost', 'freeze', 'spring', 'glide', 'dash', 'collector', 'rainbowDash', 'doubleRewards'];

function hash32(value) {
  let x = (Number(value) >>> 0) || 1;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

function boundedId(value, max) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return 1;
  return ((Math.max(1, n) - 1) % max) + 1;
}

function colorAt(seed, shift = 0) {
  return COLORS[(seed >>> shift) % COLORS.length];
}

/** Stable Puffle identity and cosmetic genome for any bloodline ID (1..1,000,000). */
export function cosmosBloodline(id) {
  const bloodlineId = boundedId(id, COSMOS_COUNTS.bloodlines);
  const seed = hash32(bloodlineId);
  const elementIndex = (bloodlineId - 1) % ELEMENTS.length;
  const worldId = Math.floor((bloodlineId - 1) / COSMOS_COUNTS.bloodlinesPerWorld) + 1;
  const galaxyId = Math.floor((worldId - 1) / COSMOS_COUNTS.worldsPerGalaxy) + 1;
  const n = bloodlineId - 1;
  const name = token(n % 100, SUFFIX_A) + ' ' + token(Math.floor(n / 100) % 100, SUFFIX_B) + ' ' + token(Math.floor(n / 10_000) % 100, SUFFIX_C);
  const body = [colorAt(seed), colorAt(seed, 5)];
  return {
    id: `cosmos.bloodline.${bloodlineId}`,
    bloodlineId,
    name,
    element: ELEMENTS[elementIndex],
    rarity: RARITIES[seed % RARITIES.length],
    body,
    fluff: body[0],
    belly: '#fff0f6',
    cheek: '#ffb3c9',
    iris: colorAt(seed, 9),
    crystal: body[1],
    aura: body[1],
    accessory: ['crystal', 'crown', 'star', 'halo', 'leaf', 'comet'][seed % 6],
    familyId: Math.floor((bloodlineId - 1) / COSMOS_COUNTS.bloodlinesPerFamily) + 1,
    modelFamilyId: ((bloodlineId - 1) % 300) + 1,
    galaxyId,
    worldId,
    stats: {
      speed: 1 + ((seed >>> 3) % 16) / 100,
      luck: 1 + ((seed >>> 11) % 20) / 100,
      charm: 1 + ((seed >>> 19) % 20) / 100,
    },
    skill: ['Nova Burst', 'Gravity Warp', 'Starbeam', 'Tide Surge', 'Prism Ward'][seed % 5],
  };
}

/** Galaxy metadata; each galaxy owns exactly 100 stable world IDs. */
export function cosmosGalaxy(id) {
  const galaxyId = boundedId(id, COSMOS_COUNTS.galaxies);
  const element = ELEMENTS[(galaxyId - 1) % ELEMENTS.length];
  const seed = hash32(galaxyId * 7919);
  return {
    id: galaxyId,
    key: `cosmos.galaxy.${galaxyId}`,
    name: `${STEMS[(galaxyId - 1) % STEMS.length]} ${MIDDLES[(seed >>> 5) % MIDDLES.length]} Spiral ${galaxyId}`,
    element,
    worldStart: (galaxyId - 1) * COSMOS_COUNTS.worldsPerGalaxy + 1,
    worldEnd: galaxyId * COSMOS_COUNTS.worldsPerGalaxy,
    color: colorAt(seed),
    weather: WEATHER[seed % WEATHER.length],
    powerEffect: DISH_EFFECTS[(galaxyId - 1) % DISH_EFFECTS.length],
  };
}

/** World metadata is generated on demand and is safe to use as a portal destination. */
export function cosmosWorld(id) {
  const worldId = boundedId(id, COSMOS_COUNTS.worlds);
  const galaxyId = Math.floor((worldId - 1) / COSMOS_COUNTS.worldsPerGalaxy) + 1;
  const galaxy = cosmosGalaxy(galaxyId);
  const seed = hash32(worldId * 104729);
  const dishId = ((worldId - 1) % COSMOS_COUNTS.dishes) + 1;
  return {
    id: worldId,
    key: `cosmos.world.${worldId}`,
    name: `${STEMS[(seed >>> 2) % STEMS.length]} ${WORLD_SUFFIXES[(seed >>> 8) % WORLD_SUFFIXES.length]} ${worldId}`,
    galaxyId,
    galaxy: galaxy.name,
    element: ELEMENTS[(worldId - 1) % ELEMENTS.length],
    level: worldId,
    biome: `${galaxy.element}-${ELEMENTS[(worldId - 1) % ELEMENTS.length]}`,
    weather: WEATHER[(seed >>> 12) % WEATHER.length],
    dishId,
    seed,
  };
}

/** One of 400 collectible dishes, each mapped to an existing runner power-up. */
export function cosmosDish(id) {
  const dishId = boundedId(id, COSMOS_COUNTS.dishes);
  const n = dishId - 1;
  const worldId = ((n * 37) % COSMOS_COUNTS.worlds) + 1;
  const world = cosmosWorld(worldId);
  return {
    id: dishId,
    key: `cosmos.dish.${dishId}`,
    name: `${DISH_BASES[n % DISH_BASES.length]} ${DISH_STYLES[Math.floor(n / DISH_BASES.length) % DISH_STYLES.length]}`,
    kind: ['meal', 'drink', 'snack'][n % 3],
    worldId,
    galaxyId: world.galaxyId,
    effect: DISH_EFFECTS[n % DISH_EFFECTS.length],
    duration: 6 + (n % 7),
    potency: 1 + (n % 4),
  };
}

export function cosmosPowerUpForWorld(worldId) {
  return cosmosDish(cosmosWorld(worldId).dishId);
}
export function cosmosBiome(worldId) {
  const world = cosmosWorld(worldId);
  const palettes = {
    star:['#d8c0ff','#a98be8','#5b477f','#b89af0','#7254b8','#ffd6f0','#bda7ff','#fff0c8','#b58aff','#e5d8ff'],
    moon:['#b8c7f4','#91a6dc','#53618c','#a8b9ee','#6479b6','#c8d8ff','#8ba4df','#f0eaff','#b5c8ff','#d9e2ff'],
    crystal:['#b9f1f5','#8fdde8','#4b8b9c','#9ee8f0','#4f9aaa','#d8fbff','#81d8e8','#ffffff','#8fe4f0','#dffaff'],
    void:['#7770a8','#57507f','#29243f','#7666aa','#40365f','#b5a8e8','#7866bd','#e1d8ff','#9b83e8','#c9bfff'],
    frost:['#d6f3ff','#a9dced','#668ba5','#bcecff','#719dbb','#e8fbff','#8fd8ff','#ffffff','#a8e8ff','#e2f8ff'],
    ember:['#ffc08f','#e78a61','#8e4b38','#e99b70','#984b38','#ffcf9f','#ed704b','#fff0d8','#ff9a62','#ffe0c0'],
    tide:['#8fe0e8','#60bacd','#326b82','#70c8d8','#285d78','#b9f5f4','#58d4df','#e8ffff','#65d5e8','#d5fbff'],
    grove:['#a9e6a0','#79c57e','#426d4d','#8ecb85','#3e7048','#d8f2b8','#65b879','#f3ffe0','#8edb9c','#dff7d0'],
    storm:['#9bb6db','#6c8dbb','#344a6b','#7596c4','#354e78','#c6e9ff','#5aa9e6','#eff8ff','#80c8ef','#d8efff'],
    prism:['#ffc3e5','#d49ae8','#77558f','#d2a5f0','#8058a8','#ffe2f6','#b48bff','#fff0fc','#e4a8ff','#f8dcff'],
  };
  const c=palettes[world.element]||palettes.prism;
  return {id:world.key.replaceAll('.','-'),name:world.name,biome:world.galaxy+' · '+world.element.toUpperCase()+' WORLD',
    blurb:'Playable cosmos world in Galaxy '+world.galaxyId+'. '+world.weather+'.',weather:[world.weather,'Starfall','Aurora Winds'],
    grass:c[0],grassAlt:c[1],dirt:c[2],rock:c[3],rockDark:c[4],leaf:c[5],leafDark:c[6],blossom:c[7],crystal:c[8],sky:c[9],fog:c[9],
    cosmosWorldId:world.id,galaxyId:world.galaxyId,element:world.element};
}

/**
 * Bounded collection scanner. It returns a cursor so UI pagination never
 * materializes the full million-entry collection.
 */
export function scanCosmosBloodlines({
  startId = 1,
  limit = 24,
  element = '',
  rarity = '',
  query = '',
} = {}) {
  const pageSize = Math.max(1, Math.min(100, Math.floor(Number(limit) || 24)));
  const needle = String(query).trim().toLowerCase();
  const wantedElement = String(element).toLowerCase();
  const wantedRarity = String(rarity).toLowerCase();
  let nextId = boundedId(startId, COSMOS_COUNTS.bloodlines);
  let examined = 0;
  const items = [];
  const maxExamined = 10_000;
  while (nextId <= COSMOS_COUNTS.bloodlines && items.length < pageSize && examined < maxExamined) {
    const item = cosmosBloodline(nextId);
    examined += 1;
    if ((!wantedElement || item.element === wantedElement)
      && (!wantedRarity || item.rarity === wantedRarity)
      && (!needle || `${item.name} ${item.id} ${item.familyId}`.toLowerCase().includes(needle))) {
      items.push(item);
    }
    nextId += 1;
  }
  return {
    items,
    examined,
    nextId: nextId <= COSMOS_COUNTS.bloodlines ? nextId : null,
    total: COSMOS_COUNTS.bloodlines,
  };
}
