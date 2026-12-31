/**
 * Companion Puffles — the sprite-inspired companion line (Solo's approved
 * preview, DESIGN.md in the puffle-sprite-preview set), ported into Puffle
 * Rush with the game's own pet-book treatment. This mirrors the Candy Rush
 * port (PR #42, CompanionPuffles.kt) adapted to this codebase's pet shape.
 *
 * Every companion type comes in 8 finishes (families), and finishes are
 * collectible variants of each type in the pet book alongside the existing
 * roster (DESIGN.md §6). The four preview types (Dripple, Emburr,
 * Booberry, Paige) carry the approved 3D models for Classic / Frozen /
 * Infinite, built on the ONE true Puffle body (body vertices identical to
 * the source puffle, clean skin, face untouched — verified mechanically
 * in the preview set), plus the approved Mastered Dripple model. Every
 * other type/finish follows the pattern this game's pets already use: the
 * shared Puffle body wearing the pet's own palette (see puffle-pets.js).
 *
 * The Puffle Glitch lives in PUFFLE_GLITCH below: the Glitch Nest is a
 * bonus room off the level path where a young + a fully-raised companion
 * of the same type and finish play the Static Duet and BOTH come out
 * Mastered. It never takes a puffle away, never costs money or currency,
 * and a companion key can only be Mastered once.
 */

export const COMPANION_BOOK_FAMILY = 'companion';
export const COMPANION_BOOK_FAMILY_NAME = 'Companion Puffles';

/** The 8 finishes (families). bookStars picks the companion's one rarity
 *  in the collection, the way book and wild pets keep a single tier. */
export const COMPANION_FINISHES = [
  { id: 'classic', label: 'Classic', bookTier: 'Common', bookStars: 1, unlock: { kind: 'coins', value: 50 } },
  { id: 'gummy', label: 'Gummy', bookTier: 'Uncommon', bookStars: 2, unlock: { kind: 'coins', value: 90 } },
  { id: 'frozen', label: 'Frozen', bookTier: 'Rare', bookStars: 3, unlock: { kind: 'coins', value: 120 } },
  { id: 'golden', label: 'Golden', bookTier: 'Rare', bookStars: 3, unlock: { kind: 'coins', value: 160 } },
  { id: 'gem', label: 'Gem', bookTier: 'Rare', bookStars: 3, unlock: { kind: 'coins', value: 200 } },
  { id: 'galaxy', label: 'Galaxy', bookTier: 'Epic', bookStars: 4, unlock: { kind: 'levels', value: 90 } },
  { id: 'holofoil', label: 'Holofoil', bookTier: 'Epic', bookStars: 4, unlock: { kind: 'levels', value: 140 } },
  { id: 'infinite', label: 'Infinite', bookTier: 'Legendary', bookStars: 5, unlock: { kind: 'levels', value: 220 } },
];

export const COMPANION_FINISH_BY_ID = Object.fromEntries(COMPANION_FINISHES.map((f) => [f.id, f]));

/**
 * The 20 companion types. `pal` is the type's own palette in this game's
 * pet format; finishes tint the fur from it (see finishPal). Helps-with is
 * the design's flavour hint (DESIGN.md §2), not a shipped stat block.
 */
