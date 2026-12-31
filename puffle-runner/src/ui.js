import { FURNITURE, FURNITURE_SLOTS, furnitureById } from './furniture.js';
import {
  SPECIES,
  SPECIALS,
  TRAILS,
  BOARDS,
  FLOOR_SHOP,
  TIME_FLOORS,
  timeFloorOpen,
  RARITIES,
  POWERUPS,
  PRICE_LABEL,
  TYPES,
  SHINIES,
  SHINY_BY_ID,
  STAGES,
  SKILLS,
  WEATHERS,
  CURRENCIES,
  BIOMES,
  ELEMENTS,
  EGGS,
  TYPE_BY_ID,
  stageForXp,
  getSpecies,
  ABILITIES,
  RUSH_VARIANTS,
  biomeTheme,
  cosmosWorld,
  cosmosGalaxy,
} from './catalog.js';
import { currentSeason, HABITAT_UPGRADES, realmUnlockPrice } from './save.js';
import { BODY_COLORS } from './skin-wearer.js';
import { PLAN_COURSES } from './levels.js';
import { LEVEL_TYPES, levelTypeForIndex, levelTypeCounts } from './level-types.js';
import { ACHIEVEMENTS, achievementTier } from './achievements.js';
import { STAGES as PLAN_STAGES } from './stages.js';
import { translate as tr, normalizeLanguage, missionCopy, runtimeCopy, formatCopy } from './localization.js';
import { localizeStyleCopy } from './style-localization.js';
import { PUFFLE_GLITCH, companionPetByKey } from './companion-puffles.js';

/* Level pictures shown behind the start screen. Tapping LEVELS cycles
   to the next picture every tap; tapping a stage card uses its picture. */
export const TITLE_LEVEL_BACKGROUNDS = [
  '/assets/levels/candy-rainbow-road.png',
  '/assets/levels/crystal-caverns.jpg',
  '/assets/levels/boba-bazaar.jpg',
  '/assets/levels/waffle-skyway.jpg',
  '/assets/levels/neon-arcade-taffy.jpg',
  '/assets/levels/winter-festival-frosting.jpg',
  '/assets/levels/gummy-bear-forest.jpg',
  '/assets/levels/donut-factory.jpg',
  '/assets/levels/macaron-city.jpg',
  '/assets/levels/sea-shell-shores.jpg',
  '/assets/levels/breakfast-forest.jpg',
  '/assets/levels/lava-volcano.png',
];

function replayHudAnimation(element, className) {
  if (!element) return;
  element.classList.remove(className);
  // Reading layout restarts the CSS keyframe when the same score changes again.
  void element.offsetWidth;
  element.classList.add(className);
}

/**
 * The newest picture levels. They sit deep in the trail, so they stay open to
 * play from the level list on any save. The last six are The Finishing Touches.
 */
export const NEW_LEVEL_IDS = [
  'mallowswirl', 'creamrainbow', 'woolrainbow', 'cuddlecloud',
  'pearlpier', 'donut', 'macaron', 'gummy', 'churro', 'pancake',
  'crystalcavernglaze', 'bubblegumsodavolcano', 'midnightbobabazaar',
  'waffleconeskyway', 'neonarcadetaffy', 'winterfestivalfrosting',
  'chocolatefactory',
  'lavavolcano',
  'underwateratlantis',
  'gingerbreadcosmos',
  'goldendragonpalace',
  'candyrainbowroad',
  'crystalpalacecloud',
  'neonstarlane',
  'icecreamcherrysky',
  'boardwalkpopcorn',
  'rainbowskycastle',
  'midnightcakeroad',
  'gummybearwaffleroad',
  'starrygummynight',
  'starrycloudcastle',
  'mushroomsodanight',
  'alien-saucer-landing', 'alien-moonmallow', 'alien-comet-cove',
  'alien-bubblegum-nebula', 'alien-star-sprinkle', 'alien-gumdrop-galaxy',
  'alien-moon-base', 'alien-rainbow-rocket',
];

/** A check that the level list shows every level once, with a name and a course. */
export function levelListReport(listedCount) {
  const ids = BIOMES.map((b) => b.id);
  const unique = new Set(ids);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  const courses = Object.keys(PLAN_COURSES).filter((id) => unique.has(id)).length;
  const newMissing = NEW_LEVEL_IDS.filter((id) => !unique.has(id));
  const unnamed = BIOMES.filter((b) => !b.name || !b.name.trim()).length;
  const ok = listedCount === BIOMES.length && !dupes.length && !newMissing.length && !unnamed;
  return { levels: BIOMES.length, listed: listedCount, courses, dupes, newMissing, unnamed, ok };
}

/**
 * Look themes and fonts for the whole interface. Picked from STYLE on the
 * title bar, so the game does not have to stay pink and white.
 */
const hexToRgb = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const rgbToHex = (rgb) =>
  '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

const mix = (a, b, t) => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex([r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t]);
};

/** Builds the interface palette from the realm the player is running in. */
export function themeFromBiome(biome) {
  const crystal = biome?.crystal || '#ef5c9d';
  const sky = biome?.sky || '#ffe6f2';
  const rockDark = biome?.rockDark || '#2c1a3c';
  const ink = mix(rockDark, '#150c20', 0.68);
  return {
    id: 'auto',
    name: 'Match Level',
    accent: mix(crystal, ink, 0.32),
    hi: mix(crystal, '#ffffff', 0.4),
    lo: mix(crystal, ink, 0.55),
    soft: mix(crystal, sky, 0.84),
    ink,
    ink2: mix(ink, crystal, 0.38),
    ink3: mix(ink, '#ffffff', 0.46),
    paper: mix(sky, '#ffffff', 0.82),
    paper2: mix(sky, '#ffffff', 0.9),
    paper3: mix(sky, '#ffffff', 0.74),
    line: mix(crystal, '#ffffff', 0.78),
    line2: mix(crystal, '#ffffff', 0.58),
  };
}

export const UI_THEMES = [
  {
    id: 'auto', name: 'Match Level', note: 'Follows the colours of the level you are in.',
    accent: '#8a5cf5', hi: '#b98cff', lo: '#6a3fd0', soft: '#f3e9ff',
    ink: '#2c1a3c', ink2: '#6b5a80', ink3: '#9b8cae',
    paper: '#ffffff', paper2: '#fcf8fd', paper3: '#f5eef8', line: '#eee5f3', line2: '#dccde6',
  },
  {
    // Replaced by the candy-cloud artwork: pink to blue pastel, white clouds.
    id: 'sakura', name: 'Pastel Sky', note: 'Candy pink and sky blue, soft as cloud.',
    accent: '#f466a8', hi: '#ff9ed2', lo: '#c94b95', soft: '#ffe8f6',
    ink: '#412b52', ink2: '#77608c', ink3: '#a892ba',
    paper: '#ffffff', paper2: '#fff8fc', paper3: '#fcf0fa', line: '#f7e4f2', line2: '#ebd3e9',
  },
  {
    id: 'mint', name: 'Mint & Cream', note: 'Cool green with cream paper.',
    accent: '#25b48a', hi: '#5fd9ae', lo: '#178a68', soft: '#e3f8f1',
    ink: '#10382e', ink2: '#3f6d60', ink3: '#7e9d93',
    paper: '#fbfffd', paper2: '#f2fbf7', paper3: '#e7f6f0', line: '#dff0e9', line2: '#c8e4da',
  },
  {
    id: 'ocean', name: 'Ocean Blue', note: 'Deep sea blues and white.',
    accent: '#2f7fd9', hi: '#66a9ff', lo: '#1d5fa8', soft: '#e5f1ff',
    ink: '#10233a', ink2: '#3f5a78', ink3: '#8699b3',
    paper: '#fdfeff', paper2: '#f3f8ff', paper3: '#e7f0fc', line: '#dde9f8', line2: '#c6d8ee',
  },
  {
    // Replaced by the candy-cloud artwork: lilac castles and peach light.
    id: 'sunset', name: 'Lilac Sorbet', note: 'Lilac and peach, like the castle clouds.',
    accent: '#9b74ee', hi: '#c9a8ff', lo: '#7a51cf', soft: '#f0e6ff',
    ink: '#2f2344', ink2: '#665580', ink3: '#9c8cb4',
    paper: '#fffdfd', paper2: '#faf6ff', paper3: '#f3ecff', line: '#ece2fa', line2: '#dbcdEE',
  },
  {
    id: 'midnight', name: 'Midnight', note: 'Dark plum with lilac letters.',
    accent: '#a98bff', hi: '#c6b0ff', lo: '#7a55e0', soft: '#382a52',
    ink: '#f4edff', ink2: '#cfc0e8', ink3: '#a493c4',
    paper: '#241a35', paper2: '#2c2140', paper3: '#382a4e', line: '#3e3155', line2: '#54426f',
    scrim: 'rgba(8, 4, 16, 0.72)',
  },
  {
    id: 'mono', name: 'Ink & Paper', note: 'Grey ink on plain paper.',
    accent: '#3c3c48', hi: '#6b6b7a', lo: '#24242c', soft: '#eeeeF2',
    ink: '#1b1b22', ink2: '#55555f', ink3: '#8c8c98',
    paper: '#ffffff', paper2: '#f7f7f9', paper3: '#ededf1', line: '#e3e3e8', line2: '#cfcfd6',
  },
  {
    id: 'candy', name: 'Candy Pop', note: 'Strawberry pink, peach and creamy vanilla.',
    accent: '#f05f9d', hi: '#ff9fc4', lo: '#c63e7b', soft: '#ffe8f1',
    ink: '#49253c', ink2: '#80566f', ink3: '#ad8da0',
    paper: '#fffdfb', paper2: '#fff6f4', paper3: '#ffede9', line: '#f5dedf', line2: '#eac7ce',
  },
  {
    id: 'storybook', name: 'Storybook', note: 'Warm paper, rosewood and gentle gold.',
    accent: '#b86b73', hi: '#e7a49b', lo: '#874853', soft: '#f8e8df',
    ink: '#49313a', ink2: '#79606a', ink3: '#a68e94',
    paper: '#fffaf2', paper2: '#fbf1e4', paper3: '#f3e5d4', line: '#eadaca', line2: '#d9c3b1',
  },
  {
    id: 'meadow', name: 'Meadow Picnic', note: 'Fresh leaf green with sunny cream.',
    accent: '#5d9f70', hi: '#a4d58c', lo: '#39734e', soft: '#e7f5df',
    ink: '#243d2d', ink2: '#56745d', ink3: '#8da392',
    paper: '#fffef7', paper2: '#f7f8e9', paper3: '#edf2d9', line: '#e1e8cf', line2: '#cbd9b8',
  },
  {
    id: 'lavender', name: 'Lavender Dream', note: 'Dreamy violet, periwinkle and soft lilac.',
    accent: '#9275dc', hi: '#c1afff', lo: '#6950b2', soft: '#eee9ff',
    ink: '#332c50', ink2: '#696184', ink3: '#9b93b5',
    paper: '#fffefe', paper2: '#f8f6ff', paper3: '#efedff', line: '#e7e1fa', line2: '#d3c9ed',
  },
  {
    id: 'peach', name: 'Peach Fizz', note: 'Apricot, coral and warm lemonade.',
    accent: '#e98768', hi: '#ffc09b', lo: '#bd5d4b', soft: '#fff0e5',
    ink: '#4b302b', ink2: '#80615a', ink3: '#aa8c83',
    paper: '#fffdf9', paper2: '#fff6ed', paper3: '#ffecdf', line: '#f3dfd2', line2: '#e7c9b8',
  },
  {
    id: 'arcade', name: 'Star Arcade', note: 'Electric cyan and violet on deep space ink.',
    accent: '#36c8d8', hi: '#8aeaff', lo: '#2584b7', soft: '#dffaff',
    ink: '#182b48', ink2: '#49627f', ink3: '#829bb6',
    paper: '#f8fdff', paper2: '#edf8ff', paper3: '#e1f2ff', line: '#d4e9f5', line2: '#b8d8e9',
  }
];

export const UI_FONTS = [
  { id: 'fredoka', name: 'Fredoka', sample: 'Rounded and bouncy' },
  { id: 'clean', name: 'Clean', sample: 'Neutral and easy to read' },
  { id: 'serif', name: 'Storybook', sample: 'Warm serif letters' },
  { id: 'mono', name: 'Typewriter', sample: 'Fixed-width letters' },
];

export function applyUiLook(themeId, fontId, biome) {
  const picked = UI_THEMES.find((t) => t.id === themeId) || UI_THEMES[0];
  const theme = picked.id === 'auto' && biome ? themeFromBiome(biome) : picked;
  const root = document.documentElement.style;
  root.setProperty('--pink', theme.accent);
  root.setProperty('--pink-hi', theme.hi);
  root.setProperty('--pink-lo', theme.lo);
  root.setProperty('--pink-soft', theme.soft);
  root.setProperty('--grad-pink', `linear-gradient(180deg, ${theme.hi} 0%, ${theme.accent} 100%)`);
  root.setProperty('--ink', theme.ink);
  root.setProperty('--ink-2', theme.ink2);
  root.setProperty('--ink-3', theme.ink3);
  root.setProperty('--paper', theme.paper);
  root.setProperty('--paper-2', theme.paper2);
  root.setProperty('--paper-3', theme.paper3);
  root.setProperty('--line', theme.line);
  root.setProperty('--line-2', theme.line2);
  root.setProperty('--scrim', theme.scrim || 'rgba(28, 12, 40, 0.52)');
  document.documentElement.dataset.font = UI_FONTS.some((f) => f.id === fontId) ? fontId : 'fredoka';
  document.documentElement.dataset.theme = theme.id;
}

const GLYPH = {
  leaf: '🍃',
  petal: '🌸',
  cloud: '☁️',
  ice: '❄️',
  crown: '💎',
  star: '⭐',
  halo: '✨',
  crescent: '🌙',
  antler: '🦌',
  prime: '👑',
  fin: '🦈',
  wing: '🕊️',
  collar: '🐕',
  horn: '🦄',
  skull: '💀',
};

// The coin chip wears the same five-petal cherry blossom as the pickups.
const coinPetal = `<path d="M12 12c-2.4-.9-2.9-4.3-1.7-6.3.4-.7 1-1 1.4-.4.2.2.4.2.6 0 .4-.6 1-.3 1.4.4C14.9 7.7 14.4 11.1 12 12z"/>`;
const coinIcon = `<span class="ico coin"><svg viewBox="0 0 24 24">${coinPetal}${coinPetal.replace('<path ', '<path transform="rotate(72 12 12)" ')}${coinPetal.replace('<path ', '<path transform="rotate(144 12 12)" ')}${coinPetal.replace('<path ', '<path transform="rotate(216 12 12)" ')}${coinPetal.replace('<path ', '<path transform="rotate(288 12 12)" ')}<circle class="core" cx="12" cy="12" r="2.1"/></svg></span>`;
const blossomIcon = `<span class="ico blossom"><svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.4"/><circle cx="7" cy="12" r="3.4"/><circle cx="17" cy="12" r="3.4"/><circle cx="9.5" cy="17" r="3.4"/><circle cx="14.5" cy="17" r="3.4"/><circle cx="12" cy="12" r="2.4"/></svg></span>`;
const keyIcon = `<span class="ico key"><svg viewBox="0 0 24 24" style="fill:#ffe27a;stroke:#a8741a;stroke-width:1.2"><path d="M14.5 3a5.5 5.5 0 1 0 4.2 9.1l2 .1.6 2 1.6.1.2 1.7-2 .5-1.4-1.2-1.5 2.6-2.2-.6.2-2.4A5.5 5.5 0 0 0 14.5 3zm1.4 3.1a2.2 2.2 0 1 1-1.6 3.7 2.2 2.2 0 0 1 1.6-3.7z"/></svg></span>`;

export function avatarMarkup(species) {
  const shiny = species.shiny ? ` ${SHINY_BY_ID[species.shiny]?.cls || ''}` : '';
  const rainbow = species.rainbow ? ' pf-rainbow' : '';
  if (species.id === 'special.sprinklepuff') {
    return `<div class="pf${rainbow}${shiny}">
      <img class="pf-portrait" src="/assets/puffle-portrait.png" alt="">
    </div>`;
  }
  return `<div class="pf${rainbow}${shiny}" data-pat="${species.pattern || 'plain'}" style="--a:${species.body[0]};--b:${species.body[1]};--bl:${species.belly};--ck:${species.cheek};--cr:${species.crystal};--ir:${species.iris}">
    <span class="pf-aura"></span>
    <span class="pf-ear l"></span><span class="pf-ear r"></span>
    <span class="pf-tail"></span>
    <span class="pf-body"></span>
    <span class="pf-belly"></span>
    <span class="pf-cheek"></span><span class="pf-cheek r"></span>
    <span class="pf-eye"><i></i></span><span class="pf-eye r"><i></i></span>
    <span class="pf-crystal"></span>
    <span class="pf-accessory">${GLYPH[species.accessory] || '✦'}</span>
  </div>`;
}

const formatPlayTime = (seconds) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
};

