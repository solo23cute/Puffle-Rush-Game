import { FURNITURE_SLOTS, furnitureById } from './furniture.js';
import {
  missionDateKey,
  missionWeekKey,
  makeDailyMissions,
  makeWeeklyMissions,
  SPECIES,
  TYPES,
  SHINIES,
  SPECIALS,
  getSpecies,
  puffleId,
  TRAILS,
  BIOMES,
  RARITIES,
  EGGS,
  ORB_PACK,
} from './catalog.js';
import { ACHIEVEMENTS, achievementTier } from './achievements.js';
import { RUSH_VARIANTS, getVariant, luckyDropPrize } from './rush-features.js';
import { PUFFLE_GLITCH, isCompanionKey, MASTERED_DRIPPLE_ID } from './companion-puffles.js';
import { cosmosBloodline, COSMOS_COUNTS } from './cosmos-catalog.js';

// The eight Orb-pack Puffles, owned from the start.
const ORB_STARTERS = ORB_PACK.map((t) => `${t.id}.common`);

/** Determine the current season based on the month. */
export function currentSeason() {
  const month = new Date().getMonth(); // 0-11
  const seasons = [
    { id: 'winter', name: 'Winter Festival', months: [11, 0, 1], sky: '#cfe8ff', fog: '#d8ecff', grass: '#e8f4ff', reward: { coins: 200, blossoms: 10, keys: 1 }, emoji: '❄️' },
    { id: 'spring', name: 'Spring Bloom', months: [2, 3, 4], sky: '#ffe0f4', fog: '#f0e6ff', grass: '#e8ffe0', reward: { coins: 200, blossoms: 10, keys: 1 }, emoji: '🌸' },
    { id: 'summer', name: 'Summer Splash', months: [5, 6, 7], sky: '#bfe9ff', fog: '#d0f0ff', grass: '#e0ffe8', reward: { coins: 200, blossoms: 10, keys: 1 }, emoji: '☀️' },
    { id: 'autumn', name: 'Autumn Harvest', months: [8, 9, 10], sky: '#ffe8d0', fog: '#ffe0c0', grass: '#ffe8c0', reward: { coins: 200, blossoms: 10, keys: 1 }, emoji: '🍂' },
  ];
  return seasons.find((s) => s.months.includes(month)) || null;
}

const KEY = 'sprite-hollow-run.v2';
// The copy written before each load, used when a save cannot be read.
const BACKUP_KEY = `${KEY}.backup`;

export const HABITAT_UPGRADES = [
  { name: 'Wildflower Clearing', coins: 0, blossoms: 0 },
  { name: 'Puffle Cottage', coins: 250, blossoms: 10 },
  { name: 'Crystal Garden', coins: 700, blossoms: 25 },
  { name: 'Cloudtop Village', coins: 1800, blossoms: 60 },
  { name: 'Sprite Hollow', coins: 4500, blossoms: 120 },
  { name: 'Enchanted Sanctuary', coins: 10000, blossoms: 250 },
];

/**
 * Every level is paid for in cherry blossoms (Spirit Gems). The price starts
 * small and climbs faster the deeper you go: the first levels cost a run or
 * two, the last ones cost a handful of good runs.
 */
export const realmUnlockPrice = (index) => {
  if (index < 1) return { currency: 'blossoms', amount: 0 };
  const step = index - 1;
  return { currency: 'blossoms', amount: Math.round(4 + step * 2 + step * step * 0.15) };
};

export const realmUnlockCost = (index) => realmUnlockPrice(index).amount;

/** Days since the epoch, used by the every-other-day Plinko drop. */
export const plinkoDay = () => Math.floor(Date.now() / 86400000);

const fresh = () => ({
  v: 3,
  coins: 0,
  blossoms: 0,
  keys: 1,
  boosters: 1,
  shards: 0,
  dust: 0,
  crystals: 0,
  fragments: 0,
  prestige: 0,
  achievements: [],
  best: 0,
  bestScore: 0,
  // Fastest speed reached in a run, in metres per second.
  bestSpeed: 0,
  // Runs from the last 7 days, for the weekly board.
  weeklyRuns: [],
  runs: 0,
  gates: 0,
  mastery: {},
  levelBadges: {},
  realm: 0,
  // Every realm is open: the run is one endless path through all of them.
  // The first three levels are open. The rest cost cherry blossoms, or come
  // free from the Plinko board.
  unlockedRealms: [0, 1, 2],
  startRealm: 0,
  cosmosWorldId: 0,
  courseMode: 'rolling',
  courseModeVersion: 1,
  // The pastel look for every level: 'auto' keeps each stage on its own look.
  pastelLook: 'auto',
  team: [],
  pets: {},
  companionFriendship: {},
  youngCompanions: [],
  masteredCompanions: [],
  eggs: { common: 0, rare: 0, epic: 0, legendary: 0, cosmos: 0 },
  habitatLevel: 0,
  couple: null,
  furniture: { owned: [], placed: [] },
  wild: {},
  // Stable cosmetic genomes are stored per owned Puffle species.
  genomes: {},
  species: ['special.sprinklepuff', 'nature.common', 'candy.common', ...ORB_STARTERS],
  selectedSpecies: ORB_STARTERS[1],
  trails: ['sakura'],
  selectedTrail: 'sakura',
  // Rush variants (96 finishes), Speed Rush mode and the daily Lucky Drop.
  rushVariants: [],
  selectedVariant: '',
  rushMode: false,
  luckyDropDate: '',
  luckyStreak: 0,
  boards: ['petal'],
  selectedBoard: 'petal',
  floors: [],
  doorSkin: 'auto',
  doorSkins: [],
  giftDate: '',
  giftStreak: 0,
  giftStreakDate: '',
  giftCandyDate: '',
  dailyCandyDate: '',
  missionsDate: '',
  missions: [],
  weeklyMissionsDate: '',
  weeklyMissions: [],
  leaderboards: [],
  bestSpeed: 0,
  weeklyRuns: [],
  seasonClaimed: '',
  achievements: {},
  daysPlayed: [],
  // Lifetime stats: opens, first/last played, day streaks.
  openCount: 0,
  firstPlayedAt: '',
  lastPlayedAt: '',
  currentStreak: 0,
  bestStreak: 0,
  timeOfDay: 'day',
  // 'normal' keeps the full look; 'fast' draws less fur, one light and a
  // shorter view distance, for slower phones.
  graphicsMode: 'normal',
  controlMode: 'drag',
  followSpeed: 12,
  showButtons: true,
  musicStyle: 'rock',
  musicVolume: 0.65,
  sfxVolume: 0.75,
  musicMuted: false,
  sfxMuted: false,
  language: 'en',
  weatherEnabled: true,
  timePlayed: 0,
  totalCoins: 0,
  totalDistance: 0,
  visitedRealms: [0],
  milestones: {},
  entries: [],
  memorySolved: 0,
  ghost: null,
  // The pastel candy-cloud look is the default for a new player.
  uiTheme: 'sakura',
  uiFont: 'fredoka',
  // A body colour picked in the Style panel. Empty keeps each Puffle's own colours.
  bodyColor: '',
  // Colour skins the player kept: [{ color: '#rrggbb', name }].
  colorSkins: [],
  // One saved skin and body colour for each custom 3D character.
  looks: {},
});

export class Save {
  constructor() {
    this.data = this.load();
    this.ensureDaily();
    this.ensureWeekly();
  }