export const COMPANION_TYPES = [
  { id: 'dripple', name: 'Dripple', helpsWith: 'Sliding & swimming', element: 'Tide', accessory: 'seashell', skill: 'Tidal Float', ability: 'ice', personality: 'calm',
    blurb: 'Round water-blue puffle with big glossy eyes. First into every puddle.',
    pal: { a: '#bfe6ff', b: '#1f6fb8', fluff: '#4fb3e8', belly: '#eaf7ff', cheek: '#ffb3d9', iris: '#144a7a', crystal: '#ffd166', aura: '#8fd0ff' } },
  { id: 'emburr', name: 'Emburr', helpsWith: 'Sprinting, campfires', element: 'Ember', accessory: 'flame', skill: 'Magma Dash', ability: 'fire', personality: 'brave',
    blurb: 'Warm orange puffle with ember-toned fur. Toasty to hug.',
    pal: { a: '#ffd9b0', b: '#c2520f', fluff: '#ff8c42', belly: '#fff1e2', cheek: '#ff9f8a', iris: '#7a2e08', crystal: '#ffd166', aura: '#ffb05a' } },
  { id: 'booberry', name: 'Booberry', helpsWith: 'Gentle scares, night paths', element: 'Spirit', accessory: 'halo', skill: 'Star Storm', ability: 'shadow', personality: 'shy',
    blurb: 'Pale floaty ghost puffle with a sleepy smile. Boo, but gently.',
    pal: { a: '#efeaff', b: '#7a5cc9', fluff: '#c9b8ff', belly: '#f8f4ff', cheek: '#ffb3e0', iris: '#4a2a8a', crystal: '#8fe8ff', aura: '#c9b8ff' } },
  { id: 'vesper', name: 'Vesper', helpsWith: 'Stealth & shade', element: 'Dream', accessory: 'crescent', skill: 'Speed Dash', ability: 'shadow', personality: 'mysterious',
    blurb: 'Hooded twilight puffle with a galaxy shimmer under the hood.',
    pal: { a: '#9a86c9', b: '#241a45', fluff: '#5a4a8a', belly: '#3a2c5e', cheek: '#b07cff', iris: '#e6d9ff', crystal: '#b07cff', aura: '#7a5cc9' } },
  { id: 'nanapuff', name: 'Nanapuff', helpsWith: 'Snacks & energy', element: 'Harvest', accessory: 'leaf', skill: 'Coin Burst', ability: 'nature', personality: 'cheerful',
    blurb: 'Cheerful yellow banana-bunch puffle. Runs on snacks and sunshine.',
    pal: { a: '#fff9c4', b: '#d9a81a', fluff: '#ffe94d', belly: '#fffde8', cheek: '#ffb37a', iris: '#8a6208', crystal: '#fff3c4', aura: '#ffe97a' } },
  { id: 'ninjapaw', name: 'Ninjapaw', helpsWith: 'Sneaking, rooftops', element: 'Umbra', accessory: 'collar', skill: 'Speed Dash', ability: 'shadow', personality: 'sneaky',
    blurb: 'Tiny cat-eared puffle in a soft headband. You did not see it.',
    pal: { a: '#8a93a3', b: '#14171d', fluff: '#3a3f4a', belly: '#2b2f38', cheek: '#e83a5c', iris: '#ffd6de', crystal: '#e83a5c', aura: '#5a6474' } },
  { id: 'paige', name: 'Paige', helpsWith: 'Hints, maps, lore', element: 'Dream', accessory: 'star', skill: 'Crystal Vision', ability: 'rainbow', personality: 'wise',
    blurb: 'Bookish puffle with big round glasses. Has read the map twice.',
    pal: { a: '#f6dcf6', b: '#9a4a9e', fluff: '#d88fd8', belly: '#fdf2fd', cheek: '#ff9ac8', iris: '#5e2a63', crystal: '#fff3c4', aura: '#e8a8e8' } },
  { id: 'patcha', name: 'Patcha', helpsWith: 'Healing & revives', element: 'Bloom', accessory: 'petal', skill: 'Hollow Shield', ability: 'nature', personality: 'kind',
    blurb: 'Medic puffle with a pink cross satchel. Keeps plasters for everyone.',
    pal: { a: '#ffffff', b: '#e8a8bc', fluff: '#fff0f3', belly: '#ffffff', cheek: '#ff6fa8', iris: '#8a2a4a', crystal: '#ff6fa8', aura: '#ffb3cd' } },
  { id: 'boltie', name: 'Boltie', helpsWith: 'Fixing, building', element: 'Circuit', accessory: 'gears', skill: 'Speed Dash', ability: 'electric', personality: 'helpful',
    blurb: 'Mechanic puffle with a tool belt and cap. It can fix that.',
    pal: { a: '#dcebf5', b: '#4a6a84', fluff: '#9ab8cc', belly: '#f2f8fc', cheek: '#ffb37a', iris: '#1f3a4d', crystal: '#ffd93d', aura: '#b8d4e8' } },
  { id: 'swirla', name: 'Swirla', helpsWith: 'Treats, celebrations', element: 'Sugar', accessory: 'petal', skill: 'Rainbow Bounce', ability: 'rainbow', personality: 'sweet',
    blurb: 'Soft-serve swirl puffle in pastel pink. Every day is a party.',
    pal: { a: '#ffe3ef', b: '#e87aa9', fluff: '#ffb7d5', belly: '#fff7fa', cheek: '#ff8fbf', iris: '#8a2a52', crystal: '#fff0b8', aura: '#ffc9de' } },
  { id: 'valor', name: 'Valor', helpsWith: 'Courage, guarding', element: 'Star', accessory: 'crown', skill: 'Hollow Shield', ability: 'rainbow', personality: 'heroic',
    blurb: 'Little knight puffle with a plush helm. Stands guard over nap time.',
    pal: { a: '#ffb3a8', b: '#9e1f14', fluff: '#e84a3a', belly: '#ffe9e2', cheek: '#ffb37a', iris: '#5e130c', crystal: '#ffd166', aura: '#ff7a5a' } },
  { id: 'ribbita', name: 'Ribbita', helpsWith: 'Jumping, ponds', element: 'Tide', accessory: 'leaf', skill: 'Double Jump', ability: 'nature', personality: 'bouncy',
    blurb: 'Froggy puffle with a long happy tongue. Ribbits in rhythm.',
    pal: { a: '#c2f2c6', b: '#2f8f38', fluff: '#63d66b', belly: '#f0ffec', cheek: '#ffb3c8', iris: '#1c5c22', crystal: '#fff3c4', aura: '#8fe89a' } },
  { id: 'scoutie', name: 'Scoutie', helpsWith: 'Exploring, camping', element: 'Bloom', accessory: 'leaf', skill: 'Magnet Aura', ability: 'nature', personality: 'curious',
    blurb: 'Camo-blanket puffle, always prepared. Brought snacks for the trail.',
    pal: { a: '#c9dcb0', b: '#47632f', fluff: '#7a9a5b', belly: '#f4f9ec', cheek: '#ffb37a', iris: '#2c4718', crystal: '#ffd9a8', aura: '#a8c686' } },
  { id: 'gloam', name: 'Gloam', helpsWith: 'Dark places, bravery', element: 'Umbra', accessory: 'crescent', skill: 'Crystal Vision', ability: 'shadow', personality: 'mysterious',
    blurb: 'Hooded puffle with warm ember-red eyes. Not scared. Much.',
    pal: { a: '#8a5a6e', b: '#1d0f16', fluff: '#4a2a3a', belly: '#33202b', cheek: '#ff6b4a', iris: '#ffb59d', crystal: '#ff6b4a', aura: '#6e4256' } },
  { id: 'twirla', name: 'Twirla', helpsWith: 'Dancing, shows', element: 'Sugar', accessory: 'petal', skill: 'Rainbow Bounce', ability: 'rainbow', personality: 'joyful',
    blurb: 'Bow-wearing dancer puffle, ribbons everywhere. Takes a bow.',
    pal: { a: '#ffd3ec', b: '#d95aa9', fluff: '#ff9ad5', belly: '#fff3fa', cheek: '#ff7ac0', iris: '#8a2a63', crystal: '#b07cff', aura: '#ffb8e2' } },
  { id: 'snowbie', name: 'Snowbie', helpsWith: 'Snow days, sledding', element: 'Frost', accessory: 'ice', skill: 'Frost Shield', ability: 'ice', personality: 'gentle',
    blurb: 'Soft white snow puffle with a carrot-button nose.',
    pal: { a: '#ffffff', b: '#b8d4ec', fluff: '#f4faff', belly: '#ffffff', cheek: '#ff9f8a', iris: '#3a5a7a', crystal: '#ff9a3d', aura: '#dcefff' } },
  { id: 'shardie', name: 'Shardie', helpsWith: 'Mining, shiny things', element: 'Prism', accessory: 'glasscrown', skill: 'Crystal Vision', ability: 'ice', personality: 'sparkly',
    blurb: 'Crystal-shard puffle with sparkly facets. Collects shiny things.',
    pal: { a: '#d2f1ff', b: '#2f7fc0', fluff: '#7fd8ff', belly: '#eefaff', cheek: '#ffb3e0', iris: '#1c4d7a', crystal: '#b89aff', aura: '#a8e4ff' } },
  { id: 'dwellie', name: 'Dwellie', helpsWith: 'Home, resting', element: 'Harvest', accessory: 'collar', skill: 'Hollow Shield', ability: 'nature', personality: 'cozy',
    blurb: 'Cozy house-shaped puffle with a chimney tuft. Home is a puffle.',
    pal: { a: '#e3c096', b: '#6e4520', fluff: '#b07a4a', belly: '#f8ecd8', cheek: '#e89a7a', iris: '#3d2410', crystal: '#ffd9a8', aura: '#c99a68' } },
  { id: 'wickie', name: 'Wickie', helpsWith: 'Light, cozy corners', element: 'Ember', accessory: 'flame', skill: 'Star Storm', ability: 'fire', personality: 'sunny',
    blurb: 'Candle-flame puffle with a warm glow, always upbeat.',
    pal: { a: '#ffe3ae', b: '#c47b16', fluff: '#ffc46b', belly: '#fff6e2', cheek: '#ff9f6a', iris: '#7a4a0c', crystal: '#ff8c42', aura: '#ffd28f' } },
  { id: 'fizzit', name: 'Fizzit', helpsWith: 'Weird luck, surprises', element: 'Spark', accessory: 'bolt', skill: 'Star Storm', ability: 'electric', personality: 'playful',
    blurb: 'Glitchy static puffle with a fizzy outline and a happy error face.',
    pal: { a: '#c2f7f1', b: '#1f9e8f', fluff: '#5ce8d8', belly: '#eafffb', cheek: '#ff6fc4', iris: '#0f5c52', crystal: '#ff6fc4', aura: '#8ff0e4' } },
];