export class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      hud: $('hud'),
      title: $('title'),
      over: $('over'),
      pause: $('pause'),
      quitConfirm: $('quitConfirm'),
      btnPauseIcon: $('btnPauseIcon'),
      btnKeepRunning: $('btnKeepRunning'),
      btnQuitYes: $('btnQuitYes'),
      panel: $('panel'),
      score: $('score'),
      dist: $('dist'),
      stageLabel: $('stageLabel'),
      stageName: $('stageName'),
      stageTag: $('stageTag'),
      stageFloor: $('stageFloor'),
      stageDistance: $('stageDistance'),
      stageTrack: $('stageFill')?.parentElement,
      stageFill: $('stageFill'),
      mult: $('mult'),
      hudCoins: $('hudCoins'),
      hudGems: $('hudGems'),
      hudBlossoms: $('hudBlossoms'),
      feverLabel: $('feverLabel'),
      feverFill: $('feverFill'),
      feverTrack: $('feverFill')?.parentElement,
      hudCombo: $('hudCombo'),
      powers: $('powers'),
      rideBadge: $('rideBadge'),
      rideName: $('rideName'),
      flightCard: $('flightCard'),
      flightKind: $('flightKind'),
      flightDist: $('flightDist'),
      flightCoins: $('flightCoins'),
      flightGems: $('flightGems'),
      toast: $('toast'),
      titleWallet: $('titleWallet'),
      titleAvatar: $('titleAvatar'),
      charPlate: $('charPlate'),
      charName: $('charName'),
      charRarity: $('charRarity'),
      bestDist: $('bestDist'),
      stageStrip: $('stageStrip'),
      collectLine: $('collectLine'),
      bestScore: $('bestScore'),
      panelBody: $('panelBody'),
      panelTabs: $('panelTabs'),
      sheetWallet: $('sheetWallet'),
      sheetTitle: $('sheetTitle'),
      overTitle: $('overTitle'),
      overSub: $('overSub'),
      rDist: $('rDist'),
      rBlossoms: $('rBlossoms'),
      rCoins: $('rCoins'),
      rScore: $('rScore'),
      rBestScore: $('rBestScore'),
      rBest: $('rBest'),
      rBank: $('rBank'),
      speedVal: $('speedVal'),
      gateLine: $('gateLine'),
      btnRevive: $('btnRevive'),
      reviveKeys: $('reviveKeys'),
      btnPlay: $('btnPlay'),
      btnAgain: $('btnAgain'),
      btnHome: $('btnHome'),
      btnResume: $('btnResume'),
      btnRestart: $('btnRestart'),
      btnQuit: $('btnQuit'),
      btnJump: $('btnJump'),
      btnSlide: $('btnSlide'),
      btnAbility: $('btnAbility'),
      abilityIcon: $('abilityIcon'),
      abilityName: $('abilityName'),
      abilityFill: $('abilityFill'),

      btnBoard: $('btnBoard'),
      btnLeft: $('btnLeft'),
      btnRight: $('btnRight'),
      panelClose: $('panelClose'),
      btnGift: $('btnGift'),
      btnSeason: $('btnSeason'),
      btnTod: $('btnTod'),
      btnPlinko: $('btnPlinko'),
      pauseMissions: $('pauseMissions'),
      plinko: $('plinko'),
      plinkoClose: $('plinkoClose'),
      plinkoDrop: $('plinkoDrop'),
      plinkoStatus: $('plinkoStatus'),
      plinkoResult: $('plinkoResult'),
      plinkoBall: $('plinkoBall'),
      plinkoPegs: $('plinkoPegs'),
      plinkoSlots: $('plinkoSlots'),
      btnPausePlinko: $('btnPausePlinko'),
      canvas: $('scene'),
    };

    // Model cards stay plain until the game fills these in.
    this.handlers = { modelFor: () => null, modelView: null };
    this.save = null;
    this.activeTab = 'characters';
    this.lbBoard = 'distance';
    this.powerEls = new Map();
    this.last = {};
    this.el.charPlate.onclick = () => this.handlers.featured?.(this.featuredSpecies?.id);
    this.el.btnPlay.onclick = () => this.handlers.play?.();
    this.el.btnAgain.onclick = () => this.handlers.again?.();
    this.el.btnHome.onclick = () => this.handlers.home?.();
    this.el.btnResume.onclick = () => this.handlers.resume?.();
    this.el.btnRestart.onclick = () => this.handlers.restart?.();
    this.el.btnQuit.onclick = () => this.handlers.quit?.();
    this.el.btnRevive.onclick = () => this.handlers.revive?.();
    this.el.btnPauseIcon.onclick = () => this.handlers.pause?.();
    this.el.btnKeepRunning.onclick = () => this.handlers.keepRunning?.();
    this.el.btnQuitYes.onclick = () => this.handlers.quitYes?.();
    this.el.btnGift.onclick = () => this.handlers.gift?.();
    this.el.btnSeason.onclick = () => this.handlers.season?.();
    this.el.btnTod.onclick = () => this.handlers.tod?.();
    this.el.btnPlinko.onclick = () => this.openPlinko();
    this.el.btnPausePlinko.onclick = () => this.openPlinko();
    this.el.plinkoClose.onclick = () => this.closePlinko();
    this.el.plinkoDrop.onclick = () => this.handlers.plinko?.();
    this.el.plinkoPegs.innerHTML = Array.from({ length: 7 }, (_, row) => {
      const count = row + 4;
      return `<div class="plinko-peg-row">${Array.from({ length: count }, () => '<i></i>').join('')}</div>`;
    }).join('');
    this.el.panelClose.onclick = () => this.handlers.closePanel?.();

    for (const btn of document.querySelectorAll('[data-panel]')) {
      if (btn.dataset.panel === 'realms') btn.addEventListener('click', () => this.cycleTitleBackground());
      btn.onclick = () => this.handlers.openPanel?.(btn.dataset.panel);
    }
    for (const btn of this.el.panelTabs.querySelectorAll('[data-tab]')) {
      btn.onclick = () => this.showTab(btn.dataset.tab);
    }
    this.filter = { type: 'all', owned: false, set: 'all', search: '' };
    this.el.panelBody.addEventListener('input', (e) => {
      const box = e.target.closest('[data-collect-search]');
      if (!box) return;
      this.filter.search = box.value;
      this.limit = 60;
      this.renderPanel();
      const next = this.el.panelBody.querySelector('[data-collect-search]');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });
    this.limit = 60;
    this.detail = null;

    this.el.panelBody.addEventListener('click', (e) => {
      const customEquip = e.target.closest('[data-custom-equip]');
      if (customEquip) {
        this.handlers.customPuffleEquip?.(customEquip.dataset.customEquip);
        this.renderPanel();
        return;
      }
      const staticDuet = e.target.closest('[data-static-duet]');
      if (staticDuet) {
        const result = this.save.performStaticDuet(staticDuet.dataset.staticDuet);
        if (result) this.toast(result.stamp.toUpperCase() + ' · +' + result.bonusCoins + ' BONUS COINS', 'good');
        this.renderPanel();
        return;
      }
      const buy = e.target.closest('[data-buy]');
      if (buy) {
        const [kind, id] = buy.dataset.buy.split(':');
        this.handlers.buy?.(kind, id);
        return;
      }
      const shopBuy = e.target.closest('[data-shop]');
      if (shopBuy) {
        this.handlers.shopBuy?.(shopBuy.dataset.shop);
        this.renderPanel();
        return;
      }
      const lbBoard = e.target.closest('[data-lbboard]');
      if (lbBoard) {
        this.lbBoard = lbBoard.dataset.lbboard;
        this.renderPanel();
        return;
      }
      const hatch = e.target.closest('[data-hatch]');
      if (hatch) {
        this.handlers.hatchEgg?.(hatch.dataset.hatch);
        this.renderPanel();
        return;
      }
      const cosmosStep = e.target.closest('[data-cosmos-world]');
      if (cosmosStep) {
        this.handlers.cosmosWorldStep?.(Number(cosmosStep.dataset.cosmosWorld));
        this.renderPanel();
        return;
      }
      const cosmosJump = e.target.closest('[data-cosmos-jump]');
      if (cosmosJump) {
        const value = this.el.panelBody.querySelector('[data-cosmos-world-input]')?.value;
        this.handlers.cosmosWorldSelect?.(Number(value));
        this.renderPanel();
        return;
      }
      const cosmosStart = e.target.closest('[data-cosmos-start]');
      if (cosmosStart) {
        this.handlers.startCosmosWorld?.(Number(cosmosStart.dataset.cosmosStart));
        this.renderPanel();
        return;
      }
      const level = e.target.closest('[data-startrealm]');
      if (level) {
        this.handlers.startRealm?.(Number(level.dataset.startrealm));
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-habitat-upgrade]')) {
        this.handlers.upgradeHabitat?.();
        this.renderPanel();
        return;
      }
      const homeView = e.target.closest('[data-home-view]');
      if (homeView) {
        const next = homeView.dataset.homeView;
        this.homeView = ['outside', 'village'].includes(next) ? next : 'inside';
        this.renderPanel();
        return;
      }
      const furnBuy = e.target.closest('[data-furn-buy]');
      if (furnBuy) {
        this.handlers.buyFurniture?.(furnBuy.dataset.furnBuy);
        this.renderPanel();
        return;
      }
      const furnSelect = e.target.closest('[data-furn-select]');
      if (furnSelect) {
        const id = furnSelect.dataset.furnSelect;
        this.furnDraft = this.furnDraft === id ? null : id;
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-furn-cancel]')) {
        this.furnDraft = null;
        this.renderPanel();
        return;
      }
      const furnSlot = e.target.closest('[data-furn-slot]');
      if (furnSlot) {
        const slot = Number(furnSlot.dataset.furnSlot);
        if (this.furnDraft) {
          this.handlers.placeFurniture?.(this.furnDraft, slot);
          this.furnDraft = null;
        } else {
          this.handlers.clearFurniture?.(slot);
        }
        this.renderPanel();
        return;
      }
      const couplePick = e.target.closest('[data-couple-pick]');
      if (couplePick) {
        const id = couplePick.dataset.couplePick;
        const draft = this.coupleDraft || [];
        this.coupleDraft = draft.includes(id) ? draft.filter((x) => x !== id) : [...draft, id].slice(-2);
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-couple-set]')) {
        const [a, b] = this.coupleDraft || [];
        if (this.handlers.setCouple?.(a, b)) this.coupleDraft = [];
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-couple-clear]')) {
        this.handlers.clearCouple?.();
        this.coupleDraft = [];
        this.renderPanel();
        return;
      }
      const filter = e.target.closest('[data-filter]');
      if (filter) {
        this.filter.type = filter.dataset.filter;
        this.limit = 60;
        this.detail = null;
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-owned]')) {
        this.filter.owned = !this.filter.owned;
        this.limit = 60;
        this.renderPanel();
        return;
      }
      const setBtn = e.target.closest('[data-set]');
      if (setBtn) {
        this.filter.set = setBtn.dataset.set;
        this.limit = 60;
        this.detail = null;
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-more]')) {
        this.limit += 60;
        this.renderPanel();
        return;
      }
      const lookSkin = e.target.closest('[data-look-skin]');
      if (lookSkin) {
        this.handlers.customize?.(this.detail, { skin: lookSkin.dataset.lookSkin });
        this.renderPanel();
        return;
      }
      const lookColor = e.target.closest('[data-look-color]');
      if (lookColor) {
        this.handlers.customize?.(this.detail, { color: lookColor.dataset.lookColor });
        this.renderPanel();
        return;
      }
      const card = e.target.closest('[data-detail]');
      if (card) {
        this.detail = card.dataset.detail;
        // A card you have opened no longer counts as new.
        const seen = this.save?.d?.seen;
        if (seen) {
          const cards = Array.isArray(seen.cards) ? seen.cards : [];
          if (!cards.includes(this.detail)) {
            this.save.d.seen = { ...seen, cards: [...cards, this.detail] };
            this.save.persist();
          }
        }
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-close-detail]')) {
        this.detail = null;
        this.renderPanel();
        return;
      }
      const control = e.target.closest('[data-control]');
      if (control) {
        this.handlers.control?.(control.dataset.control);
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-weather-toggle]')) {
        this.handlers.weatherToggle?.();
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-buttons-toggle]')) {
        this.handlers.buttonsToggle?.();
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-music-toggle]')) {
        this.handlers.musicToggle?.();
        this.renderPanel();
        return;
      }
      const audioMute = e.target.closest('[data-audio-mute]');
      if (audioMute) {
        this.handlers.audioMute?.(audioMute.dataset.audioMute);
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-graphics-toggle]')) {
        this.handlers.graphicsToggle?.();
        this.renderPanel();
        return;
      }
      const team = e.target.closest('[data-team]');
      if (team) {
        const ok = this.handlers.team?.(team.dataset.team);
        if (ok === false) this.toast('TEAM IS FULL (5)', 'bad');
        this.renderPanel();
        return;
      }
      const start = e.target.closest('[data-startrealm]');
      if (start) {
        this.handlers.startRealm?.(Number(start.dataset.startrealm));
        this.renderPanel();
        return;
      }
      const unlockRealm = e.target.closest('[data-unlockrealm]');
      if (unlockRealm) {
        this.handlers.unlockRealm?.(Number(unlockRealm.dataset.unlockrealm));
        this.renderPanel();
        return;
      }
      const languagePick = e.target.closest('[data-language]');
      if (languagePick) {
        this.handlers.language?.(languagePick.dataset.language);
        this.renderPanel();
        return;
      }
      const themePick = e.target.closest('[data-ui-theme]');
      if (themePick) {
        this.handlers.uiTheme?.(themePick.dataset.uiTheme);
        this.renderPanel();
        return;
      }
      const bodyPick = e.target.closest('[data-body-color]');
      if (bodyPick) {
        this.handlers.bodyColor?.(bodyPick.dataset.bodyColor);
        this.renderPanel();
        return;
      }
      const fontPick = e.target.closest('[data-ui-font]');
      if (fontPick) {
        this.handlers.uiFont?.(fontPick.dataset.uiFont);
        this.renderPanel();
        return;
      }
      const memoryStart = e.target.closest('[data-memory-start]');
      if (memoryStart) {
        this.beginMemory();
        this.renderPanel();
        return;
      }
      const memoryPick = e.target.closest('[data-memory]');
      if (memoryPick) {
        const result = this.answerMemory(memoryPick.dataset.memory);
        if (result) this.handlers.memoryAnswer?.(result);
        this.renderPanel();
        return;
      }
      const pastel = e.target.closest('[data-pastel-look]');
      if (pastel) {
        this.handlers.pastelLook?.(pastel.dataset.pastelLook);
        return;
      }
      const rushMode = e.target.closest('[data-rush-mode]');
      if (rushMode) {
        this.handlers.rushMode?.();
        this.renderPanel();
        return;
      }
      const courseMode = e.target.closest('[data-course-mode]');
      if (courseMode) {
        this.handlers.courseMode?.(courseMode.dataset.courseMode);
        this.renderPanel();
      }
    });
    this.el.panelBody.addEventListener('change', (e) => {
      if (e.target.matches('[data-custom-image]')) this.handlers.customPuffleImage?.(e.target.files?.[0], this.el.panelBody.querySelector('[data-custom-name]')?.value || '');
      if (e.target.matches('[data-body-picker]')) {
        this.handlers.bodyColor?.(e.target.value, { keep: true, name: 'My colour' });
        this.renderPanel();
      }
      if (e.target.matches('[data-look-picker]')) {
        this.handlers.customize?.(this.detail, { color: e.target.value });
        this.renderPanel();
      }
      if (e.target.matches('[data-color-image]')) this.handlers.colorFromImage?.(e.target.files?.[0]);
    });
    this.el.panelBody.addEventListener('input', (e) => {
      const audioSlider = e.target.closest('[data-audio-volume]');
      if (audioSlider) {
        const value = Number(audioSlider.value) / 100;
        this.handlers.audioVolume?.(audioSlider.dataset.audioVolume, value);
        const readout = this.el.panelBody.querySelector(`[data-audio-volume-value="${audioSlider.dataset.audioVolume}"]`);
        if (readout) readout.textContent = `${audioSlider.value}%`;
        return;
      }
      const slider = e.target.closest('[data-follow-speed]');
      if (!slider) return;
      const value = Number(slider.value);
      this.handlers.followSpeed?.(value);
      const readout = this.el.panelBody.querySelector('[data-follow-speed-value]');
      if (readout) readout.textContent = String(value);
    });

    // Pointer capture keeps held controls active when a finger drifts beyond
    // the button, and guarantees release on cancel or when the app loses focus.
    const bindHold = (el, onPress, onRelease) => {
      let pointerId = null;
      const release = (event) => {
        if (pointerId === null) return;
        if (event?.pointerId !== undefined && event.pointerId !== pointerId) return;
        pointerId = null;
        el.classList.remove('on');
        onRelease?.();
      };
      el.addEventListener('pointerdown', (e) => {
        if (pointerId !== null) return;
        e.preventDefault();
        pointerId = e.pointerId;
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          // Pointer capture is optional; pointerup/cancel still release the hold.
        }
        el.classList.add('on');
        onPress?.(e);
      });
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
      window.addEventListener('blur', release);
    };

    bindHold(this.el.btnJump, () => {
      this.handlers.jump?.();
      this.handlers.jumpHold?.(true);
    }, () => this.handlers.jumpHold?.(false));

    this.el.btnSlide.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.slide?.();
    });
    this.el.btnAbility?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.ability?.();
    });
    this.el.btnBoard.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.board?.();
    });

    const hold = (el, dir) => bindHold(
      el,
      () => this.handlers[dir]?.(true),
      () => this.handlers[dir]?.(false)
    );
    hold(this.el.btnLeft, 'left');
    hold(this.el.btnRight, 'right');

    this.flash = document.createElement('div');
    this.flash.style.cssText =
      'position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .2s ease;z-index:4;' +
      'background:radial-gradient(circle at 50% 55%, rgba(255,80,140,0) 36%, rgba(255,40,110,.6) 100%)';
    document.getElementById('app').appendChild(this.flash);
  }

  setSave(save) {
    this.save = save;
    this.refreshWallet(save.d);
  }

  /* ── layers ───────────────────────────────────────────────── */

  showLayer(el) {
    el.classList.remove('hidden');
  }

  hideLayer(el) {
    el.classList.add('hidden');
  }

  openPlinko() {
    this.plinkoBusy = false;
    // One free drop every other day: the button says when the next one lands.
    const ready = this.save ? this.save.plinkoReady() : true;
    const left = this.save ? this.save.plinkoDaysLeft() : 0;
    this.el.plinkoStatus.textContent = ready
      ? 'Your free drop is ready. One prize, every other day.'
      : `The board rests. Next free drop in ${left} day${left === 1 ? '' : 's'}.`;
    this.el.plinkoResult.replaceChildren();
    this.el.plinkoDrop.disabled = !ready;
    this.el.plinkoDrop.textContent = ready ? 'FREE DROP' : `NEXT DROP IN ${left}D`;
    this.el.plinkoClose.disabled = false;
    this.el.plinkoBall.style.left = '50%';
    this.el.plinkoBall.style.top = '5%';
    for (const slot of this.el.plinkoSlots.children) slot.classList.remove('winner');
    // The daily Lucky Drop lives with the Plinko board: one free prize a
    // day, with rare Rush variants and fire/lightning trails in the pool.
    let lucky = this.el.plinko.querySelector('[data-lucky-drop]');
    if (!lucky) {
      lucky = document.createElement('button');
      lucky.className = 'cta';
      lucky.dataset.luckyDrop = '1';
      lucky.style.marginTop = '10px';
      lucky.onclick = () => this.handlers.luckyDrop?.();
      this.el.plinkoDrop.after(lucky);
    }
    const luckyReady = this.save ? this.save.luckyDropReady() : false;
    const streak = this.save?.d?.luckyStreak || 0;
    lucky.disabled = !luckyReady;
    lucky.textContent = luckyReady
      ? `🛗🍀 LUCKY DROP ELEVATOR${streak ? ` · ${streak}-DAY STREAK` : ''}`
      : '🍀 LUCKY DROP DONE · BACK TOMORROW';
    this.showLayer(this.el.plinko);
  }

  /**
   * The Lucky Drop elevator: doors close, the cabin rides down past
   * glowing floors with a Puffle inside, then the doors open on the
   * prize. `prizeText` is revealed at the bottom; tapping COLLECT
   * closes the ride. Returns a promise that resolves when closed.
   */
  rideLuckyElevator(prizeText) {
    let overlay = document.querySelector('.lucky-elevator');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'lucky-elevator hidden';
      overlay.innerHTML = `<div class="lucky-shaft">
        <div class="lucky-floors"></div>
        <div class="lucky-cabin">
          <div class="lucky-puffle">🐾</div>
          <div class="lucky-title">LUCKY DROP</div>
          <div class="lucky-prize">Going down…</div>
          <button class="cta lucky-close" disabled>COLLECT</button>
        </div>
        <div class="lucky-door left"></div>
        <div class="lucky-door right"></div>
      </div>`;
      document.body.appendChild(overlay);
    }
    const shaft = overlay.querySelector('.lucky-shaft');
    const prize = overlay.querySelector('.lucky-prize');
    const close = overlay.querySelector('.lucky-close');
    const puffle = overlay.querySelector('.lucky-puffle');
    const species = this.save ? getSpecies(this.save.d.selectedSpecies) : null;
    puffle.textContent = '🛸';
    puffle.title = species ? species.name : 'Puffle';
    prize.textContent = 'Going down…';
    close.disabled = true;
    overlay.classList.remove('hidden');
    shaft.classList.remove('open', 'riding');
    // Doors close, ride down, doors open on the prize.
    requestAnimationFrame(() => {
      shaft.classList.add('riding');
      setTimeout(() => {
        shaft.classList.add('open');
        prize.textContent = prizeText;
        close.disabled = false;
      }, 2700);
    });
    return new Promise((resolve) => {
      close.onclick = () => {
        overlay.classList.add('hidden');
        shaft.classList.remove('open', 'riding');
        resolve();
      };
    });
  }

  closePlinko() {
    if (this.plinkoBusy) return;
    this.hideLayer(this.el.plinko);
  }

  async animatePlinko(result) {
    if (this.plinkoBusy) return false;
    this.plinkoBusy = true;
    this.el.plinkoDrop.disabled = true;
    this.el.plinkoClose.disabled = true;
    this.el.plinkoResult.replaceChildren();
    this.el.plinkoStatus.textContent = 'Bouncing through the board…';
    for (const slot of this.el.plinkoSlots.children) slot.classList.remove('winner');

    let x = 50;
    for (let row = 0; row < 7; row++) {
      x = Math.max(10, Math.min(90, x + (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 5)));
      this.el.plinkoBall.style.left = `${x}%`;
      this.el.plinkoBall.style.top = `${13 + row * 10}%`;
      await new Promise((resolve) => setTimeout(resolve, 190));
    }

    // Seven prizes share the bottom of the board.
    const winner = { coins: 0, blossoms: 1, crystals: 2, keys: 3, egg: 4, puffle: 5, realm: 6 }[result.kind] ?? 0;
    const slot = this.el.plinkoSlots.children[winner];
    if (slot) slot.classList.add('winner');
    this.el.plinkoBall.style.left = `${7.14 + winner * 14.28}%`;
    this.el.plinkoBall.style.top = '82%';
    await new Promise((resolve) => setTimeout(resolve, 260));

    if (result.kind === 'puffle') {
      const species = getSpecies(result.id);
      this.el.plinkoResult.innerHTML = `<div class="plinko-won">
        <div class="pf-slot">${avatarMarkup(species)}</div>
        <div><b>${species.name}</b><span>${result.isNew ? 'NEW SPECIAL PUFFLE UNLOCKED' : `DUPLICATE · +${result.duplicateCoins} STARS`}</span></div>
      </div>`;
      this.el.plinkoStatus.textContent = result.isNew ? 'A new Puffle joins your collection!' : 'Your special collection is complete!';
    } else if (result.kind === 'realm') {
      this.el.plinkoResult.innerHTML = `<div class="plinko-won">
        <div class="plinko-prize">🗺️</div>
        <div><b>${result.name}</b><span>NEW LEVEL UNLOCKED · PICK IT IN LEVELS</span></div>
      </div>`;
      this.el.plinkoStatus.textContent = 'A new level joins your map!';
    } else {
      if (result.kind === 'cooldown') {
        this.plinkoStatus.textContent = `The board rests. Next free drop in ${result.days} day${result.days === 1 ? '' : 's'}.`;
      }
      const prizes = {
        coins: ['★', `${result.amount} Candy Stars`, 'ADDED TO YOUR WALLET'],
        blossoms: ['◈', `${result.amount} Gems`, 'ADDED TO YOUR WALLET'],
        crystals: ['❖', `${result.amount} Cosmic Crystals`, 'ADDED TO YOUR WALLET'],
        keys: ['🔑', '1 Revive Key', 'SPEND IT TO REVIVE AFTER A CRASH'],
        egg: ['🥚', `${result.tier} Egg`, 'TAKE IT TO THE HATCHERY'],
      };
      const [icon, title, note] = prizes[result.kind] || prizes.coins;
      this.el.plinkoResult.innerHTML = `<div class="plinko-won">
        <div class="plinko-prize">${icon}</div>
        <div><b>${title}</b><span>${note}</span></div>
      </div>`;
      this.el.plinkoStatus.textContent = 'A prize from the hollow!';
    }
    // The board rests until the next free drop: the button reports the wait.
    const ready = this.save ? this.save.plinkoReady() : false;
    const left = this.save ? this.save.plinkoDaysLeft() : 0;
    this.el.plinkoDrop.disabled = !ready;
    this.el.plinkoDrop.textContent = ready ? 'FREE DROP' : `NEXT DROP IN ${left}D`;
    this.el.plinkoClose.disabled = false;
    this.plinkoBusy = false;
    return true;
  }

  failPlinko() {
    this.plinkoBusy = false;
    const ready = this.save ? this.save.plinkoReady() : false;
    const left = this.save ? this.save.plinkoDaysLeft() : 0;
    this.el.plinkoDrop.disabled = !ready;
    this.el.plinkoDrop.textContent = ready ? 'FREE DROP' : `NEXT DROP IN ${left}D`;
    this.el.plinkoClose.disabled = false;
    this.el.plinkoStatus.textContent = 'That drop could not be completed. Please try again.';
  }

  /** A quick splash of liquid across the screen while riding a water slide. */
  splash(color = '#8fe8ff') {
    const el = document.getElementById('splashVeil');
    if (!el) return;
    el.style.setProperty('--splash', color);
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(this.splashT);
    this.splashT = setTimeout(() => el.classList.remove('on'), 600);
  }

  hideTitle() {
    this.hideLayer(this.el.title);
  }

  showHud() {
    this.showLayer(this.el.hud);
  }

  hideHud() {
    this.hideLayer(this.el.hud);
  }

  hideOver() {
    this.hideLayer(this.el.over);
  }

  hidePause() {
    this.hideLayer(this.el.pause);
    this.hideQuitConfirm();
  }

  showPause() {
    this.clearRealmShift();
    const lang = normalizeLanguage(this.save?.d?.language);
    const pauseTitle = this.el.pause.querySelector('.pause-ribbon h2');
    if (pauseTitle) pauseTitle.textContent = tr(lang, 'hudPaused');
    this.el.btnResume.textContent = tr(lang, 'hudResume');
    this.el.btnRestart.textContent = tr(lang, 'hudRestart');
    this.el.btnQuit.textContent = tr(lang, 'hudQuitRun');
    this.el.btnPausePlinko.textContent = tr(lang, 'hudPlinko');
    const title = this.el.quitConfirm?.querySelector('h2');
    const copy = this.el.quitConfirm?.querySelector('.quit-copy');
    if (title) title.textContent = tr(lang, 'hudQuitTitle');
    if (copy) copy.textContent = tr(lang, 'hudQuitCopy');
    if (this.el.btnQuitYes) this.el.btnQuitYes.textContent = tr(lang, 'hudQuitConfirm');
    this.renderPauseMissions();
    this.showLayer(this.el.pause);
  }

  /** Second look before a run is thrown away. */
  showQuitConfirm() {
    this.hideLayer(this.el.pause);
    this.showLayer(this.el.quitConfirm);
  }

  hideQuitConfirm() {
    this.hideLayer(this.el.quitConfirm);
  }

  /* ── wallet / title ───────────────────────────────────────── */

  /** Full-screen banner when a portal is cleared, or carried into a new level. */
  realmShift(index, biome, mode = 'clear') {
    const el = document.getElementById('realmShift');
    if (!el || !biome) return;
    el.style.setProperty('--a', biome.grass);
    el.style.setProperty('--b', biome.crystal);
    el.querySelector('#realmShiftNum').textContent =
      mode === 'enter' ? `LEVEL ${index}` : `LEVEL ${index} CLEARED`;
    el.querySelector('#realmShiftName').textContent =
      mode === 'enter' ? `NOW RUNNING · ${biome.name}` : `KEEP ROLLING · ${biome.name}`;
    el.classList.remove('hidden');
    el.classList.remove('in');
    void el.offsetWidth;
    el.classList.add('in');
    clearTimeout(this.realmT);
    this.realmT = setTimeout(() => {
      el.classList.remove('in');
      el.classList.add('hidden');
    }, 2200);
  }

  /** A cosmetic splat of whatever the Puffle just bumped into. */
  splat(colors = [0xffffff]) {
    const el = document.getElementById('faceSplat');
    if (!el) return;
    const hex = colors.map((c) => `#${Number(c).toString(16).padStart(6, '0')}`);
    el.replaceChildren();
    el.style.setProperty('--splat-a', hex[0] || '#ffffff');
    el.style.setProperty('--splat-b', hex[1] || hex[0] || '#ffffff');
    el.style.setProperty('--splat-c', hex[2] || hex[0] || '#ffffff');
    for (let i = 0; i < 7; i++) {
      const dot = document.createElement('span');
      const size = 9 + Math.random() * 22;
      dot.style.left = `${6 + Math.random() * 78}%`;
      dot.style.top = `${8 + Math.random() * 66}%`;
      dot.style.width = `${size}vmin`;
      dot.style.height = `${size * (0.6 + Math.random() * 0.6)}vmin`;
      dot.style.setProperty('--rot', `${-40 + Math.random() * 80}deg`);
      dot.style.background = `var(--splat-${['a', 'b', 'c'][i % 3]})`;
      el.appendChild(dot);
    }
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(this.splatT);
    this.splatT = setTimeout(() => el.classList.remove('on'), 780);
  }

  /** The level's cap, shown as a chip under the HUD. */
  setCap(def, announce = false) {
    const el = document.getElementById('capChip');
    if (!el) return;
    if (!def) {
      el.classList.add('hidden');
      this.last.cap = null;
      return;
    }
    if (this.last.cap === def.id && !announce) return;
    this.last.cap = def.id;
    el.classList.remove('hidden');
    el.style.setProperty('--cap', def.color);
    el.style.setProperty('--cap-glow', def.glow);
    el.innerHTML = `<span class="cap-icon">${def.icon}</span><b>${def.name}</b><i>${def.tag}</i>`;
    if (announce) {
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
  }

  /** Race your own best pace: metres ahead (+) or behind (-) the ghost. */
  setGhost(gap) {
    const el = document.getElementById('ghostGap');
    if (!el) return;
    if (gap === null || gap === undefined) {
      el.classList.add('hidden');
      this.last.ghost = null;
      return;
    }
    const metres = Math.round(gap);
    if (this.last.ghost === metres) return;
    this.last.ghost = metres;
    el.classList.remove('hidden');
    el.classList.toggle('ahead', metres > 0);
    el.classList.toggle('behind', metres < 0);
    el.classList.toggle('danger', metres < -10);
    const value = el.querySelector('b');
    if (value) value.textContent = `${metres > 0 ? '+' : ''}${metres} m`;
  }

  refreshWallet(d) {
    if (!d) return;
    if (this.last.wallet) {
      const same =
        this.last.wallet.coins === d.coins &&
        this.last.wallet.blossoms === d.blossoms &&
        this.last.wallet.keys === d.keys;
      if (
        same &&
        this.last.wallet.shards === (d.shards || 0) &&
        this.last.wallet.crystals === (d.crystals || 0) &&
        this.last.wallet.boosters === (d.boosters || 0)
      )
        return;
    }
    this.last.wallet = {
      coins: d.coins,
      blossoms: d.blossoms,
      keys: d.keys,
      shards: d.shards || 0,
      crystals: d.crystals || 0,
      boosters: d.boosters || 0,
    };
    const chips = `<div class="chip">${coinIcon}<span>${d.coins}</span></div>
      <div class="chip">${blossomIcon}<span>${d.blossoms}</span></div>
      <div class="chip"><span class="ico shard">⟁</span><span>${d.shards || 0}</span></div>
      <div class="chip"><span class="ico shard">❖</span><span>${d.crystals || 0}</span></div>
      <div class="chip"><span class="ico shard">★</span><span>${d.boosters || 0}</span></div>
      <div class="chip">${keyIcon}<span>${d.keys}</span></div>`;
    this.el.titleWallet.innerHTML = chips;
    this.el.sheetWallet.innerHTML = chips;
    this.el.hudCoins.textContent = String(d.coins);
    this.el.hudBlossoms.textContent = String(d.blossoms);
  }

  setWallet(d) {
    this.last.wallet = null;
    this.refreshWallet(d);
  }

  setTitleBackground(art) {
    if (!art || !this.el.title) return;
    const index = TITLE_LEVEL_BACKGROUNDS.indexOf(art);
    if (index >= 0) this.titleBgIndex = index;
    this.el.title.style.setProperty('--title-bg', `url("${art}")`);
    this.el.title.dataset.titleBg = art;
  }

  cycleTitleBackground() {
    const next = ((this.titleBgIndex ?? -1) + 1) % TITLE_LEVEL_BACKGROUNDS.length;
    this.titleBgIndex = next;
    this.setTitleBackground(TITLE_LEVEL_BACKGROUNDS[next]);
    return TITLE_LEVEL_BACKGROUNDS[next];
  }

  /**
   * The four plan stages, as swatch cards under the title. A tap picks the
   * stage number the next run starts at. `onPick(n)` gets 1..4.
   */
  renderStageStrip(current, onPick, showPage = null) {
    const strip = this.el.stageStrip;
    if (!strip) return;
    this.stagePick = onPick || this.stagePick;
    const pageCount = Math.max(1, Math.ceil(PLAN_STAGES.length / 6));
    // Keep the existing Finishing Touches landing page, but allow every
    // additional authored stage family to have its own six-card page.
    if (!Number.isInteger(this.stagePage) || this.stagePage < 1 || this.stagePage > pageCount) {
      this.stagePage = Math.min(2, pageCount);
    }
    if (Number.isInteger(showPage) && showPage >= 1 && showPage <= pageCount) this.stagePage = showPage;
    const page = this.stagePage;
    const firstStage = (page - 1) * 6;
    const stages = PLAN_STAGES.filter((s) => s.n > firstStage && s.n <= firstStage + 6);
    const stageArt = (stage) => stage.artImage || (stage.n === 5
      ? '/assets/levels/candy-rainbow-road.png'
      : stage.n <= 12
        ? `/assets/ui/stage-${stage.n}.${stage.n >= 11 ? 'jpg' : 'png'}`
        : '/assets/levels/lava-volcano.png');
    strip.innerHTML = stages.map(
        (s) => `<button class="stage-card ${s.n === current ? 'active' : ''}" data-stage="${s.n}" aria-label="Start at stage ${s.n}: ${s.name}">
          <img class="stage-art" src="${stageArt(s)}" alt="${s.name} level artwork" loading="lazy" decoding="async">
          <b>STAGE ${s.n}</b><span>${s.name}</span><em>${s.length} m · SPEED ${s.speed}</em>
        </button>`
      )
      .join('');
    const ribbon = document.getElementById('stageRibbon');
    if (ribbon) ribbon.textContent = `STAGES · PAGE ${page}`;
    const title = document.getElementById('stagePageTitle');
    if (title) {
      title.textContent = page === 2 ? 'The Finishing Touches' : page >= 3 ? 'Volcano Worlds' : 'Pick Your Stage';
      title.classList.toggle('is-finish', page === 2);
    }
    const pager = document.getElementById('stagePager');
    if (pager) {
      pager.querySelectorAll('[data-page-jump]').forEach((b) => {
        const jump = Number(b.dataset.pageJump);
        b.hidden = jump > pageCount;
        b.textContent = `PAGE ${jump}`;
        b.classList.toggle('active', page === jump);
      });
      const prev = pager.querySelector('[data-page-step="-1"]');
      const next = pager.querySelector('[data-page-step="1"]');
      if (prev) prev.disabled = page === 1;
      if (next) next.disabled = page === pageCount;
      pager.onclick = (e) => {
        const jump = e.target.closest('[data-page-jump]');
        const step = e.target.closest('[data-page-step]');
        if (jump) this.renderStageStrip(current, this.stagePick, Number(jump.dataset.pageJump));
        else if (step) this.renderStageStrip(current, this.stagePick, Math.min(pageCount, Math.max(1, page + Number(step.dataset.pageStep))));
      };
    }
    strip.onclick = (e) => {
      const card = e.target.closest('[data-stage]');
      const pick = this.stagePick || this.handlers?.pickPlanStage;
      if (card) this.setTitleBackground(card.querySelector('.stage-art')?.getAttribute('src'));
      if (card && pick) pick(Number(card.dataset.stage));
    };
  }

  setBest(dist, score) {
    this.el.bestDist.textContent = `${dist} m`;
    this.el.bestScore.textContent = String(score);
  }

  showTitle(state) {
    const s = state.species;
    // The plate mirrors the equipped Puffle so the label and the 3D preview always agree.
    const featured = s;
    this.featuredSpecies = featured;
    this.el.charPlate.dataset.skin = featured.id;
    this.el.charPlate.setAttribute('aria-label', `${featured.name}, ${this.save.owns('species', featured.id) ? 'owned, tap to equip' : PRICE_LABEL(featured)}`);
    // A Puffle wearing a selected model skin shows the skin's coat, and the
    // 3D character when the skin brings one. Only an older fur skin (no file)
    // shows the flat picture.
    const wearsSkin = !!featured.modelSkin && featured.id !== s.id;
    const model = this.handlers.modelFor?.(featured) || null;
    // The plate shows the skin on the model; the game redraws it after boot.
    this.el.titleAvatar.innerHTML = model
      ? `<div class="pf-slot model-slot"><canvas class="model-preview" data-model-key="${featured.puffleModel || 'own'}" data-model-species="${featured.id}" data-model-skin="${featured.modelSkin || ''}"></canvas></div>`
      : avatarMarkup(featured);
    this.el.charName.textContent = wearsSkin ? `${featured.name} · ${s.name}` : featured.name;
    this.el.charRarity.textContent = this.save.owns('species', featured.id)
      ? (featured.id === s.id ? 'EQUIPPED · TAP TO EQUIP' : wearsSkin ? 'WEARING THE SKIN' : 'OWNED · TAP TO EQUIP')
      : `FEATURED PUFFLE · ${PRICE_LABEL(featured)}`;
    if (this.el.btnGift) this.el.btnGift.classList.toggle('gone', !state.gift);
    if (this.el.btnTod) {
      const tod = this.save ? (this.save.d.timeOfDay || 'day') : 'day';
      this.el.btnTod.textContent = tod.toUpperCase();
    }
    if (this.el.btnSeason) this.el.btnSeason.classList.toggle('hidden', !state.season);
    if (state.season && this.el.btnSeason) {
      const season = this.save ? currentSeason() : null;
      if (season) this.el.btnSeason.textContent = `${season.emoji} ${season.name.toUpperCase()}`;
    }
    this.setBest(state.best, state.bestScore);
    // The swatch cards follow the realm the next run starts at.
    const startRealm = this.save ? (this.save.d.startRealm || 0) : 0;
    const stageNow = PLAN_STAGES.find((s) => s.realm === startRealm);
    this.renderStageStrip(stageNow ? stageNow.n : 1, this.handlers.pickPlanStage);
    if (this.el.collectLine) {
      const c = this.save.completion();
      this.el.collectLine.textContent = `COLLECTION ${c.pct}% · ${c.counts.puffles}/${c.counts.pufflesTotal} PUFFLES · ${c.counts.specials} SPECIALS`;
    }
    this.refreshWallet(this.save.d);
    if (!this.el.title.dataset.titleBg) this.setTitleBackground(TITLE_LEVEL_BACKGROUNDS[0]);
    this.showLayer(this.el.title);
    this.el.title.querySelectorAll('.title-creatures .tc').forEach((tc) => {
      tc.style.animation = 'none';
      void tc.offsetWidth;
      tc.style.animation = '';
    });
  }

  /* ── panel ────────────────────────────────────────────────── */

  openPanel(tab = 'characters') {
    this.showTab(tab);
    this.showLayer(this.el.panel);
    this.drawModelPreviews();
    this.handlers.panelOpened?.();
  }

  /** Draw the title card's 3D model again whenever the featured Puffle changes. */
  drawModelPreviewsOnce(scope) {
    requestAnimationFrame(() => requestAnimationFrame(() => this.drawModelPreviews(scope)));
  }

  /**
   * Draw each 3D model card. The main renderer does the drawing once the panel
   * is on screen, so the cards are ready before the player sees them.
   */
  drawModelPreviews(scope = this.el.panelBody, one = null) {
    const draw = () => {
      try {
        const makeView = this.handlers.modelView;
        if (!makeView) return;
        if (one && !this.handlers.modelFor?.(one.wearer || (one.species ? getSpecies(one.species) : one.key))) {
          // The model file is still loading: try again on a later frame.
          requestAnimationFrame(draw);
          return;
        }
        if (one) {
          const canvas = document.createElement('canvas');
          canvas.width = 440;
          canvas.height = 440;
          canvas.className = 'model-preview';
          canvas.dataset.modelKey = one.key;
          if (one.species) canvas.dataset.modelSpecies = one.species;
          canvas.dataset.modelSkin = one.skin;
          const oneModel = this.handlers.modelFor?.(one.wearer || (one.species ? getSpecies(one.species) : one.key));
          const view = oneModel ? makeView(oneModel) : null;
          if (view) {
            view.show(one.skin, canvas);
            canvas.getContext('2d').drawImage(view.canvas, 0, 0, canvas.width, canvas.height);
            canvas.dataset.drawn = '1';
          }
          scope.replaceChildren(canvas);
          return;
        }
        for (const canvas of scope.querySelectorAll('canvas.model-preview')) {
          // The new files only. An older fur skin with no file shows its picture.
          const cardSpecies = canvas.dataset.modelSpecies ? getSpecies(canvas.dataset.modelSpecies) : null;
          // Every card shows its saved skin and body colour.
          const shownSpecies = cardSpecies && this.handlers.wearer
            ? this.handlers.wearer(cardSpecies.id)
            : cardSpecies;
          const model = shownSpecies
            ? this.handlers.modelFor?.(shownSpecies)
            : this.handlers.modelFor?.(canvas.dataset.modelKey || 'confetti');
          const view = model ? makeView(model) : null;
          if (!view) continue;
          const skin = canvas.dataset.modelSkin || '';
          // Every skin draws at once: a skin with no fur picture keeps the
          // Confetti look and wears its own eyes, so no card has to wait.
          const wait = false;
          if (wait) continue;
          view.show(skin, canvas);
          // The view draws into its own canvas, so the card gets a copy.
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(view.canvas, 0, 0, canvas.width, canvas.height);
          canvas.dataset.drawn = '1';
        }
      } catch (error) {
        console.error('[model] Could not draw a model card.', error);
      }
    };
    // Two frames: the panel needs one frame on screen before it is measured.
    requestAnimationFrame(() => requestAnimationFrame(draw));
  }

  closePanel() {
    this.hideLayer(this.el.panel);
    // The home screen behind the panel must take presses again.
    this.handlers.panelClosed?.();
  }

  showTab(tab) {
    this.activeTab = tab;
    // New cards arrive with every tab; draw their models once they are in place.
    this.drawModelPreviewsOnce(this.el.panelBody);
    for (const btn of this.el.panelTabs.querySelectorAll('[data-tab]')) {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    }
    const lang = normalizeLanguage(this.save?.d?.language);
    const titles = {
      characters: tr(lang, 'tabCharacters'), hatchery: tr(lang, 'tabHatchery'), habitats: tr(lang, 'tabHabitats'),
      variants: tr(lang, 'tabVariants'), realms: tr(lang, 'tabRealms'), memory: tr(lang, 'tabMemory'),
      style: tr(lang, 'tabStyle'), skies: tr(lang, 'tabSkies'), codex: tr(lang, 'tabCodex'),
      pets: tr(lang, 'tabPets'), trails: tr(lang, 'tabTrails'), boards: tr(lang, 'tabBoards'),
      floors: tr(lang, 'tabFloors'), shop: tr(lang, 'tabShop'),
      missions: tr(lang, 'dailyMissions'), weekly: tr(lang, 'weeklyChallenges'),
      leaderboard: tr(lang, 'tabLeaderboard'), achievements: tr(lang, 'tabAchievements'), profile: tr(lang, 'tabProfile'),
    };
    this.el.sheetTitle.textContent = titles[tab] || tr(lang, 'tabFallback');
    // Show how many new Puffles are in the collection, until the tab is opened.
    const seen = this.save?.d?.seen || {};
    // Every owned Puffle not opened yet counts as new (capped for the badge).
    const seenCards = Array.isArray(seen.cards) ? seen.cards : [];
    const newCount = Math.min(99, (this.save?.d?.species || []).filter((id) => !seenCards.includes(id)).length);
    for (const btn of this.el.panelTabs.querySelectorAll('[data-tab="characters"]')) {
      btn.dataset.new = newCount > 0 ? String(newCount) : '';
    }
    // Opening the collection does not clear the tags: each card keeps its NEW
    // tag until you open it.

    this.renderPanel();
    this.el.panelBody.scrollTop = 0;
  }

  /** Hollow Shop: keys for reviving, plus gems and crystals for coins. */
  renderShop(d) {
    const customPuffles = (d.customPuffles || []).map((p) => {
      const selected = d.selectedSpecies === p.id;
      return `<div class="card ${selected ? 'selected' : ''}" style="--edge:#a98aff;--tint:#f0eaff">
        <span class="rarity" style="color:#7251bd">YOUR CHARACTER · 3D</span>
        <div class="pf-slot model-slot"><canvas class="model-preview" data-model-species="${p.id}" data-model-skin="${p.id}"></canvas></div>
        <div class="name">${p.name.replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c])}</div>
        <div class="blurb">Your picture wrapped around a playable 3D Puffle.</div>
        <button class="cta${selected ? ' owned' : ''}" data-custom-equip="${p.id}" ${selected ? 'disabled' : ''}>${selected ? 'EQUIPPED' : 'PLAY AS THIS'}</button>
      </div>`;
    }).join('');
    const creator = `<div class="card custom-puffle-maker" style="--edge:#a98aff;--tint:#f0eaff">
      <span class="rarity" style="color:#7251bd">MAKE A CHARACTER</span>
      <div class="shop-icon">🎨</div>
      <div class="name">Your 3D Puffle</div>
      <div class="blurb">Choose any picture. We wrap it around a 3D Puffle that you can use in a run.</div>
      <label class="blurb" for="custom-puffle-name">Character name</label>
      <input data-custom-name id="custom-puffle-name" maxlength="24" placeholder="My Puffle" aria-label="Character name">
      <label class="cta" for="custom-puffle-image">CHOOSE A PICTURE</label>
      <input data-custom-image id="custom-puffle-image" type="file" accept="image/*" aria-label="Choose a picture for your custom Puffle">
      <div class="blurb" data-custom-status>Saved on this device, as many as it has room for.</div>
    </div>`;
    const items = [
      { id: 'key', icon: '🔑', name: 'Revive Key', blurb: 'One extra revive when a run ends badly.', price: 450, currency: 'coins', have: d.keys, haveLabel: 'KEYS' },
      { id: 'key5', icon: '🗝️', name: '5 Revive Keys', blurb: 'A stock of keys for a long session.', price: 1900, currency: 'coins', have: d.keys, haveLabel: 'KEYS' },
      { id: 'keygems', icon: '🔑', name: 'Revive Key', blurb: 'The same key, paid with pink gems.', price: 20, currency: 'blossoms', have: d.keys, haveLabel: 'KEYS' },
      { id: 'gems', icon: '🌸', name: '10 Spirit Gems', blurb: 'Pink gems for puffles, trails and boards.', price: 2500, currency: 'coins', have: d.blossoms, haveLabel: 'GEMS' },
      { id: 'crystals', icon: '❖', name: '3 Cosmic Crystals', blurb: 'Blue crystals, also minted by long runs.', price: 1800, currency: 'coins', have: d.crystals || 0, haveLabel: 'CRYSTALS' },
      { id: 'shards', icon: '⟁', name: '5 Hollow Shards', blurb: 'Shards for the rarest upgrades.', price: 1200, currency: 'coins', have: d.shards || 0, haveLabel: 'SHARDS' },
    ];
    const boosters = d.boosters || 0;
    const boosterCard = `<div class="card" style="--edge:var(--pink);--tint:var(--paper-2)">
      <span class="rarity" style="color:var(--pink-lo)">STAR BOOSTERS · ${boosters}</span>
      <div class="shop-icon">★</div>
      <div class="name">Star Booster Crate</div>
      <div class="blurb">Opens a random puffle colourway you have never seen.</div>
      <button class="cta${boosters ? '' : ' locked-btn'}" data-shop="booster" ${boosters ? '' : 'disabled'}>OPEN · 1 BOOSTER</button>
    </div>`;
    // Fur skins: the long-coat Puffles, sold for gems. Every fur skin is on
    // sale again, each with its own 3D card on the Confetti model.
    const furSkins = SPECIES.filter((s) => s.furSkin);
    const furCards = furSkins.map((s) => {
      const owned = this.save.owns('species', s.id);
      // Every fur skin is given back to every player, so all of them can be worn.
      const free = !!s.furSkin;
      const canBuy = free || this.save.canAfford(s.price, s.currency);
      // A skin that dresses a 3D model shows the real model in its skin.
      const model = this.handlers.modelFor?.(s);
      const art = model
        ? `<div class="pf-slot model-slot"><canvas class="model-preview" data-model-key="${s.puffleModel || 'own'}" data-model-species="${s.id}" data-model-skin="${s.modelSkin || ''}"></canvas></div>`
        : `<div class="pf-slot">${avatarMarkup(s)}</div>`;
      return `<div class="card ${owned ? '' : 'locked'}" style="--edge:#ff9ed8;--tint:#ffe6f6">
        <span class="rarity" style="color:#c04a8a">FUR SKIN${model ? ' · 3D' : ''}</span>
        ${art}
        <div class="name">${s.name}</div>
        <div class="blurb">${s.blurb}</div>
        ${owned || free
          ? '<button class="cta owned" disabled>OWNED</button>'
          : `<button class="cta${canBuy ? '' : ' locked-btn'}" data-buy="species:${s.id}">${PRICE_LABEL(s)}</button>`}
      </div>`;
    }).join('');
    // Door and building skins: four pastel looks, or one per level.
    const chosenSkin = d.doorSkin || 'auto';
    const autoOn = chosenSkin === 'auto';
    const autoSkinCard = `<div class="card" style="--edge:#ffd6ea;--tint:#fff3fb">
      <span class="rarity">AUTO</span>
      <div class="swatch" style="background:linear-gradient(135deg,#fff3fb,#ffd6ea 55%,#d9c0ff)"></div>
      <div class="name">One Per Level</div>
      <div class="blurb">Every level keeps its own skin.</div>
      <button class="cta${autoOn ? ' owned' : ''}" data-buy="doorSkin:auto">${autoOn ? 'ON' : 'USE'}</button>
    </div>`;
    const skinCards = (this.doorSkins || []).map((s) => {
      const on = chosenSkin === s.id;
      const owned = this.save.ownsDoorSkin(s.id);
      const canBuy = this.save.canAfford(s.price, s.currency);
      const label = `${s.price} ${s.currency === 'blossoms' ? 'GEMS' : 'STARS'}`;
      let cta = '';
      if (on) cta = '<button class="cta owned" disabled>ON</button>';
      else if (owned) cta = `<button class="cta" data-buy="doorSkin:${s.id}">USE</button>`;
      else cta = `<button class="cta locked-btn" data-buy="doorSkin:${s.id}" ${canBuy ? '' : 'disabled'}>${label}</button>`;
      const tag = on ? 'SKIN · ON' : owned ? 'SKIN · OWNED' : 'SKIN';
      return `<div class="card ${owned ? '' : 'locked'}" style="--edge:${s.door};--tint:${s.wall}">
        <span class="rarity" style="color:${s.band}">${tag}</span>
        <div class="swatch" style="background:linear-gradient(135deg,${s.wall},${s.door} 60%,${s.band})"></div>
        <div class="name">${s.name}</div>
        <div class="blurb">Door, tube, portal and town in this pastel look.</div>
        ${cta}
      </div>`;
    }).join('');
    this.el.panelBody.innerHTML = `<h4 class="codex-h">Door &amp; Building Skins</h4>
    <div class="grid">${autoSkinCard}${skinCards}</div>
    <h4 class="codex-h">Make Your Own Character</h4>
    <div class="grid">${creator}${customPuffles}</div>
    <h4 class="codex-h">Shop</h4>
    <div class="grid">${boosterCard}${items.map((item) => {
      const can = this.save.canAfford(item.price, item.currency);
      const label = `${item.price} ${item.currency === 'blossoms' ? 'gems' : 'stars'}`;
      return `<div class="card" style="--edge:var(--pink);--tint:var(--paper-2)">
        <span class="rarity" style="color:var(--pink-lo)">${item.haveLabel} · ${item.have ?? 0}</span>
        <div class="shop-icon">${item.icon}</div>
        <div class="name">${item.name}</div>
        <div class="blurb">${item.blurb}</div>
        <button class="cta${can ? '' : ' locked-btn'}" data-shop="${item.id}" ${can ? '' : 'disabled'}>${label}</button>
      </div>`;
    }).join('')}</div>
    <h4 class="codex-h">Fur Skins · ${furSkins.length}</h4>
    <div class="grid">${furCards}</div>
    <div class="sheet-note">Door and building skins are bought once with gems, then used on every level. Fur skins are long-coat Puffles sold for gems. Keys give one revive each. Gems and crystals also drop from the daily gift and from long runs (one crystal per 600 m).</div>`;
  }

  renderPanel() {
    if (!this.save) return;
    const d = this.save.d;
    const body = this.el.panelBody;

    if (this.activeTab === 'characters') {
      this.renderCollection(d);
      return;
    }

    if (this.activeTab === 'shop') {
      this.renderShop(d);
      // The fur-skin cards show the 3D model, so they are drawn after the shop.
      this.drawModelPreviews();
      return;
    }

    if (this.activeTab === 'hatchery') {
      this.renderHatchery(d);
      return;
    }

    if (this.activeTab === 'habitats') {
      this.renderHabitats(d);
      return;
    }

    if (this.activeTab === 'variants') {
      this.renderVariants(d);
      return;
    }

    if (this.activeTab === 'profile') {
      this.renderProfile(d);
      return;
    }

    if (this.activeTab === 'realms') {
      this.renderRealms(d);
      return;
    }

    if (this.activeTab === 'memory') {
      this.renderMemory(d);
      return;
    }

    if (this.activeTab === 'style') {
      this.renderStyle(d);
      return;
    }

    if (this.activeTab === 'skies') {
      this.renderSkies(d);
      return;
    }

    if (this.activeTab === 'codex') {
      this.renderCodex(d);
      return;
    }

    if (this.activeTab === 'pets') {
      this.renderPets(d);
      return;
    }

    if (this.activeTab === 'trails') {
      body.innerHTML = `<div class="sheet-note">Every trail paints a bright ribbon on the ground behind you, following your exact path. Fire trails flicker, lightning trails zig-zag. ${TRAILS.length} trails to unlock.</div><div class="grid">${TRAILS.map((t) => {
        const owned = d.trails.includes(t.id);
        const selected = d.selectedTrail === t.id;
        const canBuy = this.save.canAfford(t.price, t.currency);
        let cta = '';
        if (selected) cta = `<button class="cta select" disabled>SELECTED</button>`;
        else if (owned) cta = `<button class="cta owned" data-buy="trail:${t.id}">SELECT</button>`;
        else cta = `<button class="cta locked-btn" data-buy="trail:${t.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(t)}</button>`;
        const dots = t.colors
          .map((c) => `<span class="dot" style="background:#${c.toString(16).padStart(6, '0')};color:#${c.toString(16).padStart(6, '0')}"></span>`)
          .join('');
        return `<div class="card ${owned ? '' : 'locked'} ${selected ? 'selected' : ''}" style="--edge:#ffb3d9;--tint:#ffe6f3">
          <span class="rarity" style="color:#c2457e">${t.effect === 'fire' ? '🔥 Fire Trail' : t.effect === 'lightning' ? '⚡ Lightning Trail' : 'Trail'}</span>
          <div class="swatch trail-preview" style="--trail-a:#${t.colors[0].toString(16).padStart(6, '0')};--trail-b:#${(t.colors[1] ?? t.colors[0]).toString(16).padStart(6, '0')};--trail-c:#${(t.colors[2] ?? t.colors[0]).toString(16).padStart(6, '0')}"><span class="trail-preview-puffle">🐾</span>${dots}</div>
          <div class="name">${t.name}</div>
          <div class="blurb">Paints ${t.name.toLowerCase()} on the ground behind you.</div>
          ${cta}
        </div>`;
      }).join('')}</div>`;
      return;
    }

    if (this.activeTab === 'boards') {
      const boardCard = (b) => {
        const owned = this.save.owns('board', b.id);
        const selected = d.selectedBoard === b.id;
        const canBuy = this.save.canAfford(b.price, b.currency);
        let cta = '';
        if (selected) cta = `<button class="cta select" disabled>SELECTED</button>`;
        else if (owned) cta = `<button class="cta owned" data-buy="board:${b.id}">SELECT</button>`;
        else cta = `<button class="cta locked-btn" data-buy="board:${b.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(b)}</button>`;
        const art = b.floor && this.floorArt && this.floorArt[b.floor];
        const deck = art
          ? `background-image:url(${art});background-size:cover;background-position:center`
          : `background:linear-gradient(180deg,${b.deck},${b.rim})`;
        return `<div class="card ${owned ? '' : 'locked'} ${selected ? 'selected' : ''}" style="--edge:${b.rim};--tint:${b.glow}">
          <span class="rarity" style="color:${b.rim}">${b.skin ? 'Skin Board' : b.floor ? 'Floor Board' : 'Board'}</span>
          <div class="board-preview" style="${deck};box-shadow:0 0 12px ${b.glow}"></div>
          <div class="name">${b.name}</div>
          <div class="blurb">${b.skin ? 'Wears this Puffle skin\u2019s own colours.' : b.floor ? 'Wears this floor\u2019s own picture.' : 'Ride 12 s and shrug off one crash.'}</div>
          ${cta}
        </div>`;
      };
      const shop = BOARDS.filter((b) => !b.skin && !b.floor);
      const skinBoards = BOARDS.filter((b) => b.skin);
      const floorBoards = BOARDS.filter((b) => b.floor);
      body.innerHTML = `<div class="grid">${shop.map(boardCard).join('')}</div>
        <div class="sheet-title" style="margin:18px 0 8px">Puffle Skin Boards</div>
        <div class="sheet-note">One free board for every Puffle skin, in that skin\u2019s own colours.</div>
        <div class="grid">${skinBoards.map(boardCard).join('')}</div>
        <div class="sheet-title" style="margin:18px 0 8px">Floor Boards</div>
        <div class="sheet-note">One free board for every floor, wearing that floor\u2019s own picture.</div>
        <div class="grid">${floorBoards.map(boardCard).join('')}</div>`;
      return;
    }

    if (this.activeTab === 'floors') {
      body.innerHTML = `<div class="grid">${FLOOR_SHOP.map((f) => {
        const owned = this.save.owns('floor', f.id);
        const canBuy = this.save.canAfford(f.price, f.currency);
        const cta = owned
          ? `<button class="cta owned" disabled>UNLOCKED</button>`
          : `<button class="cta locked-btn" data-buy="floor:${f.id}" ${canBuy ? '' : 'disabled'}>${f.price} blossoms</button>`;
        const art = this.floorArt && this.floorArt[f.id];
        const swatch = art
          ? `background-image:url(${art});background-size:cover;background-position:center`
          : `background:linear-gradient(135deg,${f.colors[0]},${f.colors[1]},${f.colors[2]})`;
        return `<div class="card ${owned ? '' : 'locked'}" style="--edge:${f.colors[0]};--tint:${f.colors[2]}">
          <span class="rarity" style="color:${f.colors[1]}">${owned ? 'FLOOR · IN THE POOL' : 'LOCKED FLOOR'}</span>
          <div class="swatch" style="${swatch}"></div>
          <div class="name">${f.name}</div>
          <div class="blurb">${f.blurb}</div>
          ${cta}
        </div>`;
      }).join('')}</div>
      <div class="sheet-note">Buy a floor with cherry blossom coins. Then it can appear in any level, and it can change partway down the trail.</div>
      <div class="sheet-title" style="margin:18px 0 8px">Day &amp; Hour Floors</div>
      <div class="grid">${TIME_FLOORS.map((f) => {
        const tod = this.save.d.timeOfDay || 'day';
        const open = timeFloorOpen(f, tod, new Date());
        const art = this.floorArt && this.floorArt[f.id];
        const swatch = art
          ? `background-image:url(${art});background-size:cover;background-position:center`
          : `background:linear-gradient(135deg,${f.colors[0]},${f.colors[1]},${f.colors[2]})`;
        return `<div class="card ${open ? '' : 'locked'}" style="--edge:${f.colors[0]};--tint:${f.colors[2]}">
          <span class="rarity" style="color:${f.colors[1]}">${open ? 'CAN APPEAR NOW' : 'NOT NOW'}</span>
          <div class="swatch" style="${swatch}"></div>
          <div class="name">${f.name}</div>
          <div class="blurb">${f.blurb}</div>
          <button class="cta ${open ? 'owned' : 'locked-btn'}" disabled>${f.label}</button>
        </div>`;
      }).join('')}</div>
      <div class="sheet-note">These floors are free. Weekend floors follow the real calendar. Day, Sunset and Night floors follow the DAY button on the title screen.</div>`;
      const all = this.floorGallery || [];
      const tile = (f) => `<div class="floor-tile${f.locked ? ' locked' : ''}" style="background-image:url(${f.art})" title="${f.label}"><span>${f.label}</span></div>`;
      // The whole gallery comes first, so every floor is one scroll away.
      const gallery = `<div class="sheet-title" style="margin:4px 0 8px">Every Floor · ${all.length}</div>
        <div class="floor-gallery">${all.map(tile).join('')}</div>
        <div class="sheet-note">This is the whole floor pool, and every floor has a name under it. The Skies tab has ${(this.skyGallery || []).length} skies. A locked floor is greyed out until you buy it in the shop below.</div>`;
      body.innerHTML = gallery + body.innerHTML;
      return;
    }

    if (this.activeTab === 'missions' || this.activeTab === 'weekly') {
      const weekly = this.activeTab === 'weekly';
      const lang = normalizeLanguage(d.language);
      const missions = weekly ? d.weeklyMissions || [] : d.missions || [];
      body.innerHTML =
        missions
        .map((m) => {
          const pct = Math.min(100, (m.progress / m.target) * 100);
          const rewardNames = {
            coins: tr(lang, 'rewardStars'),
            blossoms: tr(lang, 'rewardCrystals'),
            keys: tr(lang, 'rewardTokens'),
            shards: tr(lang, 'rewardShards'),
            dust: tr(lang, 'rewardDust'),
            boosters: tr(lang, 'rewardBoosters'),
          };
          const rewardParts = Object.entries(m.reward)
            .filter(([, amount]) => amount > 0)
            .map(([currency, amount]) => `${amount} ${rewardNames[currency] || currency}`);
          if (m.award?.name) rewardParts.push(m.award.name);
          const reward = rewardParts.join(' + ');
          const missionLabel = missionCopy(lang, m.type, m.target, weekly);
          return `<div class="mission ${m.done ? 'done' : ''}">
            <div class="m-icon">${m.done ? '✓' : '✦'}</div>
            <div class="m-body">
              <div class="m-label">${missionLabel}</div>
              <div class="m-bar"><i style="width:${pct}%"></i></div>
            </div>
            <div class="m-reward">${m.done ? (m.award?.name ? tr(lang, 'missionWon').replace('{name}', m.award.name) : tr(lang, 'missionClaimed')) : reward}</div>
          </div>`;
        })
        .join('') +
      `<div class="sheet-note">${weekly ? tr(lang, 'weeklyRefresh') : tr(lang, 'dailyRefresh').replace('{n}', String(d.giftStreak || 0))}</div>`;
      return;
    }

    if (this.activeTab === 'leaderboard') {
      const lang = normalizeLanguage(d.language);
      // Local boards: distance, stars, speed, this week and Speed Rush.
      const board = this.lbBoard || 'distance';
      const raw = this.save.data.leaderboards || [];
      const boards = typeof this.save.leaderboard === 'function' ? this.save.leaderboard(board) : raw;
      var note = board === 'distance'
        ? tr(lang, 'lbDistanceNote')
        : board === 'coins'
          ? tr(lang, 'lbStarsNote')
          : board === 'speed'
            ? tr(lang, 'lbSpeedNote')
            : tr(lang, 'lbWeeklyNote');
      var html = '<div class="lb-tabs">';
      var tabs = [['distance', tr(lang, 'lbDistance')], ['coins', tr(lang, 'lbStars')], ['speed', tr(lang, 'lbSpeed')], ['weekly', tr(lang, 'lbWeekly')], ['rush', '⚡ Speed Rush']];
      for (var t = 0; t < tabs.length; t++) {
        html += '<button class="lb-tab' + (tabs[t][0] === board ? ' active' : '') + '" data-lbboard="' + tabs[t][0] + '">' + tabs[t][1] + '</button>';
      }
      html += '</div>';
      html += '<div class="leaderboard">';
      if (boards.length === 0) {
        html += '<div class="sheet-note">' + tr(lang, 'lbEmpty') + '</div>';
      }
      for (var i = 0; i < boards.length; i++) {
        var r = boards[i];
        var species = getSpecies(r.species);
        var medal = i < 3 ? ['1st', '2nd', '3rd'][i] : ('#' + (i + 1));
        var main = board === 'coins' ? '<b>' + r.coins + '</b> ★'
          : board === 'speed' ? '<b>' + (r.speed || 0).toFixed(1) + '</b> m/s'
            : '<b>' + r.distance + '</b> m';
        var side = board === 'distance' ? '<b>' + r.score + '</b> pts'
          : board === 'weekly' ? (r.date || '') : '<b>' + r.distance + '</b> m';
        html += '<div class="lb-row ' + (i < 3 ? 'top' : '') + '">' +
          '<span class="lb-rank">' + medal + '</span>' +
          '<span class="lb-name">' + species.name + '</span>' +
          '<span class="lb-stat">' + main + '</span>' +
          '<span class="lb-stat">' + side + '</span>' +
          '<span class="lb-stat lb-date">' + (r.date || '') + '</span>' +
          '</div>';
      }
      html += '</div>';
      if (board === 'speed' && d.bestSpeed) {
        html += '<div class="sheet-note">Your fastest speed so far: <b>' + Number(d.bestSpeed).toFixed(1) + ' m/s</b></div>';
      }
      if (board === 'rush') note = 'Your best Speed Rush runs, saved on this device. There is no online leaderboard.';
      html += '<div class="sheet-note">' + note + '</div>';
      body.innerHTML = html;
      return;
    }

    if (this.activeTab === 'achievements') {
      var achHtml = '<div class="achievements">';
      for (var ai = 0; ai < ACHIEVEMENTS.length; ai++) {
        var ach = ACHIEVEMENTS[ai];
        var progress = this.save.achievementProgress(ach.id);
        var tier = achievementTier(ach, progress);
        var nextTarget = tier < 4 ? ach.tiers[tier + 1].target : ach.tiers[4].target;
        var pct = Math.min(100, (progress / nextTarget) * 100);
        achHtml += '<div class="ach-row ' + (tier >= 0 ? 'done' : '') + '">' +
          '<span class="ach-icon">' + ach.icon + '</span>' +
          '<div class="ach-info">' +
            '<div class="ach-name">' + ach.name + '</div>' +
            '<div class="ach-tier">' + (tier >= 0 ? ach.tiers[tier].label : tr(lang, 'achLocked')) + '</div>' +
            '<div class="ach-bar"><i style="width:' + pct + '%"></i></div>' +
            '<div class="ach-progress">' + progress + ' / ' + nextTarget + '</div>' +
          '</div>' +
        '</div>';
      }
      achHtml += '</div>';
      achHtml += '<div class="sheet-note">Complete achievements for bragging rights and milestones.</div>';
      body.innerHTML = achHtml;
      return;
    }
  }

  /* ── profile & variant galleries ───────────────────────────── */

  renderProfile(d) {
    const c = this.save.completion();
    const rows = [
      [tr(d.language, 'profileHighest'), Math.max(d.bestScore || 0, d.best || 0).toLocaleString()],
      [tr(d.language, 'profileStars'), (d.totalCoins || d.coins || 0).toLocaleString()],
      [tr(d.language, 'profileRuns'), (d.runs || 0).toLocaleString()],
      [tr(d.language, 'profileTime'), formatPlayTime(d.timePlayed)],
      ['📅 Days played', String(this.save.stats().daysPlayed)],
      ['🚪 Times opened', String(this.save.stats().openCount)],
      ['🔥 Day streak', `${this.save.stats().currentStreak} day${this.save.stats().currentStreak === 1 ? '' : 's'} (best ${this.save.stats().bestStreak})`],
      ['🌱 First played', this.save.stats().firstPlayedAt || '—'],
      ['🕐 Last played', this.save.stats().lastPlayedAt || '—'],
      [tr(d.language, 'profileDistance'), `${Math.floor(d.totalDistance || 0).toLocaleString()} m`],
      [tr(d.language, 'profilePuffles'), `${c.counts.puffles} / ${c.counts.pufflesTotal}`],
      [tr(d.language, 'profileVariants'), String(c.counts.variants)],
      [tr(d.language, 'profileSpecials'), `${c.counts.specials} / ${c.counts.specialsTotal}`],
      [tr(d.language, 'profileTrails'), `${c.counts.trails} / ${c.counts.trailsTotal}`],
      [tr(d.language, 'profileBiomes'), `${c.counts.realms} / ${c.counts.realmsTotal}`],
      [tr(d.language, 'profileAchievements'), `${c.counts.tiers} / ${c.counts.tiersTotal}`],
      [tr(d.language, 'profileBadges'), `${this.save.badgeCount()} / ${BIOMES.length}`],
    ];
    const statHtml = rows.map(([k, v]) => `<div class="profile-row"><span>${k}</span><b>${v}</b></div>`).join('');
    const groupRows = [
      [tr(d.language, 'profilePufflesGroup'), c.groups.puffles],
      ['Variants', c.groups.variants],
      [tr(d.language, 'profileSpecialsGroup'), c.groups.specials],
      [tr(d.language, 'profileTrailsGroup'), c.groups.trails],
      [tr(d.language, 'profileBiomesGroup'), c.groups.realms],
      [tr(d.language, 'profileAchievementsGroup'), c.groups.achievements],
    ].map(([k, v]) => `<div class="profile-group"><span>${k}</span><i><em style="width:${Math.round(v * 100)}%"></em></i><b>${Math.round(v * 100)}%</b></div>`).join('');
    const modes = [
      ['drag', tr(d.language, 'profileFollow'), tr(d.language, 'profileFollowHint')],
      ['arrows', tr(d.language, 'profileArrows'), tr(d.language, 'profileArrowsHint')],
      ['tilt', tr(d.language, 'profileTilt'), tr(d.language, 'profileTiltHint')],
    ];
    const controlHtml = modes
      .map(
        ([id, label, blurb]) =>
          `<button class="control-opt ${(d.controlMode || 'drag') === id ? 'active' : ''}" data-control="${id}"><b>${label}</b><span>${blurb}</span></button>`
      )
      .join('');
    const weatherEnabled = d.weatherEnabled !== false;
    const buttonsOn = d.showButtons !== false;
    const musicStyle = d.musicStyle === 'calm' ? 'calm' : 'rock';
    const musicVolume = Math.round((d.musicVolume ?? 0.65) * 100);
    const sfxVolume = Math.round((d.sfxVolume ?? 0.75) * 100);
    const musicMuted = d.musicMuted === true;
    const sfxMuted = d.sfxMuted === true;
    const dense = d.graphicsMode !== 'fast';
    const badges = d.levelBadges || {};
    const badgeHtml = BIOMES.map((b, i) => {
      const has = !!badges[b.id];
      return `<span class="badge-chip ${has ? 'done' : ''}" style="--c:${b.crystal}" title="${b.name}${has ? '' : ' · clear this level'}"><b>${has ? '🏅' : '🔒'}</b><small>${i + 1}</small></span>`;
    }).join('');
    const followSpeed = Math.round(d.followSpeed ?? 12);
    const milestones = [10, 25, 50, 75, 100]
      .map((at) => `<span class="milestone ${d.milestones?.[at] ? 'done' : ''}">${d.milestones?.[at] ? '✓' : '○'} ${at}%</span>`)
      .join('');
    this.el.panelBody.innerHTML = `
      <div class="completion-card">
        <div class="completion-head"><span>COLLECTION COMPLETE</span><b>${c.pct}%</b></div>
        <div class="completion-bar"><i style="width:${c.pct}%"></i></div>
        <div class="milestones">${milestones}</div>
      </div>
      <div class="profile-list">${statHtml}</div>
      <div class="sheet-note">Completion grows with every Puffle, variant, trail, biome and achievement.</div>
      <div class="profile-groups">${groupRows}</div>
      <div class="gallery-title">Biome Weather</div>
      <div class="sheet-note">Candy realms can shower gumballs, sprinkles, gumdrops, chocolate chips, and jellybeans. Weather is visual and does not add surprise damage.</div>
      <button class="cta ${weatherEnabled ? 'owned' : 'locked-btn'}" data-weather-toggle>${weatherEnabled ? 'WEATHER ON · TURN OFF' : 'WEATHER OFF · TURN ON'}</button>
      <div class="gallery-title">Level Music</div>
      <div class="sheet-note">Every level plays a soundtrack, in either a rock arrangement or a calming one. Switch any time — the choice carries into every level you play.</div>
      <button class="cta ${musicStyle === 'rock' ? 'owned' : 'locked-btn'}" data-music-toggle>${musicStyle === 'rock' ? 'ROCK MUSIC · SWITCH TO CALM' : 'CALM MUSIC · SWITCH TO ROCK'}</button>
      <div class="audio-mix">
        <div class="follow-speed-head"><span>Soundtrack volume</span><b data-audio-volume-value="music">${musicVolume}%</b></div>
        <input type="range" min="0" max="100" step="1" value="${musicVolume}" data-audio-volume="music" aria-label="Soundtrack volume" />
        <button class="cta ${musicMuted ? 'locked-btn' : 'owned'}" data-audio-mute="music">${musicMuted ? 'MUSIC MUTED · UNMUTE' : 'MUSIC ON · MUTE'}</button>
        <div class="follow-speed-head"><span>Sound effects volume</span><b data-audio-volume-value="sfx">${sfxVolume}%</b></div>
        <input type="range" min="0" max="100" step="1" value="${sfxVolume}" data-audio-volume="sfx" aria-label="Sound effects volume" />
        <button class="cta ${sfxMuted ? 'locked-btn' : 'owned'}" data-audio-mute="sfx">${sfxMuted ? 'SOUND EFFECTS MUTED · UNMUTE' : 'SOUND EFFECTS ON · MUTE'}</button>
      </div>
      <div class="gallery-title">Graphics</div>
      <div class="sheet-note">Normal keeps the full look. Fast uses less fur, fewer lights and a shorter view distance, for a slower phone. Normal is the default.</div>
      <button class="cta ${dense ? 'owned' : 'locked-btn'}" data-graphics-toggle>${dense ? 'NORMAL · SWITCH TO FAST' : 'FAST · SWITCH TO NORMAL'}</button>
      <div class="gallery-title">Control Style</div>
      <div class="control-opts">${controlHtml}</div>
      <div class="gallery-title">Gameplay Buttons</div>
      <div class="sheet-note">Turn the on-screen buttons off to play with finger steering and swipe-up / swipe-down jumps and slides. The board pill stays on screen.</div>
      <button class="cta ${buttonsOn ? 'owned' : 'locked-btn'}" data-buttons-toggle>${buttonsOn ? 'BUTTONS ON · TURN OFF' : 'BUTTONS OFF · TURN ON'}</button>
      <div class="gallery-title">Follow Speed</div>
      <div class="follow-speed">
        <div class="follow-speed-head"><span>Finger chase</span><b data-follow-speed-value>${followSpeed}</b></div>
        <input type="range" min="4" max="24" step="1" value="${followSpeed}" data-follow-speed aria-label="Follow speed" />
        <div class="follow-speed-ticks"><span>Glide</span><span>Snappy</span></div>
      </div>
      <div class="gallery-title">Level Badges</div>
      <div class="sheet-note">Clearing a level's portal hands over its badge the first time. ${this.save.badgeCount()} of ${BIOMES.length} collected.</div>
      <div class="badge-strip">${badgeHtml}</div>`;
  }

  renderVariants(d) {
    const owned = (id) => d.species.includes(id);
    const specials = SPECIALS.map((s) => {
      const sp = getSpecies(s.id);
      const has = owned(s.id);
      return `<div class="variant-row ${has ? 'owned' : ''}">
        <div class="pf-slot">${avatarMarkup(sp)}</div>
        <div class="variant-info"><b>${sp.name}</b><span>${RARITIES[sp.rarity].label} · ${has ? 'COLLECTED' : s.outOfTime ? `OUT OF TIME · ${s.price} CRYSTALS` : 'SPECIAL · IN THE SHOP'}</span></div>
        <span class="variant-state">${has ? '✓' : '?'}</span>
      </div>`;
    }).join('');
    const types = TYPES.map((t) => {
      const total = Object.keys(RARITIES).length * (SHINIES.length + 1);
      const have = d.species.filter((id) => id.startsWith(`${t.id}.`)).length;
      return `<div class="type-progress"><span>${t.name}</span><i><em style="width:${Math.round((have / total) * 100)}%"></em></i><b>${have}/${total}</b></div>`;
    }).join('');
    const rushOwned = d.rushVariants || [];
    const rushCards = RUSH_VARIANTS.map((v) => {
      const has = rushOwned.includes(v.id);
      const selected = d.selectedVariant === v.id;
      const canBuy = this.save.canAfford(v.price, v.currency);
      const cta = selected
        ? '<button class="cta select" disabled>EQUIPPED</button>'
        : has
          ? `<button class="cta owned" data-buy="variant:${v.id}">EQUIP</button>`
          : `<button class="cta locked-btn" data-buy="variant:${v.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(v)}</button>`;
      return `<div class="card ${has ? '' : 'locked'} ${selected ? 'selected' : ''}" style="--edge:${v.tint};--tint:${v.tint}33">
        <span class="rarity" style="color:${v.tint}">${v.rarity.toUpperCase()} · ${v.finishName.toUpperCase()}</span>
        <div class="swatch trail-preview" style="--trail-a:${v.tint};--trail-b:#ffffff;--trail-c:${v.tint}"><span class="trail-preview-puffle">🐾</span></div>
        <div class="name">${v.name}</div>
        <div class="blurb">Wears the ${v.finishName} finish with its matching ground trail.</div>
        ${cta}
      </div>`;
    }).join('');
    this.el.panelBody.innerHTML = `
      <div class="gallery-title">Rush Variants · ${rushOwned.length}/${RUSH_VARIANTS.length} collected</div>
      <div class="sheet-note">96 unlockable character variants: 12 Puffles in 8 finishes. Buy one here or win a rare one in the daily Lucky Drop (in the Plinko panel). Equipping wears its Puffle, tint and matching trail.</div>
      <div class="grid">${rushCards}</div>
      <div class="gallery-title">Special Variants</div>
      <div class="variant-list">${specials}</div>
      <div class="gallery-title">Variant Progress by Puffle</div>
      <div class="type-progress-list">${types}</div>
      <div class="sheet-note">Special variants are in the Puffle Collection and the shop.</div>`;
  }

  /* ── collection book ──────────────────────────────────────── */

  card(s, d) {
    const owned = d.species.includes(s.id);
    // A Puffle you have not looked at in this tab yet wears a NEW tag.
    const seenIds = Array.isArray(d.seen?.cards) ? d.seen.cards : [];
    const unseen = owned && !seenIds.includes(s.id);
    const selected = d.selectedSpecies === s.id;
    const r = RARITIES[s.rarity];
    const inTeam = (d.team || []).includes(s.id);
    const canBuy = this.save.canAfford(s.price, s.currency);
    let cta;
    if (selected) cta = `<button class="cta select" disabled>EQUIPPED</button>`;
    else if (owned) cta = `<button class="cta owned" data-buy="species:${s.id}">EQUIP</button>`;
    else cta = `<button class="cta locked-btn" data-buy="species:${s.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(s)}</button>`;
    return `<div class="card ${owned ? '' : 'locked'} ${selected ? 'selected' : ''}" style="--edge:${r.edge};--tint:${r.color}22" data-detail="${s.id}">
      <span class="rarity" style="color:${r.edge}">${r.label}${s.shiny ? ' · ' + SHINY_BY_ID[s.shiny].name : ''}</span>
      ${unseen ? '<span class="new-tag">NEW</span>' : ''}
      ${s.model
        ? `<div class="pf-slot model-slot"><canvas class="model-preview" data-model-key="own" data-model-species="${s.id}" data-model-skin="${s.modelSkin || ''}"></canvas></div>`
        : `<div class="pf-slot">${avatarMarkup(s)}</div>`}
      <div class="name">${s.name}</div>
      <div class="blurb">${SKILLS[s.skill]?.icon || '✦'} ${s.skill}</div>
      ${inTeam ? '<span class="team-tag">TEAM</span>' : ''}
      ${cta}
    </div>`;
  }

  renderCollection(d) {
    if (this.detail) {
      this.renderDetail(d, getSpecies(this.detail));
      return;
    }
    const f = this.filter;
    const ownedCosmos = (d.species || []).filter((id) => String(id).startsWith('cosmos.bloodline.')).map((id) => getSpecies(id));
    let list = [...SPECIES, ...ownedCosmos];
    if (f.type !== 'all') list = list.filter((s) => s.type === f.type || s.id.includes(f.type));
    if (f.set === 'outoftime') list = list.filter((s) => s.outOfTime);
    else if (f.set === 'special') list = list.filter((s) => s.special);
    else if (f.set === 'candy') list = list.filter((s) => s.model);
    else if (f.set === 'spritehollow') list = list.filter((s) => s.bookPuffle || s.pet);
    if (f.search) { const q = f.search.toLowerCase(); list = list.filter((s) => `${s.name} ${s.bookName || ''} ${s.bookFamilyName || ''} ${s.bookTier || ''}`.toLowerCase().includes(q)); }
    if (f.owned) list = list.filter((s) => d.species.includes(s.id));
    const shown = list.slice(0, this.limit);
    const companionReady = PUFFLE_GLITCH.duetReadyKeys(d.youngCompanions || [], d.companionFriendship || {}, d.masteredCompanions || []);
    const companionOwned = (d.species || []).map((id) => getSpecies(id)).filter((s) => s?.companion);
    const companionNest = '<section class="sheet-note companion-nest"><b>⚡ THE GLITCH NEST</b><div>' + companionOwned.length + ' Companion Puffles owned · ' + Object.keys(d.companionFriendship || {}).filter((key) => (d.companionFriendship[key] || 0) >= PUFFLE_GLITCH.MAX_FRIENDSHIP).length + ' fully raised</div><p>' + PUFFLE_GLITCH.hintFor(d.youngCompanions || [], d.companionFriendship || {}, d.masteredCompanions || []) + '</p>' + companionReady.map((key) => { const pet = companionPetByKey(key); return '<button class="cta" data-static-duet="' + key + '">PLAY STATIC DUET · ' + (pet?.name || key) + '</button>'; }).join('') + '</section>';
    const chips = [{ id: 'all', name: 'All types' }, ...TYPES.filter((t) => !t.bookPuffle).map((t) => ({ id: t.id, name: t.name.replace(' Puffle', '') }))]
      .map((t) => `<button class="chip-btn ${f.type === t.id ? 'on' : ''}" data-filter="${t.id}">${t.name}</button>`)
      .join('');
    const setChips = [
      { id: 'all', name: 'All sets' },
      { id: 'outoftime', name: 'Out of Time' },
      { id: 'special', name: 'Specials' },
      { id: 'candy', name: 'Candy Crew' },
      { id: 'spritehollow', name: 'SpriteHollow Book' },
    ]
      .map((t) => `<button class="chip-btn ${f.set === t.id ? 'on' : ''}" data-set="${t.id}">${t.name}</button>`)
      .join('');
    this.el.panelBody.innerHTML = `
      ${companionNest}
      <div class="filter-row">${setChips}</div>
      <div class="filter-row"><input type="search" data-collect-search placeholder="Search puffles, families, tiers…" value="${(f.search || '').replace(/"/g, '&quot;')}" aria-label="Search collection"></div>
      <div class="filter-row">${chips}<button class="chip-btn ${f.owned ? 'on' : ''}" data-owned="1">Owned only</button></div>
      <div class="collect-count">${list.length} puffles · ${SPECIES.length} in the collection · ${d.species.length} owned · ${this.save.completion().pct}% complete</div>
      <div class="grid">${shown.map((s) => this.card(s, d)).join('')}</div>
      ${list.length > shown.length ? `<button class="more-btn" data-more="1">SHOW MORE · ${list.length - shown.length} LEFT</button>` : ''}`;
    this.drawModelPreviewsOnce();
  }

  /** Skin and body colour picker for each custom 3D model. */
  detailCustomizer(s, d) {
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const look = (d.looks && typeof d.looks === 'object' && d.looks[s.id]) || {};
    const skin = typeof look.skin === 'string' ? look.skin : '';
    const color = typeof look.color === 'string' ? look.color : '';
    const furSkins = [...new Map(SPECIES.filter((x) => x.furSkin).map((x) => [x.id, x])).values()];
    const pictureSkins = (d.customPuffles || []).map((p) => getSpecies(p.id)).filter((x) => x && x.coatPicture);
    const skinButton = (x, label) => `<button class="chip-btn color-variant ${skin === x.id ? 'on' : ''}" data-look-skin="${esc(x.id)}" aria-label="${esc(x.name)} skin">
        <span class="variant-swatch" style="--swatch-a:${x.body?.[0] || '#ffffff'};--swatch-b:${x.body?.[1] || '#ffd0ee'}"></span>
        <span>${esc(x.name)}<small>${esc(label)}</small></span>
      </button>`;
    const colorSkins = (d.colorSkins || [])
      .filter((c) => c && /^#[0-9a-f]{6}$/i.test(c.color))
      .map((c) => ({ id: c.color.toLowerCase(), name: c.name || 'My colour' }));
    const swatches = [...new Map([...BODY_COLORS, ...colorSkins].map((c) => [c.id, c])).values()]
      .map((c) => `<button class="body-swatch ${color === c.id ? 'on' : ''}" data-look-color="${c.id}" style="--swatch:${c.id}" title="${esc(c.name)}" aria-label="${esc(c.name)}"></button>`)
      .join('');
    const pickerValue = /^#[0-9a-f]{6}$/i.test(color) ? color : '#8a5cf5';
    return `<div class="detail-customizer">
      <div class="look-row">
        <b>Model skin</b>
        <div class="detail-shiny color-variants look-skins">
          <button class="chip-btn ${skin ? '' : 'on'}" data-look-skin="">Own look</button>
          ${pictureSkins.map((x) => skinButton(x, 'Your picture skin')).join('')}
          ${furSkins.map((x) => skinButton(x, x.modelSkin || x.coatPicture ? '3D skin' : 'Colour skin')).join('')}
        </div>
      </div>
      <div class="look-row">
        <b>Body colour</b>
        <div class="body-swatches">${swatches}
          <button class="chip-btn ${color ? '' : 'on'}" data-look-color="">Own colours</button>
          <label class="chip-btn" for="look-color-picker">Pick any colour</label>
          <input class="body-picker" id="look-color-picker" data-look-picker type="color" value="${pickerValue}" aria-label="Pick a body colour for ${esc(s.name)}">
        </div>
      </div>
      <div class="sheet-note">Body colour applies to Own look. A skin keeps its own colours and picture. This pick is saved for ${esc(s.name)}.</div>
    </div>`;
  }

  renderDetail(d, s) {
    const owned = d.species.includes(s.id);
    const selected = d.selectedSpecies === s.id;
    const r = RARITIES[s.rarity];
    const type = TYPES.find((t) => t.id === s.type) || TYPES[0];
    const stage = stageForXp(this.save.petXp(s.id));
    const inTeam = (d.team || []).includes(s.id);
    const canBuy = this.save.canAfford(s.price, s.currency);
    const variants = s.special ? [] : [
      { id: `${s.type}.${s.rarity}`, name: 'Classic' },
      ...SHINIES.map((sh) => ({ id: `${s.type}.${s.rarity}.${sh.id}`, name: sh.name })),
    ];
    const variantButtons = variants.map((variant) => {
      const vid = variant.id;
      const v = getSpecies(vid);
      const own = d.species.includes(vid);
      const label = own ? 'OWNED' : PRICE_LABEL(v);
      return `<button class="chip-btn color-variant ${s.id === vid ? 'on' : ''}" data-detail="${vid}" aria-label="${variant.name}, ${own ? 'owned' : PRICE_LABEL(v)}">
        <span class="variant-swatch" style="--swatch-a:${v.body[0]};--swatch-b:${v.body[1]}"></span>
        <span>${variant.name}<small>${label}</small></span>
      </button>`;
    }).join('');
    this.el.panelBody.innerHTML = `<div class="detail" style="--edge:${r.edge};--tint:${r.color}22">
      <button class="close-btn detail-close" data-close-detail="1">✕</button>
      <div class="detail-art">${s.model
        ? `<div class="pf-slot model-slot"><canvas class="model-preview" data-model-key="own" data-model-species="${s.id}" data-model-skin="${s.modelSkin || ''}"></canvas></div>`
        : avatarMarkup(s)}</div>
      <div class="detail-info">
        <span class="rarity" style="color:${r.edge}">${r.label} · ${type.element}</span>
        <h3>${s.name}</h3>
        <p>${s.blurb}</p>
        <div class="stat-bars">
          <div><span>Speed</span><i style="width:${Math.min(100, s.stats.speed * 62)}%"></i></div>
          <div><span>Luck</span><i style="width:${Math.min(100, s.stats.luck * 55)}%"></i></div>
          <div><span>Charm</span><i style="width:${Math.min(100, s.stats.charm * 48)}%"></i></div>
        </div>
        <div class="detail-skill">${SKILLS[s.skill]?.icon || '✦'} <b>${s.skill}</b> — ${SKILLS[s.skill]?.blurb || ''}</div>
        ${ABILITIES[s.ability] ? `<div class="detail-skill">${ABILITIES[s.ability].icon} <b>${ABILITIES[s.ability].name}</b> — ${ABILITIES[s.ability].blurb}</div>` : ''}
        <div class="detail-skill">◈ <b>${ELEMENTS[s.element]?.name || 'Candy'}</b> element · beats ${(ELEMENTS[s.element]?.strong || []).map((n) => ELEMENTS[n]?.name || n).join(', ') || '—'}</div>
        <div class="detail-stage">Evolution <b>${stage.name}</b> · ${this.save.petXp(s.id)} xp</div>
        <div class="detail-actions">
          ${owned
            ? `<button class="cta ${selected ? 'select' : 'owned'}" data-buy="species:${s.id}" ${selected ? 'disabled' : ''}>${selected ? 'EQUIPPED' : 'EQUIP'}</button>
               <button class="cta ghost" data-team="${s.id}">${inTeam ? 'LEAVE TEAM' : 'ADD TO TEAM'}</button>`
            : s.outOfTime
              ? `<button class="cta locked-btn" data-buy="species:${s.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(s)}</button>`
              : `<button class="cta locked-btn" data-buy="species:${s.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(s)}</button>`}
        </div>
        ${s.model ? this.detailCustomizer(s, d) : ''}
        ${s.special
          ? s.outOfTime
            ? '<div class="detail-shiny variant-note">An Out of Time Puffle. Unlock it here with Cosmic Crystals.</div>'
            : s.model
              ? `<div class="detail-shiny variant-note">A Candy Crew character with its own 3D model. Unlock it with cherry blossoms, hatch it from eggs, or win it in the Daily Awards. Use Model skin to customize it.</div>`
              : '<div class="detail-shiny variant-note">Special Puffle colours are sold in the shop.</div>'
          : `<div class="detail-shiny color-variants">${variantButtons}</div>`}
      </div>
    </div>`;
    this.drawModelPreviewsOnce();
  }

  /* ── realm portals ────────────────────────────────────────── */

  renderRealms(d) {
    const unlocked = d.unlockedRealms || [0];
    const furthestUnlocked = unlocked[unlocked.length - 1] || 0;
    // Only the level you are standing on. The trail is one endless chain, so
    // the menu is a mirror of where the run is rather than a list of all 100.
    const i = Math.min(Math.max(0, Math.floor(Number(d.startRealm) || 0)), BIOMES.length - 1);
    const b = BIOMES[i];
    const open = unlocked.includes(i);
    const canUnlock = !open && i === furthestUnlocked + 1;
    const price = realmUnlockPrice(i);
    const priceLabel = price.currency === 'blossoms'
      ? `${price.amount} BLOSSOMS`
      : `${price.amount} STARS`;
    const clears = (d.mastery && d.mastery[b.id]) || 0;
    const nextIndex = i + 1;
    // The plan count: every written course in the plan, and every item on it.
    const planIds = Object.keys(PLAN_COURSES || {});
    const planItems = planIds.reduce((n, id) => n + (PLAN_COURSES[id]?.length || 0), 0);
    const planBuilt = planIds.filter((id) => BIOMES.some((b) => b.id === id)).length;
    this.el.panelBody.innerHTML = `    <div class="sheet-note">Rolling Rush is the straight, colorful three-lane course, with distinct scenery for every biome. Biome Run keeps the winding scenic path. Your Puffles, trails, quests, and rewards work in both.</div>
    <div class="plan-count">PLAN COUNT · ${planBuilt} OF ${planIds.length} LEVELS WRITTEN · ${planItems} ITEMS PLACED</div>
    <div class="filter-row course-mode-row">
      <button class="chip-btn ${d.courseMode === 'rolling' ? 'on' : ''}" data-course-mode="rolling">ROLLING RUSH</button>
      <button class="chip-btn ${d.courseMode !== 'rolling' ? 'on' : ''}" data-course-mode="biomes">BIOME RUN</button>
      <button class="chip-btn ${d.rushMode ? 'on' : ''}" data-rush-mode="toggle">⚡ SPEED RUSH ${d.rushMode ? 'ON' : 'OFF'}</button>
    </div>
    <div class="sheet-note">Speed Rush runs 35% faster for 1.5x score, with its own local leaderboard board.</div>
    <div class="realm-list"><div class="realm-card ${open ? '' : 'locked'}" style="--a:${b.grass};--b:${b.rock};--c:${b.crystal}">
        <div class="realm-swatch"><span></span><i></i><b></b></div>
        <div class="realm-info">
          <span class="realm-idx">LEVEL ${i + 1} OF ${BIOMES.length}</span>
          <h3>${b.name}</h3>
          <p>${biomeTheme(b.id) ? `${biomeTheme(b.id).icon} ${biomeTheme(b.id).name} · ` : ''}${b.biome} · ${b.weather.join(' / ')}</p>
          <div class="realm-progress">${clears ? `PORTALS CLEARED ×${clears}` : open ? 'READY TO EXPLORE' : 'UNLOCK WITH CHERRY BLOSSOMS'}</div>
        </div>
        ${open
          ? '<button class="cta select" disabled>YOU ARE HERE</button>'
          : canUnlock
            ? `<button class="cta locked-btn" data-unlockrealm="${i}">UNLOCK · ${priceLabel}</button>`
            : '<button class="cta locked-btn" disabled>UNLOCK PREVIOUS</button>'}
      </div></div>
    ${this.realmPrizeCard(i)}
    ${nextIndex < BIOMES.length ? this.realmPrizeCard(nextIndex, { next: true }) : ''}
    <div class="sheet-note">Tap a level in the list to start your next run there. The portal at the end of the level carries you onward.</div>`;
    // The procedural cosmos is a paged set of 10,000 playable worlds, not 10,000 DOM cards.
    this.el.panelBody.insertAdjacentHTML('beforeend', this.cosmosPortalCard(d));
    // The level select list sits under the level cards.
    this.el.panelBody.insertAdjacentHTML('beforeend', this.levelListSection(d));
    // The pastel look picker sits on this page too, so it shows on every tab.
    this.el.panelBody.insertAdjacentHTML('beforeend', this.pastelLookPicker(d));
  }

  cosmosPortalCard(d) {
    const id = Math.max(1, Math.min(10000, Number(d.cosmosWorldId) || 1));
    const world = cosmosWorld(id);
    const galaxy = cosmosGalaxy(world.galaxyId);
    return `<div class="section-heading">Millionfold Cosmos · 10,000 Playable Worlds</div>
      <div class="realm-card cosmos-realm-card" style="--a:#bda7ff;--b:#6c55a8;--c:#8fe4f0">
        <div class="realm-swatch"><span></span><i></i><b></b></div>
        <div class="realm-info">
          <span class="realm-idx">GALAXY ${galaxy.id} OF 100 · WORLD ${world.id} OF 10,000</span>
          <h3>${world.name}</h3>
          <p>${galaxy.name} · ${world.element.toUpperCase()} · ${world.weather}</p>
          <div class="realm-progress">100 WORLDS PER GALAXY · THE NEXT PORTAL CONTINUES THE COSMOS</div>
        </div>
        <div class="filter-row">
          <label class="cosmos-world-picker">WORLD <input type="number" min="1" max="10000" step="1" value="${id}" data-cosmos-world-input aria-label="Choose cosmos world"></label>
          <button class="chip-btn" data-cosmos-jump="1">LOAD WORLD</button>
          <button class="chip-btn" data-cosmos-world="-1" ${id <= 1 ? 'disabled' : ''}>PREVIOUS</button>
          <button class="chip-btn" data-cosmos-world="1" ${id >= 10000 ? 'disabled' : ''}>NEXT WORLD</button>
          <button class="cta" data-cosmos-start="${world.id}">PLAY THIS WORLD</button>
        </div>
      </div>
      <div class="sheet-note">The 10,000 worlds are generated as needed. Each portal advances to the next world; the last loops back to World 1.</div>`;
  }

  /** The four newest levels, every level, and the list check line. */
  levelListSection(d) {
    const unlocked = d.unlockedRealms || [0];
    const here = Math.min(Math.max(0, Math.floor(Number(d.startRealm) || 0)), BIOMES.length - 1);
    const newest = BIOMES.map((b, i) => ({ b, i })).filter(({ b }) => NEW_LEVEL_IDS.includes(b.id));
    const rows = BIOMES.map((b, i) => this.levelRow(b, i, unlocked, here));
    const newestRows = newest.map(({ b, i }) => this.levelRow(b, i, unlocked, here, true));
    const report = levelListReport(rows.length);
    const fail = [];
    if (report.dupes.length) fail.push(`${report.dupes.length} DUPLICATES`);
    if (report.newMissing.length) fail.push(`${report.newMissing.join(', ')} MISSING`);
    if (report.unnamed) fail.push(`${report.unnamed} WITH NO NAME`);
    const typeCounts = levelTypeCounts(BIOMES.length);
    const typeLegend = LEVEL_TYPES.map((t) =>
      `<span class="level-type-chip" style="--type-card:${t.card};--type-ink:${t.cardInk};--type-accent:${t.accent}">${t.icon} ${t.name.toUpperCase()} · ${typeCounts[t.id]}</span>`).join('');
    return `<div class="section-heading">Level Types · Worlds of 8</div>
      <div class="level-type-legend">${typeLegend}</div>
      <div class="section-heading">New Levels · ${newest.length}</div>
      <div class="level-list">${newestRows.join('')}</div>
      <div class="section-heading">All Levels · ${BIOMES.length}</div>
      <div class="level-check ${report.ok ? 'ok' : 'bad'}">LEVEL LIST CHECK · ${report.ok ? 'PASS' : 'FAIL'} · ${report.listed} OF ${report.levels} LISTED · ${report.courses} WRITTEN COURSES${fail.length ? ' · ' + fail.join(' · ') : ' · NO DUPLICATES'}</div>
      <div class="level-list">${rows.join('')}</div>`;
  }

  /** One row of the level list. A tap picks that level for the next run. */
  levelRow(b, i, unlocked, here, big = false) {
    const type = levelTypeForIndex(i);
    const isNew = NEW_LEVEL_IDS.includes(b.id);
    const open = unlocked.includes(i) || isNew;
    const tag = isNew ? 'NEW · PLAY' : i === here ? 'YOU ARE HERE' : open ? 'OPEN' : 'LOCKED';
    const cls = `level-row${big ? ' big' : ''}${open ? '' : ' is-locked'}${i === here ? ' is-here' : ''}${isNew ? ' is-new' : ''}`;
    return `<button type="button" class="${cls}" data-startrealm="${i}" style="--a:${b.grass};--b:${b.crystal};--c:${b.rock}" aria-label="Level ${i + 1}: ${b.name}, ${type.name} type">
      <span class="level-no">${i + 1}</span>
      <span class="level-text"><b>${b.name}</b><em>${b.biome}</em><span class="level-type" style="--type-card:${type.card};--type-ink:${type.cardInk};--type-accent:${type.accent}">${type.icon} ${type.name.toUpperCase()}</span></span>
      <span class="level-tag">${tag}</span>
    </button>`;
  }

  /** The pastel look chips: one look for every level, or each stage its own. */
  pastelLookPicker(d) {
    const current = d.pastelLook || 'auto';
    const looks = [
      ['auto', 'STAGE LOOKS'],
      ['pastel', 'PASTEL'],
      ['berry', 'BERRY'],
      ['cosmos', 'COSMOS'],
      ['sugar', 'SUGAR GP'],
    ];
    return `<div class="section-heading">Pastel Look · Every Level</div>
    <div class="filter-row course-mode-row">
      ${looks.map(([id, label]) => `<button class="chip-btn ${current === id ? 'on' : ''}" data-pastel-look="${id}">${label}</button>`).join('')}
    </div>`;
  }

  /** The prize card for one level: its floor, sky, native Puffle and weather. */
  realmPrizeCard(index, { next = false } = {}) {
    const b = BIOMES[index];
    if (!b) return '';
    const sky = (this.skyGallery || []).find((s) => s.id === b.id);
    const puffle = b.id === 'candy' ? 'Sugar Puffle' : `${b.name.split(' ')[0]} Puffle`;
    const itemCount = PLAN_COURSES?.[b.id]?.length || 0;
    const price = realmUnlockPrice(index);
    const owned = (this.save?.d.unlockedRealms || []).includes(index);
    return `<div class="prize-card${next ? ' next' : ''}" style="--a:${b.grass};--b:${b.rock};--c:${b.crystal}">
      <span class="prize-tag">${next ? `NEXT LEVEL · ${price.amount} BLOSSOMS` : 'THIS LEVEL PRIZE'}</span>
      <div class="prize-rows">
        <div><b>LEVEL</b><span>${index + 1} · ${b.name}</span></div>
        <div><b>TYPE</b><span>${levelTypeForIndex(index).icon} ${levelTypeForIndex(index).name} · ${levelTypeForIndex(index).collectible}</span></div>
        <div><b>FLOOR</b><span>${b.name} floor</span></div>
        <div><b>SKY</b><span>${sky ? sky.name : b.name}</span></div>
        <div><b>PUFFLE</b><span>${puffle}${owned ? ' · yours' : ''}</span></div>
        <div><b>WEATHER</b><span>${b.weather[0]}</span></div>
        <div><b>ITEMS</b><span>${itemCount ? `${itemCount} placed` : 'random'}</span></div>
      </div>
    </div>`;
  }

  /* ── look settings: theme colours and font ─────────────────── */

  renderStyle(d) {
    const language = normalizeLanguage(d.language);
    const copy = (key) => tr(language, key);
    const theme = d.uiTheme || 'auto';
    const font = d.uiFont || 'fredoka';
    const themes = UI_THEMES.map((t) => `<button class="theme-card ${t.id === theme ? 'on' : ''}" data-ui-theme="${t.id}" style="--sw-a:${t.accent};--sw-b:${t.hi};--sw-p:${t.paper};--sw-k:${t.ink}">
      <span class="theme-swatch"><i></i><b>Aa</b></span>
      <b>${localizeStyleCopy(language, 'theme', t.id, t.name)}</b>
      <small>${localizeStyleCopy(language, 'themeNote', t.id, t.note)}</small>
    </button>`).join('');
    const fonts = UI_FONTS.map((f) => `<button class="chip-btn ${f.id === font ? 'on' : ''}" data-ui-font="${f.id}" style="font-family:${f.id === 'serif' ? 'Georgia, serif' : f.id === 'mono' ? 'ui-monospace, monospace' : 'inherit'}">${localizeStyleCopy(language, 'font', f.id, f.name)}</button>`).join('');
    const bodyColor = d.bodyColor || '';
    const swatch = (c) => `<button class="body-swatch ${c.id === bodyColor ? 'on' : ''}" data-body-color="${c.id}" style="--swatch:${c.id}" title="${c.name}" aria-label="${c.name}"></button>`;
    const bodySwatches = BODY_COLORS.map(swatch).join('');
    const keptSwatches = (d.colorSkins || []).map((c) => swatch({ id: c.color, name: c.name })).join('');
    const pickerValue = /^#[0-9a-f]{6}$/i.test(bodyColor) ? bodyColor : '#8a5cf5';
    this.el.panelBody.innerHTML = `
      <div class="gallery-title">${copy('language')}</div>
      <div class="sheet-note">${copy('languageHint')}</div>
      <div class="filter-row language-options">
        <button class="chip-btn ${language === 'en' ? 'on' : ''}" data-language="en">🇬🇧 ${copy('english')}</button>
        <button class="chip-btn ${language === 'pl' ? 'on' : ''}" data-language="pl">🇵🇱 ${copy('polish')}</button>
      </div>
      <div class="sheet-note">${copy('appearanceHint')}</div>
      <h4 class="codex-h">${copy('puffleColor')}</h4>
      <div class="body-swatches">${bodySwatches}<button class="chip-btn ${bodyColor ? '' : 'on'}" data-body-color="">${copy('ownColors')}</button></div>
      ${keptSwatches ? `<div class="sheet-note">Your colour skins</div><div class="body-swatches">${keptSwatches}</div>` : ''}
      <div class="body-swatches">
        <label class="chip-btn" for="body-color-picker">${copy('pickColor')}</label>
        <input class="body-picker" id="body-color-picker" data-body-picker type="color" value="${pickerValue}" aria-label="${copy('pickColor')}">
        <label class="chip-btn" for="color-from-image">${copy('colorPicture')}</label>
        <input class="body-file" id="color-from-image" data-color-image type="file" accept="image/*" aria-label="${copy('colorPicture')}">
      </div>
      <div class="sheet-note">${copy('dyePuffle')}</div>
      <h4 class="codex-h">${copy('skinPicture')}</h4>
      <div class="custom-puffle-maker">
        <label class="blurb" for="custom-puffle-name">${copy('skinName')}</label>
        <input data-custom-name id="custom-puffle-name" maxlength="24" placeholder="${copy('myPuffle')}" aria-label="${copy('skinName')}">
        <label class="chip-btn" for="custom-puffle-image">${copy('choosePicture')}</label>
        <input class="body-file" data-custom-image id="custom-puffle-image" type="file" accept="image/*" aria-label="${copy('choosePicture')}">
        <div class="blurb" data-custom-status>${copy('pictureSkinHint')}</div>
      </div>
      <h4 class="codex-h">${copy('panelColors')}</h4>
      <div class="theme-grid">${themes}</div>
      <h4 class="codex-h">${copy('font')}</h4>
      <div class="filter-row">${fonts}</div>
      <div class="sheet-note">${copy('midnightHint')}</div>`;
  }

  /* ── sky gallery: every painted sky in the game ──────────── */

  renderSkies() {
    const skies = this.skyGallery || [];
    const realmSkies = skies.filter((s) => s.realm);
    const rollSkies = skies.filter((s) => !s.realm);
    const card = (s) => `<div class="card gallery-card">
      <div class="sky-preview" style="background-image:url(${s.art})"></div>
      <div class="name">${s.name}</div>
      <div class="blurb">${s.realm ? 'Realm sky' : 'Random sky'}</div>
    </div>`;
    this.el.panelBody.innerHTML = `<div class="sheet-note">Every sky in the game. Each level rolls one at random. A realm's own sky shows most often on its own levels.</div>
      <div class="sheet-title" style="margin:14px 0 8px">Realm skies · ${realmSkies.length}</div>
      <div class="sky-grid">${realmSkies.map(card).join('')}</div>
      <div class="sheet-title" style="margin:18px 0 8px">Random skies · ${rollSkies.length}</div>
      <div class="sky-grid">${rollSkies.map(card).join('')}</div>`;
  }

  /* ── memory game: unlock a level by remembering your Puffle ── */

  memoryQuestion() {
    const entries = (this.save.d.entries || []).filter((e) => e && e.species);
    if (!entries.length) return null;
    const entry = entries[Math.floor(Math.random() * entries.length)];
    const pool = [...SPECIES, ...SPECIALS].map((s) => s.id).filter((id) => id !== entry.species);
    const options = [entry.species];
    let guard = 0;
    while (options.length < 4 && pool.length && guard++ < 40) {
      const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (!options.includes(id)) options.push(id);
    }
    options.sort(() => Math.random() - 0.5);
    return { level: entry.level || 1, species: entry.species, options };
  }

  beginMemory() {
    const question = this.memoryQuestion();
    if (!question) {
      this.memory = null;
      return false;
    }
    this.memory = { round: 0, score: 0, total: 3, question, answerLevel: question.level };
    return true;
  }

  answerMemory(id) {
    const quiz = this.memory;
    if (!quiz || !quiz.question) return null;
    const correct = id === quiz.question.species;
    if (correct) quiz.score += 1;
    quiz.round += 1;
    const done = quiz.round >= quiz.total;
    const result = { correct, done, score: quiz.score, total: quiz.total, level: quiz.question.level };
    if (!done) quiz.question = this.memoryQuestion();
    return result;
  }

  renderMemory(d) {
    const entries = d.entries || [];
    const quiz = this.memory;
    const head = `<div class="sheet-note">Pick the Puffle that was beside you when a level began. Three questions; two right and the next sealed level opens for free. You can also play it for stars any time.</div>`;
    if (!quiz) {
      const recent = entries.slice(-3).reverse().map((e) => {
        const species = getSpecies(e.species);
        return `<div class="codex-row" style="--c:${RARITIES[species.rarity]?.edge || '#ffb3d9'}"><b>Level ${e.level}</b><span>${species.name}</span></div>`;
      }).join('');
      this.el.panelBody.innerHTML = `${head}
        ${recent ? `<div class="codex-grid">${recent}</div>` : '<div class="sheet-note">Enter a level first, then come back and test your memory.</div>'}
        <button class="cta" data-memory-start ${entries.length ? '' : 'disabled'}>START MEMORY CHALLENGE</button>
        <div class="sheet-note">Memory levels won: ${d.memorySolved || 0}</div>`;
      return;
    }
    const q = quiz.question;
    const options = q.options.map((id) => {
      const species = getSpecies(id);
      return `<button class="memory-card" data-memory="${id}" style="--edge:${RARITIES[species.rarity]?.edge || '#ffb3d9'}">
        <div class="pf-slot">${avatarMarkup(species)}</div>
        <b>${species.name}</b>
      </button>`;
    }).join('');
    this.el.panelBody.innerHTML = `${head}
      <div class="sheet-note">Question ${Math.min(quiz.round + 1, quiz.total)} of ${quiz.total} · which Puffle carried you into <b>level ${q.level}</b>? · Score ${quiz.score}</div>
      <div class="memory-grid">${options}</div>`;
  }

  /* ── codex ────────────────────────────────────────────────── */

  renderCodex(d) {
    const types = TYPES.map((t) => `<div class="codex-row" style="--c:${t.pal.b}"><b>${t.name}</b><span>${t.element} · ${t.skill}</span></div>`).join('');
    const rarities = Object.entries(RARITIES).map(([k, r]) => `<span class="rarity-pill" style="--c:${r.edge}">${r.label}<i>${r.weight}%</i></span>`).join('');
    const weather = Object.entries(WEATHERS).map(([n, w]) => `<span class="rarity-pill" style="--c:${w.color}">${w.icon} ${n}</span>`).join('');
    const skills = Object.entries(SKILLS).map(([n, s]) => `<div class="codex-row"><b>${s.icon} ${n}</b><span>${s.blurb}</span></div>`).join('');
    const stages = STAGES.map((s) => `<span class="rarity-pill" style="--c:#bfa8ff">${s.name} · ${s.xp}xp</span>`).join('');
    const curr = CURRENCIES.map((c) => `<span class="rarity-pill" style="--c:${c.color}">${c.icon} ${c.name}</span>`).join('');
    const elements = Object.entries(ELEMENTS)
      .map(([id, e]) => `<div class="codex-row" style="--c:${e.color}"><b>${e.name}</b><span>beats ${e.strong.map((n) => ELEMENTS[n]?.name || n).join(', ')} · loses to ${e.weak.map((n) => ELEMENTS[n]?.name || n).join(', ')}</span></div>`)
      .join('');
    this.el.panelBody.innerHTML = `
      <h4 class="codex-h">Elements</h4><div class="codex-grid">${elements}</div>
      <h4 class="codex-h">Puffle types</h4><div class="codex-grid">${types}</div>
      <h4 class="codex-h">Rarities</h4><div class="codex-pills">${rarities}</div>
      <h4 class="codex-h">Weather</h4><div class="codex-pills">${weather}</div>
      <h4 class="codex-h">Evolution</h4><div class="codex-pills">${stages}</div>
      <h4 class="codex-h">Skills</h4><div class="codex-grid">${skills}</div>
      <h4 class="codex-h">Collectibles</h4><div class="codex-pills">${curr}</div>`;
  }

  /* ── companion team ───────────────────────────────────────── */

  renderPets(d) {
    const team = d.team || [];
    const slots = Array.from({ length: 5 }, (_, i) => {
      const id = team[i];
      if (!id) return `<div class="pet-slot empty"><span>+</span><small>empty</small></div>`;
      const s = getSpecies(id);
      const stage = stageForXp(this.save.petXp(id));
      return `<div class="pet-slot" style="--edge:${RARITIES[s.rarity].edge}">
        <div class="pf-slot">${avatarMarkup(s)}</div>
        <b>${stage.name}</b>
        <small>${this.save.petXp(id)} xp</small>
        <button class="cta ghost mini" data-team="${id}">REMOVE</button>
      </div>`;
    }).join('');
    const owned = d.species.slice(0, 60).map((id) => {
      const s = getSpecies(id);
      const inTeam = team.includes(id);
      return `<button class="chip-btn ${inTeam ? 'on' : ''}" data-team="${id}">${s.name}</button>`;
    }).join('');
    const elements = new Set(team.map((id) => getSpecies(id).element));
    const synergy = ['lava', 'frost', 'crystal'].every((element) => elements.has(element))
      ? 'Prismatic Rush: +25% coins'
      : elements.size >= 3
        ? 'Elemental Mix: +10% coins'
        : 'Bring three different elements to earn a +10% coin bonus.';
    this.el.panelBody.innerHTML = `<div class="pet-slots">${slots}</div>
      <div class="sheet-note">5 active companions fight alongside you · they orbit, boost pickups and evolve as they travel. Each companion adds 6% coins. ${synergy}</div>
      <h4 class="codex-h">Reserve</h4>
      <div class="filter-row">${owned}</div>`;
  }

  renderHatchery(d) {
    const tiers = [
      { id: 'common', label: tr(d.language, 'commonEgg'), color: '#80c997', pool: tr(d.language, 'commonPool') },
      { id: 'rare', label: tr(d.language, 'rareEgg'), color: '#66b8ed', pool: tr(d.language, 'rarePool') },
      { id: 'epic', label: tr(d.language, 'epicEgg'), color: '#a47ae8', pool: tr(d.language, 'epicPool') },
      { id: 'legendary', label: tr(d.language, 'legendaryEgg'), color: '#edaf36', pool: tr(d.language, 'legendaryPool') },
      { id: 'cosmos', label: 'Cosmos Bloodline Egg', color: '#a98be8', pool: 'Guaranteed hatch from 1,000,000 generated Puffle bloodlines' },
    ];
    const total = Object.values(d.eggs || {}).reduce((sum, count) => sum + count, 0);
    this.el.panelBody.innerHTML = `<div class="sheet-note">${tr(d.language, 'runEggHint')} ${formatCopy(d.language, 'eggReadyCount', { n: total })}. Every egg can also hatch a unique playable Puffle from one of 1,000,000 stable bloodlines.</div>
      <div class="egg-grid">${tiers.map((egg) => {
        const count = d.eggs?.[egg.id] || 0;
        return `<div class="egg-card" style="--egg:${egg.color}">
          <div class="egg-art egg-tier-art tier-${egg.id}" aria-hidden="true"><span>${egg.id === 'cosmos' ? '✧' : egg.id === 'common' ? '✿' : egg.id === 'rare' ? '✦' : egg.id === 'epic' ? '◆' : '♛'}</span></div>
          <span class="rarity">${egg.label}</span>
          <div class="name">${count} ready</div>
          <div class="blurb">${egg.pool}</div>
          <button class="cta ${count ? 'owned' : 'locked-btn'}" data-hatch="${egg.id}" ${count ? '' : 'disabled'}>${tr(d.language, 'hatchEgg')}</button>
        </div>`;
      }).join('')}</div>
      <h4 class="codex-h">${tr(d.language, 'allEggs')}</h4>
      <div class="egg-grid">${EGGS.map((egg) => `<div class="egg-card" style="--egg:${egg.colour};--shell:${egg.shell};--spot:${egg.spot}">
          <div class="egg-art egg-shell" data-pat="${egg.pattern}" aria-hidden="true"></div>
          <span class="rarity">${egg.rarity} · ${egg.realm}</span>
          <div class="name">${egg.name}</div>
          <div class="blurb">${(TYPE_BY_ID[egg.type] || {}).name || egg.type} · ${egg.pattern} fur</div>
          <div class="egg-genome" aria-label="Inherited scientific traits">
            <span><b>${tr(d.language, 'eggTraitShell')}</b> ${egg.genome?.genes?.shell || tr(d.language, 'eggTraitUnknown')}</span>
            <span><b>${tr(d.language, 'eggTraitCore')}</b> ${egg.genome?.genes?.core || tr(d.language, 'eggTraitUnknown')}</span>
            <span><b>${tr(d.language, 'eggTraitRoll')}</b> ${egg.genome?.genes?.locomotion || tr(d.language, 'eggTraitUnknown')}</span>
            <span><b>${tr(d.language, 'eggTraitPigment')}</b> ${egg.genome?.genes?.pigment || tr(d.language, 'eggTraitUnknown')}</span>
            <span><b>${tr(d.language, 'eggTraitMutation')}</b> ${egg.genome?.genes?.mutation || tr(d.language, 'eggTraitUnknown')}</span>
          </div>
        </div>`).join('')}</div>`;
  }

  renderHabitats(d) {
    const level = Math.min(HABITAT_UPGRADES.length - 1, d.habitatLevel || 0);
    const current = HABITAT_UPGRADES[level];
    const next = HABITAT_UPGRADES[level + 1];
    const decorations = ['🌱', '🏡', '💎', '☁️', '✨', '🌈'];
    const canUpgrade = next &&
      this.save.canAfford(next.coins, 'coins') &&
      this.save.canAfford(next.blossoms, 'blossoms');
    const nameOf = (id) => SPECIES.find((s) => s.id === id)?.name || id;
    const view = ['outside', 'village'].includes(this.homeView) ? this.homeView : 'inside';
    const allOwned = (d.species || [])
      .map((id) => SPECIES.find((s) => s.id === id))
      .filter(Boolean);
    const villagers = (d.species || [])
      .filter((id) => !id.startsWith('special.'))
      .slice(0, 5)
      .map((id) => SPECIES.find((s) => s.id === id))
      .filter(Boolean);
    const couple = d.couple || null;
    const couplePuffles = couple
      ? [couple.a, couple.b].map((id) => SPECIES.find((s) => s.id === id)).filter(Boolean)
      : [];
    // With no couple yet, show two of the player's own Puffles at home.
    const homePuffles = couplePuffles.length
      ? couplePuffles
      : (villagers.length ? villagers.slice(0, 2) : allOwned.slice(0, 2));
    const furniture = this.save.furnitureState();
    const furnDraft = this.furnDraft || null;
    const furnitureShop = FURNITURE.map((item) => {
      const owned = furniture.owned.includes(item.id);
      const affordable = this.save.canAfford(item.price, 'coins');
      const action = owned
        ? `<button class="chip-btn ${furnDraft === item.id ? 'on' : ''}" data-furn-select="${item.id}">${furnDraft === item.id ? 'Chosen · tap a spot' : 'Place'}</button>`
        : `<button class="cta ${affordable ? 'owned' : 'locked-btn'}" data-furn-buy="${item.id}" ${affordable ? '' : 'disabled'}>BUY · ${item.price} COINS</button>`;
      return `<div class="furn-card"><b>${item.name}</b><small>${owned ? 'Owned' : item.blurb}</small>${action}</div>`;
    }).join('');
    const furnitureSpots = FURNITURE_SLOTS.map((spot, i) => {
      const piece = furniture.placed[i];
      const label = piece ? furnitureById(piece)?.name || piece : 'Empty';
      return `<button class="chip-btn ${piece ? 'on' : ''}" data-furn-slot="${i}">${spot.label} · ${label}</button>`;
    }).join('');
    const draft = this.coupleDraft || [];
    const coupleLabel = couple ? `${nameOf(couple.a)} &amp; ${nameOf(couple.b)}` : 'No couple yet';
    const pickers = (d.species || [])
      .filter((id) => !id.startsWith('special.'))
      .map((id) => `<button class="chip-btn ${draft.includes(id) ? 'on' : ''}" data-couple-pick="${id}">${nameOf(id)}</button>`)
      .join('');
    this.el.panelBody.innerHTML = `<div class="filter-row">
        <button class="chip-btn ${view === 'inside' ? 'on' : ''}" data-home-view="inside">Inside</button>
        <button class="chip-btn ${view === 'outside' ? 'on' : ''}" data-home-view="outside">Outside</button>
        <button class="chip-btn ${view === 'village' ? 'on' : ''}" data-home-view="village">Hollow village</button>
      </div>
      <div class="home-room" data-home-room></div>
      <div class="sheet-note">Drag the view to turn it. Your home sits inside the hollow tree, and the village shows every home.</div>
      <div class="habitat-card" style="--habitat-level:${level}">
        <div class="habitat-art" aria-hidden="true">${decorations[level]}</div>
        <div class="habitat-label">YOUR PUFFLE HOME · LEVEL ${level}</div>
        <h3>${current.name}</h3>
        <p>${next ? 'Grow your clearing into a brighter home for every Puffle.' : 'Your Puffle village is fully grown!'}</p>
        <div class="habitat-perks">
          <span>+${level * 3}% run coins</span>
          <span>+${Math.round(level * 3.5)}% egg rarity boost</span>
        </div>
        <div class="habitat-progress"><i style="width:${(level / (HABITAT_UPGRADES.length - 1)) * 100}%"></i></div>
        ${next
          ? `<button class="cta ${canUpgrade ? 'owned' : 'locked-btn'}" data-habitat-upgrade ${canUpgrade ? '' : 'disabled'}>BUILD ${next.name.toUpperCase()} · ${next.coins} COINS · ${next.blossoms} BLOSSOMS</button>`
          : '<div class="sheet-note">Every habitat has been restored. Your team earns the full home bonus.</div>'}
      </div>
      <div class="sheet-title" style="margin:14px 0 6px">Your couple · ${coupleLabel}</div>
      <div class="sheet-note">Pick two Puffles from your collection, then pair them.</div>
      <div class="filter-row">${pickers}</div>
      <div class="filter-row">
        <button class="cta ${draft.length === 2 ? 'owned' : 'locked-btn'}" data-couple-set ${draft.length === 2 ? '' : 'disabled'}>PAIR THESE TWO</button>
        ${couple ? '<button class="chip-btn" data-couple-clear>Part ways</button>' : ''}
      </div>
      <h4 class="codex-h">Furniture</h4>
      <div class="sheet-note">Buy furniture with coins. Choose a piece, then tap a spot in the room to place it. Tap a filled spot with nothing chosen to clear it.</div>
      <div class="furn-grid">${furnitureShop}</div>
      <div class="filter-row">${furnitureSpots}</div>
      ${furnDraft ? '<div class="filter-row"><button class="chip-btn" data-furn-cancel>Stop placing</button></div>' : ''}
      <div class="sheet-note">Each home upgrade permanently boosts run coin rewards and improves the chance that found eggs hatch into a higher rarity.</div>`;
    const room = this.el.panelBody.querySelector('[data-home-room]');
    this.handlers.mountHome?.(room, {
      puffles: homePuffles,
      villagers,
      level,
      view,
      furniture: furniture.placed,
    });
  }

  setMissions() {
    if (['missions', 'weekly'].includes(this.activeTab) && !this.el.panel.classList.contains('hidden')) this.renderPanel();
    this.renderPauseMissions();
  }

  renderPauseMissions() {
    if (!this.save) return;
    const lang = normalizeLanguage(this.save.d.language);
    const list = this.save.d.missions || [];
    this.el.pauseMissions.innerHTML = `<div class="pause-mission-title">${tr(lang, 'pauseProgress')}</div>` + list
      .map(
        (m) =>
          `<div class="row"><span>${m.done ? '✓ ' : ''}${missionCopy(lang, m.type, m.target)}</span><b>${Math.min(m.progress, m.target)}/${m.target}</b></div>`
      )
      .join('');
  }

  /* ── HUD ──────────────────────────────────────────────────── */

  resetCounters() {
    this.last = { ...this.last, score: -1, dist: -1, mult: -1, coins: -1, gems: -1, blossoms: -1, board: '', fever: -1, feverOn: null };
    this.powerEls.clear();
    this.el.powers.innerHTML = '';
  }

  setHud(v) {
    const lang = normalizeLanguage(this.save?.d?.language);
    if (v.stage !== undefined) this.el.stageLabel.textContent = `${tr(lang, 'hudLevel')} ${v.stage}`;
    if (v.stageName !== undefined) this.el.stageName.textContent = v.stageName;
    // The stage's own name, left of the realm name in the head row.
    if (this.el.stageTag) {
      const stage = PLAN_STAGES.find((s) => s.n === v.planStage);
      this.el.stageTag.textContent = stage
        ? `${tr(lang, 'hudStage')} ${stage.n} · ${stage.name.toUpperCase()}`
        : '';
      this.el.stageTag.hidden = !stage;
    }
    if (v.floorName !== undefined && this.el.stageFloor) {
      const pretty = String(v.floorName).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      this.el.stageFloor.textContent = pretty ? `${tr(lang, 'hudFloor')} · ${pretty.toUpperCase()}` : '';
    }
    if (v.portalDist !== undefined) this.el.stageDistance.textContent = `${tr(lang, 'hudPortal')} · ${v.portalDist} M`;
    if (v.stageProgress !== undefined) {
      const progress = Math.round(Math.max(0, Math.min(1, v.stageProgress)) * 100);
      this.el.stageFill.style.transform = `scaleX(${progress / 100})`;
      this.el.stageTrack.setAttribute('aria-valuenow', String(progress));
    }
    if (v.score !== this.last.score) {
      this.last.score = v.score;
      this.el.score.textContent = String(v.score);
      replayHudAnimation(this.el.score, 'score-pop');
    }
    if (v.dist !== this.last.dist) {
      this.last.dist = v.dist;
      this.el.dist.textContent = String(v.dist);
    }
    // Speed builds as the run goes on, and a dash lifts it further. The HUD
    // shows it in steps so the number does not flicker every frame.
    if (v.speed !== undefined) {
      const shown = Math.round((v.speed || 0) * 2) / 2;
      if (shown !== this.last.speed) {
        this.last.speed = shown;
        this.el.speedVal.textContent = `${shown.toFixed(1)} m/s`;
      }
    }
    if (v.coins !== this.last.coins) {
      this.last.coins = v.coins;
      this.el.hudCoins.textContent = String(v.coins);
      replayHudAnimation(this.el.hudCoins, 'wallet-pop');
    }
    if (v.gems !== undefined && v.gems !== this.last.gems) {
      this.last.gems = v.gems;
      if (this.el.hudGems) {
        this.el.hudGems.textContent = String(v.gems);
        replayHudAnimation(this.el.hudGems, 'wallet-pop');
      }
    }
    // Holo Fever: one bar under the level bar, with the live combo beside it.
    if (v.fever !== undefined && this.el.feverFill) {
      const pct = Math.round(Math.max(0, Math.min(1, v.fever)) * 100);
      if (pct !== this.last.fever) {
        this.last.fever = pct;
        this.el.feverFill.style.transform = `scaleX(${pct / 100})`;
        this.el.feverTrack?.setAttribute('aria-valuenow', String(pct));
      }
      if (v.feverOn !== this.last.feverOn) {
        this.last.feverOn = v.feverOn;
        this.el.feverFill.parentElement.classList.toggle('on', !!v.feverOn);
        this.el.feverLabel.textContent = v.feverOn ? `✨ ${tr(lang, 'hudFever')}! ✨` : tr(lang, 'hudFever');
      }
    }
    if (this.el.hudCombo && v.mult !== undefined && v.mult !== this.last.combo) {
      this.last.combo = v.mult;
      this.el.hudCombo.textContent = `${v.mult}x ${tr(lang, 'hudCombo')}`;
      replayHudAnimation(this.el.hudCombo, 'combo-pop');
    }
    if (v.blossoms !== this.last.blossoms) {
      this.last.blossoms = v.blossoms;
      this.el.hudBlossoms.textContent = String(v.blossoms);
      replayHudAnimation(this.el.hudBlossoms, 'wallet-pop');
    }
    if (v.mult !== this.last.mult) {
      this.last.mult = v.mult;
      this.el.mult.textContent = `x${v.mult}`;
      replayHudAnimation(this.el.mult, 'mult-pop');
      if (v.mult > 1) {
        this.el.mult.classList.add('up');
        setTimeout(() => this.el.mult.classList.remove('up'), 180);
      }
    }
    if (v.board && v.board !== this.last.board) {
      this.last.board = v.board;
      this.el.btnBoard.classList.toggle('used', v.board === 'used');
      this.el.btnBoard.classList.toggle('using', v.board === 'active');
    }
    if (v.ability) this.handlers.abilityState?.(v.ability, v.abilityCd || 0);
    if (v.powers) this.setPowers(v.powers);
  }

  setPowers(power) {
    for (const [kind, value] of Object.entries(power)) {
      if (!POWERUPS[kind] || kind === 'berry') continue;
      let node = this.powerEls.get(kind);
      if (value <= 0) {
        if (node) {
          node.remove();
          this.powerEls.delete(kind);
        }
        continue;
      }
      if (!node) {
        const def = POWERUPS[kind];
        node = document.createElement('div');
        node.className = 'power';
        node.style.setProperty('--c', def.color);
        const powerLabel = tr(normalizeLanguage(this.save?.d?.language), `power${kind.charAt(0).toUpperCase()}${kind.slice(1)}`);
        node.innerHTML = `<span class="pip">${def.icon}</span><span>${powerLabel === `power${kind.charAt(0).toUpperCase()}${kind.slice(1)}` ? (def.name.split(' ')[1] || def.name) : powerLabel}</span><span class="bar"><i></i></span>`;
        this.el.powers.appendChild(node);
        this.powerEls.set(kind, node);
      }
      const bar = node.querySelector('.bar i');
      bar.style.width = `${Math.max(0, Math.min(1, value / POWERUPS[kind].duration)) * 100}%`;
    }
  }

  /** The live multipliers, up while the launcher flight is in the air. */
  showRide({ name, miles, airCoin, airGem }) {
    const el = this.el.rideBadge;
    if (!el) return;
    this.el.rideName.textContent = name || 'LAUNCHER';
    const cols = el.querySelectorAll('.ride-mult');
    if (cols[0]) cols[0].innerHTML = `<b>×${miles || 1}</b> DIST`;
    if (cols[1]) cols[1].innerHTML = `<b>×${airCoin || 1}</b> COINS`;
    if (cols[2]) cols[2].innerHTML = `<b>×${airGem || 1}</b> GEMS`;
    el.classList.remove('hidden');
  }

  hideRide() {
    const el = this.el.rideBadge;
    if (el) el.classList.add('hidden');
  }

  /** The launcher flight's totals on the HUD: distance, coins and gems. */
  showFlight({ name, distance, coins, gems }) {
    const el = this.el.flightCard;
    if (!el) return;
    this.el.flightKind.textContent = name || 'LAUNCHER';
    this.el.flightDist.textContent = `+${Math.max(0, Math.round(distance))} m`;
    this.el.flightCoins.textContent = `+${Math.max(0, coins)}`;
    this.el.flightGems.textContent = `+${Math.max(0, gems)}`;
    el.classList.remove('hidden');
    void el.offsetWidth;
    el.classList.add('in');
    clearTimeout(this.flightT);
    this.flightT = setTimeout(() => {
      el.classList.remove('in');
      this.flightT = setTimeout(() => el.classList.add('hidden'), 340);
    }, 2800);
  }

  toast(text, tone = '') {
    const t = this.el.toast;
    t.textContent = runtimeCopy(this.save?.d?.language, text);
    t.className = `toast ${tone}`;
    void t.offsetWidth;
    t.classList.add('show');
  }

  flashDamage() {
    this.flash.style.opacity = '1';
    setTimeout(() => {
      this.flash.style.opacity = '0';
    }, 130);
  }

  /** Kills the level banner straight away, so it can never sit on the results. */
  clearRealmShift() {
    const el = document.getElementById('realmShift');
    if (!el) return;
    clearTimeout(this.realmT);
    el.classList.remove('in');
    el.classList.add('hidden');
  }

  /* ── results ──────────────────────────────────────────────── */

  showOver({ distance, blossoms, coins, score, gates, newBest, best, bestScore, bankCoins, revive, keys, deathReason, level, levelName }) {
    this.clearRealmShift();
    const finished = deathReason === 'finish';
    const lang = normalizeLanguage(this.save?.d?.language);
    this.el.overTitle.textContent = tr(lang, finished ? 'resultFinish' : 'resultOver');
    const fell = tr(lang, deathReason === 'hotchocolate' ? 'resultMelt' : 'resultFall');
    this.el.overSub.textContent = finished
      ? newBest ? tr(lang, 'resultNewBest') : tr(lang, 'resultWin')
      : deathReason === 'fall' || deathReason === 'hotchocolate'
        ? newBest ? `${fell} · ${tr(lang, 'resultNewBest').split('· ').pop()}` : `${fell}`
        : newBest ? `${tr(lang, 'resultHit')} · ${tr(lang, 'resultNewBest').split('· ').pop()}` : tr(lang, 'resultHit');
    this.el.rDist.textContent = `${distance} m`;
    this.el.rBlossoms.textContent = String(blossoms);
    this.el.rCoins.textContent = String(coins);
    this.el.rScore.textContent = String(score);
    // Records: the run's score against the best score, then the bank total.
    if (this.el.rBestScore) {
      this.el.rBestScore.textContent = String(Math.max(bestScore || 0, score || 0));
      this.el.rBestScore.classList.toggle('up', !!newBest || (score || 0) > (bestScore || 0));
    }
    if (this.el.rBest) this.el.rBest.textContent = `${Math.max(best || 0, distance || 0)} m`;
    if (this.el.rBank) this.el.rBank.textContent = String(bankCoins ?? coins ?? 0);
    // The results name the one level the run ended on, never a list.
    const gateCount = `${gates} ${tr(lang, 'resultPassed')}`;
    this.el.gateLine.textContent = level
      ? `LEVEL ${level} · ${String(levelName || '').toUpperCase()} · ${gateCount}`
      : gateCount;
    this.el.btnRevive.classList.toggle('hidden', !revive || finished);
    this.el.reviveKeys.textContent = String(keys || 1);
    this.showLayer(this.el.over);
  }
}