  load() {
    let raw = null;
    let backup = null;
    // Storage can be blocked by browser privacy settings or an embedded WebView.
    // Treat that as an empty, in-memory save instead of failing app startup.
    const keep = (text) => {
      try {
        localStorage.setItem(BACKUP_KEY, text);
      } catch {
        /* storage unavailable */
      }
    };
    try {
      raw = localStorage.getItem(KEY);
      // A copy is kept, so a bad save can be put back. The new save replaces the
      // copy only after it is read, so a broken save never overwrites a good one.
      backup = localStorage.getItem(BACKUP_KEY);
    } catch {
      return fresh();
    }
    try {
      if (!raw) return fresh();
      const saved = JSON.parse(raw);
      const d = { ...fresh(), ...saved };
      // Legacy saves follow the device language until the player chooses one.
      if (!saved.language) d.language = /^pl(?:-|$)/i.test(globalThis.navigator?.language || '') ? 'pl' : 'en';
      // Where the player was: remembers what they looked at last.
      d.seen = saved.seen && typeof saved.seen === 'object' ? saved.seen : {};
      d.boxesOpened = Math.max(0, Math.floor(Number(saved.boxesOpened) || 0));
      d.eggFragments = Math.max(0, Math.floor(Number(saved.eggFragments) || 0));
      d.eggs = { ...fresh().eggs, ...(saved.eggs && typeof saved.eggs === 'object' ? saved.eggs : {}) };
      d.eggs.cosmos = Math.max(0, Math.floor(Number(d.eggs.cosmos) || 0));
      d.cosmosWorldId = Math.max(0, Math.min(COSMOS_COUNTS.worlds, Math.floor(Number(saved.cosmosWorldId) || 0)));
      const maxLegacyRealm = Math.min(BIOMES.length - 1, Math.max(0, Math.floor(Number(saved.realm) || 0)));
      // Older saves kept every realm open: keep that, and let new players open
      // the trail with cherry blossoms or a Plinko drop.
      if (!Array.isArray(saved.unlockedRealms) || !saved.unlockedRealms.length) {
        d.unlockedRealms = BIOMES.map((_, index) => index);
      } else {
        d.unlockedRealms = saved.unlockedRealms.filter((i) => Number.isInteger(i) && i >= 0 && i < BIOMES.length);
        if (!d.unlockedRealms.length) d.unlockedRealms = [0, 1, 2];
        d.unlockedRealms.sort((a, b) => a - b);
      }
      d.realm = Math.max(maxLegacyRealm, d.unlockedRealms[d.unlockedRealms.length - 1] || 0);
      if (!d.unlockedRealms.includes(d.startRealm)) d.startRealm = 0;
      // drop ids from the old flat puffle roster so the collection stays valid
      d.species = (d.species || []).filter((id) => typeof id === 'string' && id.includes('.'));
      if (!d.species.length) d.species = ['special.sprinklepuff'];
      // The Orb pack arrived after older saves were written, so hand it over
      // on every load instead of leaving the eight locked.
      for (const id of ORB_STARTERS) if (!d.species.includes(id)) d.species.push(id);
      // Players still on the starter have not picked a Puffle yet, so they
      // start as the Flame Crown Puffle and still keep the mascot.
      if (!saved.selectedSpecies || saved.selectedSpecies === 'special.sprinklepuff') {
        d.selectedSpecies = ORB_STARTERS[1];
      }
      if (!d.species.includes(d.selectedSpecies)) d.selectedSpecies = d.species[0];
      d.team = (d.team || []).filter((id) => d.species.includes(id));
      const savedGenomes = saved.genomes && typeof saved.genomes === 'object' && !Array.isArray(saved.genomes) ? saved.genomes : {};
      d.genomes = Object.fromEntries(Object.entries(savedGenomes).filter(([id, genome]) =>
        d.species.includes(id) && genome && typeof genome === 'object' && genome.genes && typeof genome.genes === 'object' && genome.phenotype && typeof genome.phenotype === 'object'
      ));
      d.floors = Array.isArray(saved.floors) ? saved.floors.filter((id) => typeof id === 'string') : [];
      // Body colours the player saved as colour skins (picked or taken from a picture).
      d.colorSkins = Array.isArray(saved.colorSkins)
        ? saved.colorSkins
            .filter((c) => c && /^#[0-9a-f]{6}$/i.test(c.color))
            .map((c) => ({ color: c.color.toLowerCase(), name: String(c.name || 'My colour').slice(0, 20) }))
        : [];
      d.bodyColor = /^#[0-9a-f]{6}$/i.test(saved.bodyColor || '') ? saved.bodyColor.toLowerCase() : '';
      const savedLooks = saved.looks && typeof saved.looks === 'object' && !Array.isArray(saved.looks) ? saved.looks : {};
      d.looks = {};
      for (const [lookId, look] of Object.entries(savedLooks)) {
        if (!look || typeof look !== 'object') continue;
        const clean = {};
        if (typeof look.skin === 'string' && look.skin.includes('.')) clean.skin = look.skin;
        if (typeof look.color === 'string' && /^#[0-9a-f]{6}$/i.test(look.color)) clean.color = look.color.toLowerCase();
        else if (look.color === '') clean.color = '';
        if (Object.keys(clean).length) d.looks[lookId] = clean;
      }
      d.doorSkins = Array.isArray(saved.doorSkins) ? saved.doorSkins.filter((id) => typeof id === 'string') : [];
      const eggs = d.eggs && typeof d.eggs === 'object' ? d.eggs : {};
      d.eggs = { ...fresh().eggs };
      for (const tier of Object.keys(d.eggs)) d.eggs[tier] = Math.max(0, Math.floor(Number(eggs[tier]) || 0));
      d.boosters = Math.max(0, Math.floor(Number(d.boosters) || 0));
      const habitatLevel = Number(d.habitatLevel);
      d.habitatLevel = Number.isFinite(habitatLevel)
        ? Math.min(HABITAT_UPGRADES.length - 1, Math.max(0, Math.floor(habitatLevel)))
        : 0;
      d.giftStreak = Math.max(0, Math.floor(Number(d.giftStreak) || 0));
      if (!['biomes', 'rolling'].includes(d.courseMode) || saved.courseModeVersion !== 1) {
        d.courseMode = 'rolling';
      }
      d.courseModeVersion = 1;
      d.graphicsMode = d.graphicsMode === 'fast' ? 'fast' : 'normal';
      // The ghost is a pace recording: keep it only if it still has samples.
      const ghost = d.ghost;
      d.ghost = ghost && Array.isArray(ghost.s) && Array.isArray(ghost.l) && ghost.s.length > 1
        ? {
          d: Math.max(0, Math.floor(Number(ghost.d) || 0)),
          s: ghost.s.slice(-1600).map(Number),
          l: ghost.l.slice(-1600).map(Number),
          species: typeof ghost.species === 'string' ? ghost.species : d.selectedSpecies,
        }
        : null;
      const variantIds = new Set(RUSH_VARIANTS.map((v) => v.id));
      d.rushVariants = Array.isArray(saved.rushVariants)
        ? [...new Set(saved.rushVariants.filter((id) => variantIds.has(id)))]
        : [];
      d.selectedVariant = d.rushVariants.includes(saved.selectedVariant) ? saved.selectedVariant : '';
      d.rushMode = saved.rushMode === true;
      d.luckyDropDate = typeof saved.luckyDropDate === 'string' ? saved.luckyDropDate : '';
      d.luckyStreak = Math.max(0, Math.floor(Number(saved.luckyStreak) || 0));
      const cf = saved.companionFriendship && typeof saved.companionFriendship === 'object' && !Array.isArray(saved.companionFriendship)
        ? saved.companionFriendship
        : {};
      d.companionFriendship = {};
      for (const [key, value] of Object.entries(cf)) {
        if (!isCompanionKey(key)) continue;
        const points = Math.max(0, Math.min(PUFFLE_GLITCH.MAX_FRIENDSHIP, Math.floor(Number(value) || 0)));
        if (points > 0) d.companionFriendship[key] = points;
      }
      d.youngCompanions = Array.isArray(saved.youngCompanions)
        ? [...new Set(saved.youngCompanions.filter((key) => typeof key === 'string' && isCompanionKey(key)))]
        : [];
      d.masteredCompanions = Array.isArray(saved.masteredCompanions)
        ? [...new Set(saved.masteredCompanions.filter((key) => typeof key === 'string' && isCompanionKey(key)))]
        : [];
      // A poisoned (NaN) best must never stick: it would block every
      // future high score and soft-lock progression checks.
      d.best = Math.max(0, Math.floor(Number(saved.best) || 0));
      d.bestScore = Math.max(0, Math.floor(Number(saved.bestScore) || 0));
      d.openCount = Math.max(0, Math.floor(Number(saved.openCount) || 0));
      d.firstPlayedAt = typeof saved.firstPlayedAt === 'string' ? saved.firstPlayedAt : '';
      d.lastPlayedAt = typeof saved.lastPlayedAt === 'string' ? saved.lastPlayedAt : '';
      d.currentStreak = Math.max(0, Math.floor(Number(saved.currentStreak) || 0));
      d.bestStreak = Math.max(d.currentStreak, Math.floor(Number(saved.bestStreak) || 0));
      d.daysPlayed = Array.isArray(saved.daysPlayed)
        ? [...new Set(saved.daysPlayed.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)))].sort()
        : [];
      // Older saves never stored first/last: seed them from days played.
      if (!d.firstPlayedAt && d.daysPlayed.length) d.firstPlayedAt = d.daysPlayed[0];
      if (!d.lastPlayedAt && d.daysPlayed.length) d.lastPlayedAt = d.daysPlayed[d.daysPlayed.length - 1];
      keep(raw);
      return d;
    } catch {
      // A broken save: put the last good copy back, if there is one.
      try {
        if (backup && backup !== raw) {
          const recovered = JSON.parse(backup);
          // A backup is only a recovery source, not a trusted in-memory save.
          // Reload it through the same migration and validation path as the
          // primary save so legacy fields and malformed values are normalized.
          if (recovered && typeof recovered === 'object' && !Array.isArray(recovered)) {
            localStorage.setItem(KEY, backup);
            return this.load();
          }
        }
      } catch {
        /* storage unavailable */
      }
      return fresh();
    }
  }

  persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* storage unavailable */
    }
  }

  get d() {
    return this.data;
  }

  isRealmUnlocked(index) {
    return this.data.unlockedRealms.includes(index);
  }

  unlockRealm(index) {
    if (!Number.isInteger(index) || index < 1 || index >= BIOMES.length || this.isRealmUnlocked(index)) return false;
    const nextIndex = Math.max(...this.data.unlockedRealms, 0) + 1;
    if (index !== nextIndex) return false;
    const price = realmUnlockPrice(index);
    if (!this.spend(price.amount, price.currency)) return false;
    this.data.unlockedRealms.push(index);
    this.data.realm = Math.max(this.data.realm || 0, index);
    this.persist();
    return true;
  }

  /** A level won in the memory game: the next sealed portal opens for free. */
  unlockNextFree() {
    const next = Math.max(...this.data.unlockedRealms, 0) + 1;
    if (next >= BIOMES.length) return null;
    this.data.unlockedRealms.push(next);
    this.data.realm = Math.max(this.data.realm || 0, next);
    this.data.memorySolved = (this.data.memorySolved || 0) + 1;
    this.persist();
    return next;
  }

  /** Remember which Puffle was beside you when a level began. */
  noteEntry(level, speciesId) {
    if (!speciesId) return;
    this.data.entries = [...(this.data.entries || []), { level, species: speciesId, at: Date.now() }].slice(-8);
    this.persist();
  }

  ensureDaily() {
    const today = missionDateKey();
    if (
      this.data.missionsDate !== today ||
      !this.data.missions.length ||
      this.data.missions.some((mission) => mission.type === 'boss' || !mission.reward?.boosters)
    ) {
      this.data.missionsDate = today;
      this.data.missions = makeDailyMissions(today);
      this.persist();
    }
  }

  ensureWeekly() {
    const week = missionWeekKey();
    if (this.data.weeklyMissionsDate !== week || !Array.isArray(this.data.weeklyMissions) || this.data.weeklyMissions.some((mission) => mission.type === 'boss')) {
      this.data.weeklyMissionsDate = week;
      this.data.weeklyMissions = makeWeeklyMissions(week);
      this.persist();
    }
  }

  canAfford(price, currency) {
    const currencies = ['coins', 'blossoms', 'keys', 'shards', 'dust', 'crystals', 'boosters', 'fragments'];
    if (!currencies.includes(currency) || !Number.isFinite(price) || price < 0) return false;
    return Number.isFinite(this.data[currency]) && this.data[currency] >= price;
  }

  spend(price, currency) {
    // Never let a negative, non-finite, or unknown price become a currency grant.
    if (!this.canAfford(price, currency)) return false;
    this.data[currency] -= price;
    this.persist();
    return true;
  }

  /** Shop trade: pay one currency, receive another. */
  exchange(gain, amount, cost, currency = 'coins') {
    if (!['coins', 'blossoms', 'keys', 'crystals', 'shards'].includes(gain)) return false;
    if (!(amount > 0) || !(cost > 0)) return false;
    if (!this.spend(cost, currency)) return false;
    this.data[gain] = (this.data[gain] || 0) + amount;
    this.persist();
    return true;
  }

  buy(kind, item) {
    // A free board is owned from the start, so it is never bought.
    if (kind === 'board' && item && item.price === 0) {
      this.select(kind, item.id);
      return true;
    }
    const list = kind === 'species' ? this.data.species : kind === 'trail' ? this.data.trails : kind === 'floor' ? this.data.floors : this.data.boards;
    // Fur skins are sold for gems and the Out of Time set for crystals; every
    // other special is a Plinko prize only.
    if (kind === 'species' && item.id.startsWith('special.') && !item.furSkin && !item.outOfTime && !item.model && !item.crystalToon && !list.includes(item.id)) return false;
    if (list.includes(item.id)) return false;
    if (!this.spend(item.price, item.currency)) return false;
    list.push(item.id);
    if (kind === 'species' && item.companionKey) {
      if (!Array.isArray(this.data.youngCompanions)) this.data.youngCompanions = [];
      if (!this.data.youngCompanions.includes(item.companionKey)) this.data.youngCompanions.push(item.companionKey);
    }
    this.select(kind, item.id);
    this.persist();
    return true;
  }

  owns(kind, id) {
    // Every skin board and floor board is free, so it is always owned.
    if (kind === 'board' && (id.startsWith('skin-') || id.startsWith('floor-'))) return true;
    const list = kind === 'species' ? this.data.species : kind === 'trail' ? this.data.trails : kind === 'floor' ? this.data.floors : this.data.boards;
    return list.includes(id);
  }

  /** Locked floors only join the random pool after this returns true. */
  floorOwned(name) {
    return (this.data.floors || []).includes(name);
  }

  /** The door and building skin: one of the four, or 'auto' for one per level. */
  setDoorSkin(id) {
    this.data.doorSkin = id || 'auto';
    this.persist();
  }

  /** True when the player owns a door and building skin. */
  ownsDoorSkin(id) {
    return (this.data.doorSkins || []).includes(id);
  }

  /** Buy a door and building skin once with gems, then wear it. */
  buyDoorSkin(item) {
    if (!item || !item.id || item.id === 'auto') return false;
    if (this.ownsDoorSkin(item.id)) {
      this.setDoorSkin(item.id);
      return true;
    }
    if (!this.spend(item.price, item.currency)) return false;
    this.data.doorSkins = [...(this.data.doorSkins || []), item.id];
    this.setDoorSkin(item.id);
    return true;
  }

  select(kind, id) {
    if (!this.owns(kind, id)) return;
    if (kind === 'species') this.data.selectedSpecies = id;
    else if (kind === 'trail') this.data.selectedTrail = id;
    else if (kind === 'board') this.data.selectedBoard = id;
    else return;
    this.persist();
  }

  grant(reward = {}) {
    for (const k of ['coins', 'blossoms', 'keys', 'shards', 'dust', 'crystals', 'boosters', 'fragments']) {
      if (reward[k]) this.data[k] = (this.data[k] || 0) + reward[k];
    }
    this.persist();
  }

  /** Pair two Puffles you own. They live together in your home. */
  setCouple(a, b) {
    if (!a || !b || a === b || !this.data.species.includes(a) || !this.data.species.includes(b)) return false;
    this.data.couple = { a, b, babies: [] };
    this.persist();
    return true;
  }

  clearCouple() {
    this.data.couple = null;
    this.persist();
  }

  /** The furniture you own, and the piece standing in each spot (null when empty). */
  furnitureState() {
    const saved = this.data.furniture && typeof this.data.furniture === 'object' ? this.data.furniture : {};
    const owned = Array.isArray(saved.owned) ? saved.owned.filter((id) => furnitureById(id)) : [];
    const placed = FURNITURE_SLOTS.map((_, i) => (Array.isArray(saved.placed) && owned.includes(saved.placed[i]) ? saved.placed[i] : null));
    this.data.furniture = { owned, placed };
    return this.data.furniture;
  }

  buyFurniture(id) {
    const item = furnitureById(id);
    const state = this.furnitureState();
    if (!item || state.owned.includes(id)) return false;
    if (!this.spend(item.price, 'coins')) return false;
    state.owned.push(id);
    this.persist();
    return true;
  }

  /** Stand a piece you own in a spot. It leaves any other spot it was in. */
  placeFurniture(id, slot) {
    const state = this.furnitureState();
    if (!state.owned.includes(id) || !Number.isInteger(slot) || slot < 0 || slot >= state.placed.length) return false;
    state.placed = state.placed.map((piece) => (piece === id ? null : piece));
    state.placed[slot] = id;
    this.persist();
    return true;
  }

  clearFurniture(slot) {
    const state = this.furnitureState();
    if (!Number.isInteger(slot) || slot < 0 || slot >= state.placed.length) return false;
    state.placed[slot] = null;
    this.persist();
    return true;
  }

  /** Add a wild puffle to the collection (no charge — you caught it). */
  catchPuffle(id) {
    if (id.startsWith('special.')) return false;
    if (!this.data.species.includes(id)) {
      this.data.species.push(id);
      this.data.wild[id] = (this.data.wild[id] || 0) + 1;
      this.persist();
      return true;
    }
    this.data.wild[id] = (this.data.wild[id] || 0) + 1;
    this.persist();
    return false;
  }

  /** Plinko drop: award a new special, or stars when the special collection is complete. */
  /** Spend one star booster on a random colourway you have never seen. */
  openBooster() {
    if ((this.data.boosters || 0) < 1) return null;
    this.data.boosters -= 1;
    const rarityPool = ['rare', 'rare', 'epic', 'epic', 'legendary', 'legendary', 'mythic', 'ancient', 'divine', 'cosmic', 'celestial', 'hollowborn', 'eternal'];
    let id = null;
    for (let i = 0; i < 90 && !id; i++) {
      const type = TYPES[Math.floor(Math.random() * TYPES.length)];
      const rarity = rarityPool[Math.floor(Math.random() * rarityPool.length)];
      const shiny = Math.random() < 0.8 ? SHINIES[Math.floor(Math.random() * SHINIES.length)] : null;
      const candidate = puffleId(type.id, rarity, shiny?.id || '');
      if (!this.data.species.includes(candidate)) id = candidate;
    }
    if (!id) {
      const unowned = SPECIES.filter((s) => !this.data.species.includes(s.id));
      if (unowned.length) id = unowned[Math.floor(Math.random() * unowned.length)].id;
    }
    if (!id) {
      this.data.coins += 300;
      this.persist();
      return { name: '300 Stars', coins: 300 };
    }
    this.data.species.push(id);
    this.persist();
    return { id, name: getSpecies(id).name };
  }

  /** True when the every-other-day free drop is ready. */
  plinkoReady() {
    const last = this.data.lastPlinkoDay || 0;
    return last === 0 || plinkoDay() - last >= 2;
  }

  /** Whole days until the next free drop. Zero means it is ready now. */
  plinkoDaysLeft() {
    const last = this.data.lastPlinkoDay || 0;
    if (!last) return 0;
    return Math.max(0, 2 - (plinkoDay() - last));
  }

  /** The free Plinko drop: one prize, then the board rests for two days. */
  freePlinkoDrop() {
    if (!this.plinkoReady()) return { kind: 'cooldown', days: this.plinkoDaysLeft() };
    this.data.lastPlinkoDay = plinkoDay();
    const result = this.plinkoDrop();
    this.persist();
    return result;
  }

  /** One Plinko drop. The board has seven prizes: stars, gems, crystals, a
   *  revive token, an egg, a random special puffle, or a whole new level. */
  plinkoDrop() {
    const lockedRealms = BIOMES.map((_, i) => i).filter((i) => !this.isRealmUnlocked(i));
    const roll = Math.random();
    let kind = 'coins';
    if (roll >= 0.9 && lockedRealms.length) kind = 'realm';
    else if (roll >= 0.84) kind = 'puffle';
    else if (roll >= 0.7) kind = 'egg';
    else if (roll >= 0.58) kind = 'keys';
    else if (roll >= 0.44) kind = 'crystals';
    else if (roll >= 0.26) kind = 'blossoms';

    if (kind === 'realm') {
      const index = lockedRealms[0];
      this.data.unlockedRealms.push(index);
      this.data.realm = Math.max(this.data.realm || 0, index);
      this.persist();
      return { kind, index, name: BIOMES[index].name };
    }
    if (kind === 'coins') {
      const amount = 120 + Math.floor(Math.random() * 280);
      this.data.coins += amount;
      this.persist();
      return { kind, amount };
    }
    if (kind === 'blossoms') {
      const amount = 4 + Math.floor(Math.random() * 12);
      this.data.blossoms += amount;
      this.persist();
      return { kind, amount };
    }
    if (kind === 'crystals') {
      const amount = 1 + Math.floor(Math.random() * 3);
      this.data.crystals = (this.data.crystals || 0) + amount;
      this.persist();
      return { kind, amount };
    }
    if (kind === 'keys') {
      this.data.keys = (this.data.keys || 0) + 1;
      this.persist();
      return { kind, amount: 1 };
    }
    if (kind === 'egg') {
      const r = Math.random();
      const tier = r < 0.55 ? 'common' : r < 0.8 ? 'rare' : r < 0.94 ? 'epic' : 'legendary';
      this.addEgg(tier);
      return { kind, tier };
    }

    // Out of Time puffles are bought in the collection, so they stay out of
    // the Plinko prize pool.
    const specials = SPECIES.filter((s) => s.id.startsWith('special.') && !s.outOfTime);
    if (!specials.length) return { kind: 'coins', amount: 200 };
    // Plinko skins are won on this board and nowhere else, so while any are
    // still missing they take half of the puffle prizes.
    const skins = specials.filter((s) => s.plinkoOnly && !this.data.species.includes(s.id));
    const base = skins.length && Math.random() < 0.5 ? skins : specials;
    const unowned = base.filter((s) => !this.data.species.includes(s.id));
    const pool = unowned.length ? unowned : base;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const isNew = !this.data.species.includes(pick.id);
    if (isNew) {
      this.data.species.push(pick.id);
    } else {
      this.data.coins += 100;
    }
    this.persist();
    return { kind: 'puffle', id: pick.id, name: pick.name, isNew, duplicateCoins: isNew ? 0 : 100 };
  }


  /* ── Rush variants, Speed Rush and the daily Lucky Drop ── */

  ownsVariant(id) {
    return (this.data.rushVariants || []).includes(id);
  }

  /** Buy a Rush variant; its base Puffle joins the collection with it. */
  buyVariant(id) {
    const variant = getVariant(id);
    if (!variant || this.ownsVariant(id)) return false;
    if (!this.spend(variant.price, variant.currency)) return false;
    this.grantVariant(id);
    return true;
  }

  /** Add a variant (and its base Puffle) without charging. */
  grantVariant(id) {
    const variant = getVariant(id);
    if (!variant) return false;
    if (!this.data.rushVariants) this.data.rushVariants = [];
    if (!this.data.rushVariants.includes(id)) this.data.rushVariants.push(id);
    if (!this.data.species.includes(variant.speciesId)) this.data.species.push(variant.speciesId);
    this.persist();
    return true;
  }

  /**
   * Wear a variant: its Puffle, body tint and matching ground trail (the
   * trail is worn only when already owned; the variant never takes a trail
   * away). Passing '' takes the variant off and clears the tint.
   */
  selectVariant(id) {
    if (!id) {
      this.data.selectedVariant = '';
      this.data.bodyColor = '';
      this.persist();
      return true;
    }
    const variant = getVariant(id);
    if (!variant || !this.ownsVariant(id)) return false;
    this.data.selectedVariant = id;
    this.data.selectedSpecies = variant.speciesId;
    this.data.bodyColor = variant.tint;
    if ((this.data.trails || []).includes(variant.trail)) this.data.selectedTrail = variant.trail;
    this.persist();
    return true;
  }

  setRushMode(on) {
    this.data.rushMode = on === true;
    this.persist();
    return this.data.rushMode;
  }

  /** The Lucky Drop is free once per calendar day. */
  luckyDropReady(today = missionDateKey()) {
    return this.data.luckyDropDate !== today;
  }

  /**
   * Claim today's Lucky Drop: a rare variant, a fire/lightning trail or
   * currency. Streaks count consecutive days. Duplicates pay out in stars.
   */
  claimLuckyDrop(rng = Math.random, today = missionDateKey()) {
    if (!this.luckyDropReady(today)) return { kind: 'cooldown' };
    const [y, m, day] = String(today).split('-').map(Number);
    const yesterday = missionDateKey(new Date(y, (m || 1) - 1, (day || 1) - 1));
    this.data.luckyStreak = this.data.luckyDropDate === yesterday ? (this.data.luckyStreak || 0) + 1 : 1;
    this.data.luckyDropDate = today;
    const prize = luckyDropPrize(rng, this.data.rushVariants || [], this.data.trails || []);
    if (prize.kind === 'variant') {
      const isNew = !this.ownsVariant(prize.id);
      this.grantVariant(prize.id);
      if (!isNew) this.data.coins += 250;
      this.persist();
      return { ...prize, isNew, streak: this.data.luckyStreak };
    }
    if (prize.kind === 'trail') {
      const isNew = !(this.data.trails || []).includes(prize.id);
      if (isNew) this.data.trails.push(prize.id);
      else this.data.coins += 200;
      this.persist();
      return { ...prize, isNew, streak: this.data.luckyStreak };
    }
    this.data[prize.kind] = (this.data[prize.kind] || 0) + prize.amount;
    this.persist();
    return { ...prize, streak: this.data.luckyStreak };
  }

  /* ── Companion Puffles: raising, young bonds and the Static Duet ──
     Friendship is the raising track for companions (playing, feeding
     and adventuring together). The Glitch Nest rules are the design's
     kind rules: a duet never takes a puffle away, never costs anything,
     and a companion key can only be Mastered once. */

  companionFriendshipPoints(key) {
    return this.data.companionFriendship?.[key] || 0;
  }

  raiseCompanion(key, points) {
    if (!isCompanionKey(key)) return this.companionFriendshipPoints(key);
    if (!this.data.companionFriendship) this.data.companionFriendship = {};
    const next = Math.min(
      PUFFLE_GLITCH.MAX_FRIENDSHIP,
      Math.max(0, this.companionFriendshipPoints(key) + Math.floor(points || 0)),
    );
    this.data.companionFriendship[key] = next;
    this.persist();
    return next;
  }

  bondYoungCompanion(key) {
    if (!isCompanionKey(key)) return false;
    if (!Array.isArray(this.data.youngCompanions)) this.data.youngCompanions = [];
    if (this.data.youngCompanions.includes(key)) return false;
    this.data.youngCompanions.push(key);
    this.persist();
    return true;
  }

  isCompanionMastered(key) {
    return Array.isArray(this.data.masteredCompanions) && this.data.masteredCompanions.includes(key);
  }

  /**
   * Play the Static Duet in the Glitch Nest for one companion key.
   * Returns { key, stamp, bonusCoins } on success, null when no young +
   * fully-raised pair can duet. On success both puffles keep everything
   * they had — the young bond and the friendship stay — the key gains
   * its Mastered stamp, and the Mastered Sparkle drops bonus coins.
   */
  performStaticDuet(key) {
    const young = Array.isArray(this.data.youngCompanions) ? this.data.youngCompanions : [];
    const mastered = Array.isArray(this.data.masteredCompanions) ? this.data.masteredCompanions : [];
    if (!PUFFLE_GLITCH.canDuet(key, young, this.data.companionFriendship || {}, mastered)) return null;
    const bonusCoins = PUFFLE_GLITCH.duetBonusCoins();
    this.data.masteredCompanions = [...mastered, key];
    if (key.startsWith('dripple_') && !this.data.species.includes(MASTERED_DRIPPLE_ID)) this.data.species.push(MASTERED_DRIPPLE_ID);
    this.data.coins = (this.data.coins || 0) + bonusCoins;
    this.data.totalCoins = (this.data.totalCoins || 0) + bonusCoins;
    this.persist();
    return { key, stamp: PUFFLE_GLITCH.masteredStamp(key), bonusCoins };
  }

  petXp(id) {
    return this.data.pets[id]?.xp || 0;
  }

  addPetXp(id, amount) {
    if (!this.data.pets[id]) this.data.pets[id] = { xp: 0 };
    this.data.pets[id].xp += amount;
    const companion = getSpecies(id);
    if (companion?.companionKey) {
      const key = companion.companionKey;
      if (!Array.isArray(this.data.youngCompanions)) this.data.youngCompanions = [];
      if (!this.data.youngCompanions.includes(key)) this.data.youngCompanions.push(key);
      if (!this.data.companionFriendship) this.data.companionFriendship = {};
      const points = Math.max(0, Math.floor(Number(amount) || 0));
      this.data.companionFriendship[key] = Math.min(PUFFLE_GLITCH.MAX_FRIENDSHIP, (this.data.companionFriendship[key] || 0) + points);
    }
    this.persist();
    return this.data.pets[id].xp;
  }

  toggleTeam(id) {
    const team = this.data.team;
    const i = team.indexOf(id);
    if (i >= 0) team.splice(i, 1);
    else if (team.length < 5) team.push(id);
    else return false;
    this.persist();
    return true;
  }

  addEgg(tier = 'common') {
    if (!Object.hasOwn(this.data.eggs, tier)) return false;
    this.data.eggs[tier] += 1;
    this.persist();
    return true;
  }

  hatchEgg(tier) {
    const rarityPools = {
      common: ['common', 'uncommon'],
      rare: ['rare', 'epic'],
      epic: ['epic', 'legendary'],
      legendary: ['legendary', 'mythic', 'ancient', 'divine', 'cosmic', 'celestial', 'hollowborn', 'eternal', 'creator'],
      cosmos: ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'ancient', 'divine', 'cosmic', 'celestial'],
    };
    const rarities = rarityPools[tier];
    if (!rarities || !this.data.eggs[tier]) return null;
    if (tier === 'cosmos' || Math.random() < 0.3) {
      const cosmicRarities={common:['common','uncommon'],rare:['rare','epic'],epic:['epic','legendary','mythic'],legendary:['legendary','mythic','ancient','divine','cosmic','celestial'],cosmos:['common','uncommon','rare','epic','legendary','mythic','ancient','divine','cosmic','celestial']}[tier];
      let bloodline=null;
      for(let attempt=0;attempt<120;attempt+=1){
        const candidate=cosmosBloodline(1+Math.floor(Math.random()*COSMOS_COUNTS.bloodlines));
        if(cosmicRarities.includes(candidate.rarity)&&!this.data.species.includes(candidate.id)){bloodline=candidate;break;}
      }
      if(!bloodline)bloodline=cosmosBloodline(1+Math.floor(Math.random()*COSMOS_COUNTS.bloodlines));
      this.data.eggs[tier]-=1;
      const isNew=!this.data.species.includes(bloodline.id);
      const duplicateCoins=50+(RARITIES[bloodline.rarity]?.tier||1)*25;
      if(isNew){
        this.data.species.push(bloodline.id);
        this.data.genomes ||= {};
        this.data.genomes[bloodline.id]={genes:{shell:bloodline.body[0],core:bloodline.crystal,locomotion:bloodline.skill,pigment:bloodline.element,mutation:bloodline.accessory},
          phenotype:{roll:bloodline.skill,aura:bloodline.aura,colour:bloodline.body[0],accent:bloodline.body[1]},rarity:bloodline.rarity};
      }else{
        this.data.wild[bloodline.id]=(this.data.wild[bloodline.id]||0)+1;
        this.data.coins+=duplicateCoins;
      }
      this.persist();
      return {id:bloodline.id,name:bloodline.name,isNew,genome:this.data.genomes?.[bloodline.id]||null,tier,cosmos:true,bloodline,duplicateCoins:isNew?0:duplicateCoins};
    }
    // A tier opens a random egg from the hundred-egg catalog whose variant fits
    // the tier, so what hatches is a real egg from a real realm.
    const eggPool = EGGS.filter((e) => rarities.includes(e.rarity));
    const eggSpecies = new Set((eggPool.length ? eggPool : EGGS).map((e) => e.speciesId));
    const candidates = SPECIES.filter((s) => eggSpecies.has(s.id));
    const candyPool = SPECIES.filter((s) => s.model && rarities.includes(s.rarity) && !this.data.species.includes(s.id));
    if (!candidates.length && !candyPool.length) return null;

    this.data.eggs[tier] -= 1;
    // Candy Crew characters can hatch from an egg of their own rarity too.
    const candyPick = candyPool.length && Math.random() < 0.35
      ? candyPool[Math.floor(Math.random() * candyPool.length)]
      : null;
    const unowned = candidates.filter((s) => !this.data.species.includes(s.id));
    const pool = unowned.length ? unowned : candidates;
    const pick = candyPick || pool[Math.floor(Math.random() * pool.length)];
    const isNew = !this.data.species.includes(pick.id);
    const matchingEggs = EGGS.filter((egg) => egg.speciesId === pick.id && egg.rarity === pick.rarity);
    const inheritedEgg = matchingEggs.length
      ? matchingEggs[Math.floor(Math.random() * matchingEggs.length)]
      : EGGS.find((egg) => egg.speciesId === pick.id);
    const genome = inheritedEgg?.genome || null;
    if (isNew) {
      this.data.species.push(pick.id);
      if (genome) {
        if (!this.data.genomes || typeof this.data.genomes !== 'object') this.data.genomes = {};
        this.data.genomes[pick.id] = genome;
      }
    }
    else {
      this.data.wild[pick.id] = (this.data.wild[pick.id] || 0) + 1;
    this.data.coins += 50 + RARITIES[pick.rarity].tier * 25;
    }
    this.persist();
    return {
    id: pick.id,
    name: pick.name,
    isNew,
    genome,
    tier,
    duplicateCoins: isNew ? 0 : 50 + RARITIES[pick.rarity].tier * 25,
    };
  }

  upgradeHabitat() {
    const next = HABITAT_UPGRADES[this.data.habitatLevel + 1];
    if (!next || !this.canAfford(next.coins, 'coins') || !this.canAfford(next.blossoms, 'blossoms')) return false;
    this.data.coins -= next.coins;
    this.data.blossoms -= next.blossoms;
    this.data.habitatLevel += 1;
    this.persist();
    return true;
  }

  claimGift() {
    const today = missionDateKey();
    if (this.data.giftDate === today) return null;
    const previousDate = this.data.giftStreakDate || this.data.giftDate;
    const previous = previousDate ? new Date(`${previousDate}T00:00:00`) : null;
    const current = new Date(`${today}T00:00:00`);
    const consecutive = previous && Math.round((current - previous) / 86400000) === 1;
    this.data.giftStreak = consecutive ? this.data.giftStreak + 1 : 1;
    this.data.giftStreakDate = today;
    this.data.giftDate = today;
    const streak = this.data.giftStreak;
    // Every check-in hands over an egg; longer streaks hand over better ones.
    const eggTier = streak % 7 === 0 ? 'legendary' : streak % 3 === 0 ? 'epic' : 'common';
    const reward = {
      coins: 100 + 10 * Math.min(streak, 7),
      blossoms: 5 + (streak % 7 === 0 ? 5 : 0),
      crystals: 1 + (streak % 7 === 0 ? 2 : 0),
      keys: 1,
      egg: eggTier,
      streak,
    };
    // seasonal bonus during seasonal events
    const season = currentSeason();
    if (season) reward.blossoms += 3;
    // Some daily gifts also bring home a Candy Crew character.
    if (this.data.giftCandyDate !== today && Math.random() < 0.35) {
      const pick = this.randomUnownedCandyCrew();
      if (pick) {
        this.data.species.push(pick.id);
        this.data.giftCandyDate = today;
        reward.puffle = pick.id;
        reward.puffleName = pick.name;
      }
    }
    this.grant(reward);
    this.addEgg(eggTier);
    return reward;
  }

  /** Keep the fastest pace as a ghost to race on later runs. */
  recordGhost(distance, samples, lanes, species) {
    if (!Array.isArray(samples) || samples.length < 4) return false;
    const prior = this.data.ghost;
    if (prior && prior.d >= distance) return false;
    const keep = Math.min(samples.length, 1600);
    this.data.ghost = {
      d: Math.floor(distance),
      s: samples.slice(0, keep),
      l: (Array.isArray(lanes) ? lanes : []).slice(0, keep),
      species: typeof species === 'string' ? species : this.data.selectedSpecies,
    };
    this.persist();
    return true;
  }

  /**
   * Finish a run safely: best distance, high score, run count, total
   * distance, visited realm and the leaderboard row are written and
   * persisted together, before anything else can throw. Non-finite
   * numbers are treated as 0 so a glitch can never poison the high
   * score or break level completion/unlocking after a new best.
   */
  recordResult(entry = {}) {
    const dist = Math.max(0, Math.floor(Number(entry.distance) || 0));
    const score = Math.max(0, Math.floor(Number(entry.score) || 0));
    const newBest = dist > (this.data.best || 0);
    const newHighScore = score > (this.data.bestScore || 0);
    this.data.best = Math.max(this.data.best || 0, dist);
    this.data.bestScore = Math.max(this.data.bestScore || 0, score);
    this.data.runs = (this.data.runs || 0) + 1;
    this.data.totalDistance = (this.data.totalDistance || 0) + dist;
    if (Number.isInteger(entry.realm)) this.visitRealm(entry.realm);
    this.recordRun({ ...entry, distance: dist, score });
    this.persist();
    return { newBest, newHighScore, best: this.data.best, bestScore: this.data.bestScore };
  }

  /** Record a run result into the local leaderboards: distance, stars,
   *  speed and weekly, each kept to its own top 10. */
  recordRun(entry) {
    if (!this.data.leaderboards) this.data.leaderboards = [];
    const speed = Math.max(0, Number(entry.speed) || 0);
    const row = {
      species: entry.species,
      distance: Math.floor(entry.distance || 0),
      score: Math.floor(entry.score || 0),
      coins: Math.floor(entry.coins || 0),
      speed: Math.round(speed * 10) / 10,
      gates: entry.gates,
      mode: entry.mode === 'rush' ? 'rush' : 'normal',
      date: new Date().toISOString().slice(0, 10),
    };
    this.data.leaderboards.push(row);
    // Keep ten runs for every board: ten rows can cover four short lists.
    this.data.leaderboards.sort((a, b) => b.distance - a.distance || b.score - a.score);
    this.data.leaderboards = this.data.leaderboards.slice(0, 30);
    this.data.bestSpeed = Math.max(this.data.bestSpeed || 0, row.speed);
    // Weekly: only the runs of the last 7 days, newest kept first.
    if (!Array.isArray(this.data.weeklyRuns)) this.data.weeklyRuns = [];
    const weekAgo = Date.now() - 7 * 86400000;
    this.data.weeklyRuns.push({ ...row, at: Date.now() });
    this.data.weeklyRuns = this.data.weeklyRuns
      .filter((r) => (r.at || 0) >= weekAgo)
      .sort((a, b) => b.at - a.at)
      .slice(0, 40);
    this.persist();
  }

  /** The top 10 for one board: 'distance' | 'coins' | 'speed' | 'weekly' | 'rush'. Local only: there is no online backend. */
  leaderboard(kind = 'distance') {
    const sorters = {
      distance: (a, b) => b.distance - a.distance || b.score - a.score,
      coins: (a, b) => b.coins - a.coins || b.distance - a.distance,
      speed: (a, b) => (b.speed || 0) - (a.speed || 0) || b.distance - a.distance,
      weekly: (a, b) => b.distance - a.distance || b.score - a.score,
    };
    const sort = sorters[kind] || sorters.distance;
    let rows;
    if (kind === 'weekly') {
      const weekAgo = Date.now() - 7 * 86400000;
      rows = (this.data.weeklyRuns || []).filter((r) => (r.at || 0) >= weekAgo);
      // Boards made before weeklyRuns existed still show their last 7 days.
      if (!rows.length) {
        rows = (this.data.leaderboards || []).filter((r) => (Date.parse(r.date) || 0) >= weekAgo);
      }
    } else if (kind === 'rush') {
      rows = (this.data.leaderboards || []).filter((r) => r.mode === 'rush');
    } else {
      rows = [...(this.data.leaderboards || [])];
    }
    return rows.sort(sort).slice(0, 10).map((r) => ({
      species: r.species,
      distance: r.distance || 0,
      score: r.score || 0,
      coins: r.coins || 0,
      speed: r.speed || 0,
      mode: r.mode || 'normal',
      date: r.date || '',
    }));
  }

  /** Claim seasonal reward once per season. */
  claimSeason() {
    const season = currentSeason();
    if (!season) return null;
    if (this.data.seasonClaimed === season.id) return null;
    this.data.seasonClaimed = season.id;
    this.grant(season.reward);
    this.persist();
    return season;
  }

  seasonAvailable() {
    const season = currentSeason();
    if (!season) return false;
    return this.data.seasonClaimed !== season.id;
  }

  /** Record a day played for the Days Played achievement. */
  recordDayPlayed(today = missionDateKey()) {
    if (!this.data.daysPlayed) this.data.daysPlayed = [];
    if (!this.data.daysPlayed.includes(today)) {
      this.data.daysPlayed.push(today);
      this.data.daysPlayed.sort();
      this.persist();
    }
  }

  /**
   * Count one time the game was opened ("came in"), and refresh the
   * lifetime stats: first/last played and the day streak. Called once
   * per app open from main.js. Existing saves keep everything; their
   * first day is seeded from daysPlayed on load.
   */
  recordOpen(now = new Date()) {
    const today = missionDateKey(now);
    const yesterday = missionDateKey(new Date(now.getTime() - 86400000));
    const days = this.data.daysPlayed || [];
    const lastDay = days.length ? days[days.length - 1] : '';
    this.data.openCount = (this.data.openCount || 0) + 1;
    if (!this.data.firstPlayedAt) this.data.firstPlayedAt = today;
    this.data.lastPlayedAt = today;
    if (lastDay === today) {
      this.data.currentStreak = Math.max(1, this.data.currentStreak || 1);
    } else if (lastDay === yesterday) {
      this.data.currentStreak = (this.data.currentStreak || 0) + 1;
    } else {
      this.data.currentStreak = 1;
    }
    this.data.bestStreak = Math.max(this.data.bestStreak || 0, this.data.currentStreak);
    this.recordDayPlayed(today);
    this.persist();
    return this.stats();
  }

  /** Lifetime stats for the profile screen. */
  stats() {
    const d = this.data;
    return {
      daysPlayed: (d.daysPlayed || []).length,
      openCount: d.openCount || 0,
      currentStreak: d.currentStreak || 0,
      bestStreak: d.bestStreak || 0,
      firstPlayedAt: d.firstPlayedAt || '',
      lastPlayedAt: d.lastPlayedAt || '',
      timePlayed: d.timePlayed || 0,
      runs: d.runs || 0,
    };
  }

  /** Get achievement progress for a given achievement id. */
  achievementProgress(id) {
    const d = this.data;
    switch (id) {
      case 'highscore': return Math.max(d.bestScore || 0, d.best || 0);
      case 'puffles': return this.ownedTypeIds().length;
      case 'variants': return (d.species || []).filter((s) => s.includes('.') && !s.startsWith('special.')).length;
      case 'specials': return (d.species || []).filter((s) => s.startsWith('special.')).length;
      case 'coins': return (d.totalCoins || d.coins || 0);
      case 'days': return (d.daysPlayed || []).length;
      default: return 0;
    }
  }

  /** Check all achievements and return newly completed tiers. */
  checkAchievements() {
    if (!this.data.achievements) this.data.achievements = {};
    // Achievement tiers are derived from progress, so a renamed
    // achievement id simply re-derives its tier on the next check.
    const completed = [];
    for (const ach of ACHIEVEMENTS) {
      const progress = this.achievementProgress(ach.id);
      const tier = achievementTier(ach, progress);
      const prev = this.data.achievements[ach.id] || -1;
      if (tier > prev) {
        this.data.achievements[ach.id] = tier;
        for (let t = prev + 1; t <= tier; t++) {
          completed.push({ achievement: ach, tier: t, label: ach.tiers[t].label });
        }
      }
    }
    if (completed.length) this.persist();
    return completed;
  }

  /** Unique Puffle types owned (at least one variant of the type). */
  ownedTypeIds() {
    const ids = new Set();
    for (const id of this.data.species || []) {
      if (typeof id !== 'string' || id.startsWith('special.')) continue;
      ids.add(id.split('.')[0]);
    }
    return [...ids].filter((id) => TYPES.some((t) => t.id === id));
  }

  visitedRealmCount() {
    return (this.data.visitedRealms || []).length;
  }

  /** Lifetime collection completion across every track. */
  completion() {
    const d = this.data;
    const puffles = TYPES.length ? this.ownedTypeIds().length / TYPES.length : 0;
    const variantsOwned = (d.species || []).filter((s) => s.includes('.') && !s.startsWith('special.')).length;
    const variants = Math.min(1, variantsOwned / 60);
    const specialsOwned = (d.species || []).filter((s) => s.startsWith('special.')).length;
    const specials = SPECIALS.length ? specialsOwned / SPECIALS.length : 0;
    const trails = TRAILS.length ? (d.trails || []).length / TRAILS.length : 0;
    const realms = BIOMES.length ? this.visitedRealmCount() / BIOMES.length : 0;
    let tiers = 0;
    for (const ach of ACHIEVEMENTS) tiers += Math.max(0, (d.achievements?.[ach.id] ?? -1) + 1);
    const achievements = (ACHIEVEMENTS.length * 5) ? tiers / (ACHIEVEMENTS.length * 5) : 0;
    const groups = { puffles, variants, specials, trails, realms, achievements };
    const pct = Math.round((puffles + variants + specials + trails + realms + achievements) / 6 * 100);
    return { pct, groups, counts: { puffles: this.ownedTypeIds().length, pufflesTotal: TYPES.length, variants: variantsOwned, specials: specialsOwned, specialsTotal: SPECIALS.length, trails: (d.trails || []).length, trailsTotal: TRAILS.length, realms: this.visitedRealmCount(), realmsTotal: BIOMES.length, tiers, tiersTotal: ACHIEVEMENTS.length * 5 } };
  }

  /** Collection milestones: reward the player as completion grows. */
  checkMilestones() {
    const { pct } = this.completion();
    if (!this.data.milestones) this.data.milestones = {};
    const table = [
      { at: 10, reward: { coins: 250 }, label: '10% Collection' },
      { at: 25, reward: { coins: 600, blossoms: 5 }, label: '25% Collection' },
      { at: 50, reward: { coins: 1200, blossoms: 12, keys: 1 }, label: '50% Collection' },
      { at: 75, reward: { coins: 2500, blossoms: 25, keys: 2 }, label: '75% Collection' },
      { at: 100, reward: { coins: 6000, blossoms: 60, keys: 5 }, label: '100% Collection' },
    ];
    const earned = [];
    for (const m of table) {
      if (pct >= m.at && !this.data.milestones[m.at]) {
        this.data.milestones[m.at] = true;
        this.data.totalCoins = (this.data.totalCoins || 0) + (m.reward.coins || 0);
        this.data.coins = (this.data.coins || 0) + (m.reward.coins || 0);
        this.data.blossoms = (this.data.blossoms || 0) + (m.reward.blossoms || 0);
        this.data.keys = (this.data.keys || 0) + (m.reward.keys || 0);
        earned.push(m);
      }
    }
    if (earned.length) this.persist();
    return earned;
  }

  /** Remember which realms the player has reached. */
  visitRealm(index) {
    if (!this.data.visitedRealms) this.data.visitedRealms = [];
    if (!this.data.visitedRealms.includes(index)) {
      this.data.visitedRealms.push(index);
      this.persist();
    }
  }

  giftAvailable() {
    return this.data.giftDate !== missionDateKey();
  }

  /** Cycle through time of day options. */
  /** Preferred steering style: drag, arrows or tilt. */
  setControl(mode) {
    if (!['drag', 'arrows', 'tilt'].includes(mode)) return this.d.controlMode || 'drag';
    this.d.controlMode = mode;
    this.persist();
    return mode;
  }

  /** How quickly the Puffle chases the finger (4 = floaty, 24 = snappy). */
  setFollowSpeed(speed) {
    const next = Math.round(Number(speed));
    if (!Number.isFinite(next)) return this.d.followSpeed || 12;
    this.d.followSpeed = Math.min(24, Math.max(4, next));
    this.persist();
    return this.d.followSpeed;
  }

  setWeatherEnabled(enabled) {
    this.d.weatherEnabled = !!enabled;
    this.persist();
    return this.d.weatherEnabled;
  }

  /** Show the on-screen jump / slide / arrow buttons during a run. */
  setShowButtons(enabled) {
    this.d.showButtons = !!enabled;
    this.persist();
    return this.d.showButtons;
  }

  /** Switch the graphics between the full look and the lighter phone mode. */
  cycleGraphicsMode() {
    this.d.graphicsMode = this.d.graphicsMode === 'fast' ? 'normal' : 'fast';
    this.persist();
    return this.d.graphicsMode;
  }

  /** Rock or calm: the soundtrack every level is played in. */
  setMusicStyle(style) {
    this.d.musicStyle = style === 'calm' ? 'calm' : 'rock';
    this.persist();
    return this.d.musicStyle;
  }

  setLanguage(language) {
    this.d.language = language === 'pl' ? 'pl' : 'en';
    this.persist();
    return this.d.language;
  }

  setAudioSetting(key, value) {
    if (key === 'musicVolume' || key === 'sfxVolume') this.d[key] = Math.max(0, Math.min(1, Number(value) || 0));
    else if (key === 'musicMuted' || key === 'sfxMuted') this.d[key] = !!value;
    else return undefined;
    this.persist();
    return this.d[key];
  }

  /** Collect the little badge a level hands over the first time you clear it. */
  awardBadge(realmId) {
    if (!realmId) return false;
    this.d.levelBadges = this.d.levelBadges || {};
    if (this.d.levelBadges[realmId]) return false;
    this.d.levelBadges[realmId] = Date.now();
    this.persist();
    return true;
  }

  badgeCount() {
    return Object.keys(this.d.levelBadges || {}).length;
  }

  /** Add seconds of played time to the lifetime profile. */
  addPlayTime(seconds) {
    const s = Math.max(0, Math.round(seconds || 0));
    if (!s) return;
    this.d.timePlayed = (this.d.timePlayed || 0) + s;
  }

  cycleTimeOfDay() {
    const options = ['day', 'sunset', 'night'];
    const idx = options.indexOf(this.data.timeOfDay || 'day');
    this.data.timeOfDay = options[(idx + 1) % options.length];
    this.persist();
    return this.data.timeOfDay;
  }

  /** One Candy Crew character the player does not own yet, or null. */
  randomUnownedCandyCrew() {
    const pool = SPECIES.filter((s) => s.model && !this.data.species.includes(s.id));
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  missionProgress(type, amount, { max = false } = {}) {
    this.ensureDaily();
    this.ensureWeekly();
    const finished = [];
    const today = missionDateKey();
    for (const [missions, daily] of [[this.data.missions, true], [this.data.weeklyMissions, false]]) {
      for (const m of missions) {
        if (m.done || m.type !== type) continue;
        m.progress = max ? Math.max(m.progress, amount) : m.progress + amount;
        if (m.progress >= m.target) {
          m.done = true;
          // The first daily mission finished each day wins a new Candy Crew
          // character, so the Daily Awards can hand them out too.
          if (daily && this.data.dailyCandyDate !== today) {
            const pick = this.randomUnownedCandyCrew();
            if (pick) {
              this.data.species.push(pick.id);
              this.data.dailyCandyDate = today;
              m.award = { id: pick.id, name: pick.name };
            }
          }
          this.grant(m.reward);
          finished.push(m);
        }
      }
    }
    if (finished.length) this.persist();
    return finished;
  }
}