export const COMPANION_TYPE_BY_ID = Object.fromEntries(COMPANION_TYPES.map((t) => [t.id, t]));

/** Stable companion key, e.g. "dripple_frozen". */
export const companionKey = (typeId, finishId) => `${typeId}_${finishId}`;

/** Type id used in the roster (hollow.js TYPES) for one companion. */
export const companionPetId = (typeId, finishId) => `companion_${companionKey(typeId, finishId)}`;

/** Display name used in the pet book, hints and Mastered stamps. */
export const companionDisplayName = (type, finish) =>
  finish.id === 'classic' ? type.name : `${type.name} · ${finish.label}`;

/**
 * The approved preview models, by companion key. These GLBs are the
 * Solo-approved builds: one true Puffle body, clean skin, face untouched
 * (see the preview DESIGN.md §7/§9). Keys are the runtime model names
 * registered in character-model-assets.js.
 */
export const APPROVED_COMPANION_MODELS = {
  dripple_classic: 'companion_dripple_classic',
  dripple_frozen: 'companion_dripple_frozen',
  dripple_infinite: 'companion_dripple_infinite',
  emburr_classic: 'companion_emburr_classic',
  emburr_frozen: 'companion_emburr_frozen',
  emburr_infinite: 'companion_emburr_infinite',
  booberry_classic: 'companion_booberry_classic',
  booberry_frozen: 'companion_booberry_frozen',
  booberry_infinite: 'companion_booberry_infinite',
  paige_classic: 'companion_paige_classic',
  paige_frozen: 'companion_paige_frozen',
  paige_infinite: 'companion_paige_infinite',
};

/** The one approved Mastered model (clean gold, crown accessory). */
export const MASTERED_DRIPPLE_MODEL = 'companion_dripple_mastered';
export const MASTERED_DRIPPLE_ID = 'companion_dripple_mastered';

/** Fur colours a finish wears when it has no approved model of its own.
 *  Finishes tint the fur only — cheek, iris and crystal stay the type's
 *  own, exactly like the preview set's face rule. */
function finishPal(type, finish) {
  const pal = { ...type.pal };
  switch (finish.id) {
    case 'golden':
      pal.a = '#ffe9a8'; pal.b = '#b8791a'; pal.fluff = '#f5b81a';
      break;
    case 'galaxy':
      pal.a = '#8a6ad9'; pal.b = '#1d0f45'; pal.fluff = '#4a2a8a';
      break;
    case 'holofoil':
      pal.a = '#ffe0f6'; pal.b = '#c95aa9'; pal.fluff = '#ffb7e8';
      break;
    case 'frozen':
      pal.a = '#eaf9ff'; pal.b = '#5aa8d9'; pal.fluff = '#bfefff';
      break;
    case 'infinite':
      pal.a = '#c9a8ff'; pal.b = '#3a1a8a'; pal.fluff = '#7a4bff';
      break;
    default:
      // Classic, Gummy and Gem wear the type's natural colours.
      break;
  }
  return pal;
}

function companionPet(type, finish) {
  const key = companionKey(type.id, finish.id);
  return {
    id: companionPetId(type.id, finish.id),
    name: companionDisplayName(type, finish),
    element: type.element,
    accessory: type.accessory,
    skill: type.skill,
    ability: type.ability,
    pet: true,
    personality: type.personality,
    holiday: 'companion',
    companion: true,
    companionKey: key,
    companionType: type.id,
    finish: finish.id,
    bookFamily: COMPANION_BOOK_FAMILY,
    bookFamilyName: COMPANION_BOOK_FAMILY_NAME,
    bookName: companionDisplayName(type, finish),
    bookTier: finish.bookTier,
    bookStars: finish.bookStars,
    unlock: { ...finish.unlock },
    blurb: type.blurb,
    puffleModel: APPROVED_COMPANION_MODELS[key] || '',
    pal: finishPal(type, finish),
  };
}

/** The approved Mastered Dripple, wearing its real Mastered model. It is
 *  earned only through the Static Duet (see PUFFLE_GLITCH), never bought:
 *  its level unlock sits past the last level on purpose. */
export const MASTERED_DRIPPLE_PET = {
  id: MASTERED_DRIPPLE_ID,
  name: 'Dripple · Mastered',
  element: 'Tide',
  accessory: 'crown',
  skill: 'Tidal Float',
  ability: 'ice',
  pet: true,
  personality: 'calm',
  holiday: 'companion',
  companion: true,
  companionKey: 'dripple_mastered',
  companionType: 'dripple',
  finish: 'mastered',
  masteredForm: true,
  bookFamily: COMPANION_BOOK_FAMILY,
  bookFamilyName: COMPANION_BOOK_FAMILY_NAME,
  bookName: 'Dripple · Mastered',
  bookTier: 'Legendary',
  bookStars: 5,
  unlock: { kind: 'levels', value: 1000 },
  blurb: 'A Dripple that played the Static Duet and came out shining: radiant gold, a small crown of light, and the Mastered Sparkle.',
  puffleModel: MASTERED_DRIPPLE_MODEL,
  pal: { a: '#ffe9a8', b: '#b8791a', fluff: '#f5b81a', belly: '#fff6dc', cheek: '#ffb3d9', iris: '#144a7a', crystal: '#fff3c4', aura: '#ffd166' },
};

/** All 20 types × 8 finishes = 160 companion pets, plus Mastered Dripple. */
export const COMPANION_PETS = [
  ...COMPANION_TYPES.flatMap((type) => COMPANION_FINISHES.map((finish) => companionPet(type, finish))),
  MASTERED_DRIPPLE_PET,
];

export const COMPANION_BY_ID = Object.fromEntries(COMPANION_PETS.map((p) => [p.id, p]));

/** Every valid companion key, in catalog order (Mastered not included). */
export const COMPANION_KEYS = COMPANION_TYPES.flatMap((type) =>
  COMPANION_FINISHES.map((finish) => companionKey(type.id, finish.id)));

export const companionPetByKey = (key) => COMPANION_BY_ID[companionPetId(
  key.slice(0, key.lastIndexOf('_')), key.slice(key.lastIndexOf('_') + 1))] || null;

export const isCompanionKey = (key) => COMPANION_KEYS.includes(key);

/**
 * The Glitch Nest: a bonus room off the level path (DESIGN.md §4/§6).
 * In Puffle Rush it sits off the run route as a fizzy little detour room;
 * this is its book entry — the duet rules live in PUFFLE_GLITCH and the
 * save-side state in save.js.
 */
export const GLITCH_NEST = {
  id: 'glitch-nest',
  name: 'The Glitch Nest',
  kind: 'bonus-room',
  blurb: 'A fizzy, crackling nest of friendly static tucked off the level path. Bring a young companion and a fully-raised companion of the same type and finish, and let them play the Static Duet.',
};

/**
 * The Puffle Glitch in Puffle Rush.
 *
 * Raising is tracked as friendship points per companion key (earned by
 * playing with that companion teamed — see the Save helpers in save.js),
 * alongside a list of newly bonded young companions and the list of
 * Mastered stamps. The Nest rules are exactly the design's kind rules:
 * never takes a puffle, never costs anything, once per companion key,
 * friendly hint when there is no pair.
 */
export const PUFFLE_GLITCH = {
  /** Friendship points at which a companion counts as fully raised. */
  MAX_FRIENDSHIP: 100,

  /** At or below this, a companion still counts as young (newly bonded). */
  YOUNG_MAX_FRIENDSHIP: 10,

  /** Bonus coins the Mastered Sparkle drops per Mastered puffle. A
   *  Mastered companion also occasionally finds a bonus treat or coin
   *  while following or resting, per DESIGN.md §4. */
  SPARKLE_BONUS_PER_PUFFLE: 3,

  isYoung(friendship) {
    return friendship >= 0 && friendship <= PUFFLE_GLITCH.YOUNG_MAX_FRIENDSHIP;
  },

  isFullyRaised(friendship) {
    return friendship >= PUFFLE_GLITCH.MAX_FRIENDSHIP;
  },

  /**
   * A duet needs, for the same companion key: one young companion and
   * one fully-raised companion, and that key not already Mastered.
   * `youngKeys` holds newly bonded companions; `friendship` holds the
   * raised track per key.
   */
  canDuet(key, youngKeys = [], friendship = {}, masteredKeys = []) {
    return isCompanionKey(key)
      && youngKeys.includes(key)
      && PUFFLE_GLITCH.isFullyRaised(friendship[key] || 0)
      && !masteredKeys.includes(key);
  },

  duetReadyKeys(youngKeys = [], friendship = {}, masteredKeys = []) {
    return COMPANION_KEYS.filter((key) => PUFFLE_GLITCH.canDuet(key, youngKeys, friendship, masteredKeys));
  },

  /** The pet-book stamp written when a duet Masters a companion key. */
  masteredStamp(key) {
    const pet = companionPetByKey(key);
    return `Mastered · ${pet ? pet.name : key}`;
  },

  /** Bonus coins from one duet: both puffles sparkle. */
  duetBonusCoins() {
    return PUFFLE_GLITCH.SPARKLE_BONUS_PER_PUFFLE * 2;
  },

  /**
   * Friendly Nest hint, shown instead of an error when no pair can duet
   * yet (DESIGN.md §4). Names the first companion that is closest to a
   * pair, in the design's own words.
   */
  hintFor(youngKeys = [], friendship = {}, masteredKeys = []) {
    if (PUFFLE_GLITCH.duetReadyKeys(youngKeys, friendship, masteredKeys).length) {
      return 'The static is humming — a Static Duet is ready in the Glitch Nest!';
    }
    const candidate = COMPANION_KEYS.find((key) =>
      !masteredKeys.includes(key) && (youngKeys.includes(key) || (friendship[key] || 0) > 0))
      || COMPANION_KEYS[0];
    const pet = companionPetByKey(candidate);
    const name = pet ? pet.name : candidate;
    return `${name} is humming… a young ${name} and a raised ${name} can duet here`;
  },
};
