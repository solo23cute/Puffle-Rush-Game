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
} from './catalog.js';
import { currentSeason, HABITAT_UPGRADES, realmUnlockPrice } from './save.js';
import { PLAN_COURSES } from './levels.js';
import { ACHIEVEMENTS, achievementTier } from './achievements.js';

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
      loading: $('loading'),
      score: $('score'),
      dist: $('dist'),
      stageLabel: $('stageLabel'),
      stageName: $('stageName'),
      stageFloor: $('stageFloor'),
      stageDistance: $('stageDistance'),
      stageTrack: $('stageFill')?.parentElement,
      stageFill: $('stageFill'),
      mult: $('mult'),
      hudCoins: $('hudCoins'),
      hudBlossoms: $('hudBlossoms'),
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
      collectLine: $('collectLine'),
      bestScore: $('bestScore'),
      btnGift: $('btnGift'),
      btnSeason: $('btnSeason'),
      btnTod: $('btnTod'),
      btnPlinko: $('btnPlinko'),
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
      gateLine: $('gateLine'),
      btnRevive: $('btnRevive'),
      reviveKeys: $('reviveKeys'),
      btnPlay: $('btnPlay'),
      btnAgain: $('btnAgain'),
      btnHome: $('btnHome'),
      btnResume: $('btnResume'),
      btnQuit: $('btnQuit'),
      btnJump: $('btnJump'),
      btnSlide: $('btnSlide'),
      btnBoard: $('btnBoard'),
      btnLeft: $('btnLeft'),
      btnRight: $('btnRight'),
      panelClose: $('panelClose'),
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

    this.handlers = {};
    this.save = null;
    this.activeTab = 'characters';
    this.powerEls = new Map();
    this.last = {};
    this.el.charPlate.onclick = () => this.handlers.featured?.(this.featuredSpecies?.id);
    this.el.btnPlay.onclick = () => this.handlers.play?.();
    this.el.btnAgain.onclick = () => this.handlers.again?.();
    this.el.btnHome.onclick = () => this.handlers.home?.();
    this.el.btnResume.onclick = () => this.handlers.resume?.();
    this.el.btnQuit.onclick = () => this.handlers.quit?.();
    this.el.btnRevive.onclick = () => this.handlers.revive?.();
    this.el.btnGift.onclick = () => this.handlers.gift?.();
    this.el.btnSeason.onclick = () => this.handlers.season?.();
    this.el.btnTod.onclick = () => this.handlers.tod?.();
    this.el.btnPlinko.onclick = () => this.openPlinko();
    this.el.btnPausePlinko.onclick = () => this.openPlinko();
    this.el.btnPauseIcon.onclick = () => this.handlers.pause?.();
    this.el.btnKeepRunning.onclick = () => this.handlers.keepRunning?.();
    this.el.btnQuitYes.onclick = () => this.handlers.quitYes?.();
    this.el.plinkoClose.onclick = () => this.closePlinko();
    this.el.plinkoDrop.onclick = () => this.handlers.plinko?.();
    this.el.plinkoPegs.innerHTML = Array.from({ length: 7 }, (_, row) => {
      const count = row + 4;
      return `<div class="plinko-peg-row">${Array.from({ length: count }, () => '<i></i>').join('')}</div>`;
    }).join('');
    this.el.panelClose.onclick = () => this.handlers.closePanel?.();

    for (const btn of document.querySelectorAll('[data-panel]')) {
      btn.onclick = () => this.handlers.openPanel?.(btn.dataset.panel);
    }
    for (const btn of this.el.panelTabs.querySelectorAll('[data-tab]')) {
      btn.onclick = () => this.showTab(btn.dataset.tab);
    }
    this.filter = { type: 'all', owned: false, set: 'all' };
    this.limit = 60;
    this.detail = null;

    this.el.panelBody.addEventListener('click', (e) => {
      if (e.target.closest('[data-plinko-open]')) {
        this.openPlinko();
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
      const hatch = e.target.closest('[data-hatch]');
      if (hatch) {
        this.handlers.hatchEgg?.(hatch.dataset.hatch);
        this.renderPanel();
        return;
      }
      if (e.target.closest('[data-habitat-upgrade]')) {
        this.handlers.upgradeHabitat?.();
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
      const card = e.target.closest('[data-detail]');
      if (card) {
        this.detail = card.dataset.detail;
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
      const themePick = e.target.closest('[data-ui-theme]');
      if (themePick) {
        this.handlers.uiTheme?.(themePick.dataset.uiTheme);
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
      const courseMode = e.target.closest('[data-course-mode]');
      if (courseMode) {
        this.handlers.courseMode?.(courseMode.dataset.courseMode);
        this.renderPanel();
      }
    });
    this.el.panelBody.addEventListener('input', (e) => {
      const slider = e.target.closest('[data-follow-speed]');
      if (!slider) return;
      const value = Number(slider.value);
      this.handlers.followSpeed?.(value);
      const readout = this.el.panelBody.querySelector('[data-follow-speed-value]');
      if (readout) readout.textContent = String(value);
    });

    this.el.btnJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.jump?.();
      this.handlers.jumpHold?.(true);
    });
    const releaseJump = () => this.handlers.jumpHold?.(false);
    this.el.btnJump.addEventListener('pointerup', releaseJump);
    this.el.btnJump.addEventListener('pointercancel', releaseJump);
    this.el.btnJump.addEventListener('pointerleave', releaseJump);
    this.el.btnSlide.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.slide?.();
    });
    this.el.btnBoard.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.board?.();
    });

    const hold = (el, dir) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.classList.add('on');
        this.handlers[dir]?.(true);
      });
      const release = () => {
        el.classList.remove('on');
        this.handlers[dir]?.(false);
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
      el.addEventListener('blur', release);
    };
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
    this.showLayer(this.el.plinko);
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

  hideLoading() {
    this.hideLayer(this.el.loading);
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
    this.el.titleAvatar.innerHTML = avatarMarkup(featured);
    this.el.charName.textContent = featured.name;
    this.el.charRarity.textContent = this.save.owns('species', featured.id)
      ? (featured.id === s.id ? 'EQUIPPED · TAP TO EQUIP' : 'OWNED · TAP TO EQUIP')
      : `FEATURED PUFFLE · ${PRICE_LABEL(featured)}`;
    this.el.btnGift.classList.toggle('gone', !state.gift);
    if (this.el.btnTod) {
      const tod = this.save ? (this.save.d.timeOfDay || 'day') : 'day';
      this.el.btnTod.textContent = tod.toUpperCase();
    }
    this.el.btnSeason.classList.toggle('hidden', !state.season);
    if (state.season) {
      const season = this.save ? currentSeason() : null;
      if (season) this.el.btnSeason.textContent = `${season.emoji} ${season.name.toUpperCase()}`;
    }
    this.setBest(state.best, state.bestScore);
    if (this.el.collectLine) {
      const c = this.save.completion();
      this.el.collectLine.textContent = `COLLECTION ${c.pct}% · ${c.counts.rollos}/${c.counts.rollosTotal} PUFFLES · ${c.counts.specials} SPECIALS`;
    }
    this.refreshWallet(this.save.d);
    this.showLayer(this.el.title);
  }

  /* ── panel ────────────────────────────────────────────────── */

  openPanel(tab = 'characters') {
    this.showTab(tab);
    this.showLayer(this.el.panel);
    this.handlers.panelOpened?.();
  }

  closePanel() {
    this.hideLayer(this.el.panel);
  }

  showTab(tab) {
    this.activeTab = tab;
    for (const btn of this.el.panelTabs.querySelectorAll('[data-tab]')) {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    }
    const titles = {
      characters: 'Puffle Collection',
      hatchery: 'Puffle Hatchery',
      habitats: 'Sprite Hollow',
      variants: 'Variant Gallery',
      realms: 'Level Select',
      skies: 'Sky Gallery',
      codex: 'Collection Codex',
      pets: 'Companion Team',
      trails: 'Trail Gallery',
      boards: 'Puffle Shop',
      floors: 'Level Floors',
      shop: 'Hollow Shop',
      missions: 'Daily Missions',
      weekly: 'Weekly Challenges',
      leaderboard: 'Leaderboard',
      achievements: 'Achievement Gallery',
      profile: 'Player Profile',
    };
    this.el.sheetTitle.textContent = titles[tab] || 'The Hollow';
    this.renderPanel();
    this.el.panelBody.scrollTop = 0;
  }

  /** Hollow Shop: keys for reviving, plus gems and crystals for coins. */
  renderShop(d) {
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
    // Fur skins: the long-coat Puffles, sold for gems.
    const furSkins = SPECIES.filter((s) => s.furSkin);
    const furCards = furSkins.map((s) => {
      const owned = this.save.owns('species', s.id);
      const canBuy = this.save.canAfford(s.price, s.currency);
      return `<div class="card ${owned ? '' : 'locked'}" style="--edge:#ff9ed8;--tint:#ffe6f6">
        <span class="rarity" style="color:#c04a8a">FUR SKIN</span>
        <div class="pf-slot">${avatarMarkup(s)}</div>
        <div class="name">${s.name}</div>
        <div class="blurb">${s.blurb}</div>
        ${owned
          ? '<button class="cta owned" disabled>OWNED</button>'
          : `<button class="cta${canBuy ? '' : ' locked-btn'}" data-buy="species:${s.id}">${s.price} GEMS</button>`}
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
      body.innerHTML = `<div class="grid">${TRAILS.map((t) => {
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
          <span class="rarity" style="color:#c2457e">Trail</span>
          <div class="swatch" style="background:linear-gradient(135deg,#2a1838,#5b3b72)">${dots}</div>
          <div class="name">${t.name}</div>
          <div class="blurb">Leaves a ribbon of ${t.name.toLowerCase()} behind you.</div>
          ${cta}
        </div>`;
      }).join('')}</div>`;
      return;
    }

    if (this.activeTab === 'boards') {
      body.innerHTML = `<div class="grid">${BOARDS.map((b) => {
        const owned = d.boards.includes(b.id);
        const selected = d.selectedBoard === b.id;
        const canBuy = this.save.canAfford(b.price, b.currency);
        let cta = '';
        if (selected) cta = `<button class="cta select" disabled>SELECTED</button>`;
        else if (owned) cta = `<button class="cta owned" data-buy="board:${b.id}">SELECT</button>`;
        else cta = `<button class="cta locked-btn" data-buy="board:${b.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(b)}</button>`;
        return `<div class="card ${owned ? '' : 'locked'} ${selected ? 'selected' : ''}" style="--edge:#c6a8ff;--tint:#f0e6ff">
          <span class="rarity" style="color:#7a52c9">Board</span>
          <div class="board-preview" style="background:linear-gradient(180deg,${b.deck},${b.rim});box-shadow:0 0 12px ${b.glow}"></div>
          <div class="name">${b.name}</div>
          <div class="blurb">Ride 12 s and shrug off one crash.</div>
          ${cta}
        </div>`;
      }).join('')}</div>`;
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
      const missions = weekly ? d.weeklyMissions || [] : d.missions || [];
      body.innerHTML =
        missions
        .map((m) => {
          const pct = Math.min(100, (m.progress / m.target) * 100);
          const rewardNames = {
            coins: 'stars',
            blossoms: 'crystals',
            keys: 'tokens',
            shards: 'shards',
            dust: 'dust',
            boosters: 'boosters',
          };
          const reward = Object.entries(m.reward)
            .filter(([, amount]) => amount > 0)
            .map(([currency, amount]) => `${amount} ${rewardNames[currency] || currency}`)
            .join(' + ');
          return `<div class="mission ${m.done ? 'done' : ''}">
            <div class="m-icon">${m.done ? '✓' : '✦'}</div>
            <div class="m-body">
              <div class="m-label">${m.label}</div>
              <div class="m-bar"><i style="width:${pct}%"></i></div>
            </div>
            <div class="m-reward">${m.done ? 'CLAIMED' : reward}</div>
          </div>`;
        })
        .join('') +
      `<div class="sheet-note">${weekly ? 'Weekly challenges refresh every Monday. Rewards land as soon as you finish.' : `Daily missions refresh every day. Login streak: ${d.giftStreak || 0} day${d.giftStreak === 1 ? '' : 's'}. Rewards land as soon as you finish.`}</div>`;
      return;
    }

    if (this.activeTab === 'leaderboard') {
      const boards = d.leaderboards || [];
      var html = '<div class="leaderboard">';
      if (boards.length === 0) {
        html += '<div class="sheet-note">No runs recorded yet. Play a run to claim a spot!</div>';
      }
      for (var i = 0; i < boards.length; i++) {
        var r = boards[i];
        var species = getSpecies(r.species);
        var medal = i < 3 ? ['1st', '2nd', '3rd'][i] : ('#' + (i + 1));
        html += '<div class="lb-row ' + (i < 3 ? 'top' : '') + '">' +
          '<span class="lb-rank">' + medal + '</span>' +
          '<span class="lb-name">' + species.name + '</span>' +
          '<span class="lb-stat"><b>' + r.distance + '</b> m</span>' +
          '<span class="lb-stat"><b>' + r.score + '</b> pts</span>' +
          '</div>';
      }
      html += '</div>';
      html += '<div class="sheet-note">Top 10 runs by distance. New runs are recorded automatically.</div>';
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
            '<div class="ach-tier">' + (tier >= 0 ? ach.tiers[tier].label : 'Locked') + '</div>' +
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
      ['Highest Score', Math.max(d.bestScore || 0, d.best || 0).toLocaleString()],
      ['Total Stars Collected', (d.totalCoins || d.coins || 0).toLocaleString()],
      ['Total Runs', (d.runs || 0).toLocaleString()],
      ['Total Time Played', formatPlayTime(d.timePlayed)],
      ['Total Distance', `${Math.floor(d.totalDistance || 0).toLocaleString()} m`],
      ['Puffles Collected', `${c.counts.rollos} / ${c.counts.rollosTotal}`],
      ['Variants Collected', String(c.counts.variants)],
      ['Special Variants', `${c.counts.specials} / ${c.counts.specialsTotal}`],
      ['Trails Unlocked', `${c.counts.trails} / ${c.counts.trailsTotal}`],
      ['Biomes Discovered', `${c.counts.realms} / ${c.counts.realmsTotal}`],
      ['Achievements Earned', `${c.counts.tiers} / ${c.counts.tiersTotal}`],
      ['Level Badges', `${this.save.badgeCount()} / ${BIOMES.length}`],
    ];
    const statHtml = rows.map(([k, v]) => `<div class="profile-row"><span>${k}</span><b>${v}</b></div>`).join('');
    const groupRows = [
      ['Puffles', c.groups.rollos],
      ['Variants', c.groups.variants],
      ['Specials', c.groups.specials],
      ['Trails', c.groups.trails],
      ['Biomes', c.groups.realms],
      ['Achievements', c.groups.achievements],
    ].map(([k, v]) => `<div class="profile-group"><span>${k}</span><i><em style="width:${Math.round(v * 100)}%"></em></i><b>${Math.round(v * 100)}%</b></div>`).join('');
    const modes = [
      ['drag', 'Follow', 'Your Puffle glides to your finger'],
      ['arrows', 'Arrows', 'On-screen left / right buttons'],
      ['tilt', 'Tilt', 'Tilt your phone to steer'],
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
        <div class="variant-info"><b>${sp.name}</b><span>${RARITIES[sp.rarity].label} · ${has ? 'COLLECTED' : s.outOfTime ? `OUT OF TIME · ${s.price} CRYSTALS` : 'PLINKO REWARD'}</span></div>
        <span class="variant-state">${has ? '✓' : '?'}</span>
      </div>`;
    }).join('');
    const types = TYPES.map((t) => {
      const total = Object.keys(RARITIES).length * (SHINIES.length + 1);
      const have = d.species.filter((id) => id.startsWith(`${t.id}.`)).length;
      return `<div class="type-progress"><span>${t.name}</span><i><em style="width:${Math.round((have / total) * 100)}%"></em></i><b>${have}/${total}</b></div>`;
    }).join('');
    this.el.panelBody.innerHTML = `
      <div class="gallery-title">Special Variants</div>
      <div class="variant-list">${specials}</div>
      <div class="gallery-title">Variant Progress by Puffle</div>
      <div class="type-progress-list">${types}</div>
      <button class="cta select plinko-open" data-plinko-open>PLAY PLINKO REWARD</button>
      <div class="sheet-note">Special variants drop from Plinko. Colour and rarity variants are in the Puffle Collection.</div>`;
  }

  /* ── collection book ──────────────────────────────────────── */

  card(s, d) {
    const owned = d.species.includes(s.id);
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
      <div class="pf-slot">${avatarMarkup(s)}</div>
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
    let list = SPECIES;
    if (f.type !== 'all') list = list.filter((s) => s.type === f.type || s.id.includes(f.type));
    if (f.set === 'outoftime') list = list.filter((s) => s.outOfTime);
    else if (f.set === 'special') list = list.filter((s) => s.special);
    if (f.owned) list = list.filter((s) => d.species.includes(s.id));
    const shown = list.slice(0, this.limit);
    const chips = [{ id: 'all', name: 'All types' }, ...TYPES.map((t) => ({ id: t.id, name: t.name.replace(' Puffle', '') }))]
      .map((t) => `<button class="chip-btn ${f.type === t.id ? 'on' : ''}" data-filter="${t.id}">${t.name}</button>`)
      .join('');
    const setChips = [
      { id: 'all', name: 'All sets' },
      { id: 'outoftime', name: 'Out of Time' },
      { id: 'special', name: 'Specials' },
    ]
      .map((t) => `<button class="chip-btn ${f.set === t.id ? 'on' : ''}" data-set="${t.id}">${t.name}</button>`)
      .join('');
    this.el.panelBody.innerHTML = `
      <div class="filter-row">${setChips}</div>
      <div class="filter-row">${chips}<button class="chip-btn ${f.owned ? 'on' : ''}" data-owned="1">Owned only</button></div>
      <div class="collect-count">${list.length} puffles · ${SPECIES.length} in the collection · ${d.species.length} owned · ${this.save.completion().pct}% complete</div>
      <div class="grid">${shown.map((s) => this.card(s, d)).join('')}</div>
      ${list.length > shown.length ? `<button class="more-btn" data-more="1">SHOW MORE · ${list.length - shown.length} LEFT</button>` : ''}`;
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
      <div class="detail-art">${avatarMarkup(s)}</div>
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
        <div class="detail-skill">◈ <b>${ELEMENTS[s.element]?.name || 'Candy'}</b> element · beats ${(ELEMENTS[s.element]?.strong || []).map((n) => ELEMENTS[n]?.name || n).join(', ') || '—'}</div>
        <div class="detail-stage">Evolution <b>${stage.name}</b> · ${this.save.petXp(s.id)} xp</div>
        <div class="detail-actions">
          ${owned
            ? `<button class="cta ${selected ? 'select' : 'owned'}" data-buy="species:${s.id}" ${selected ? 'disabled' : ''}>${selected ? 'EQUIPPED' : 'EQUIP'}</button>
               <button class="cta ghost" data-team="${s.id}">${inTeam ? 'LEAVE TEAM' : 'ADD TO TEAM'}</button>`
            : s.outOfTime
              ? `<button class="cta locked-btn" data-buy="species:${s.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(s)}</button>`
              : s.special
                ? '<button class="cta locked-btn" disabled>PLINKO REWARD</button>'
                : `<button class="cta locked-btn" data-buy="species:${s.id}" ${canBuy ? '' : 'disabled'}>${PRICE_LABEL(s)}</button>`}
        </div>
        ${s.special
          ? s.outOfTime
            ? '<div class="detail-shiny variant-note">An Out of Time Puffle. Unlock it here with Cosmic Crystals.</div>'
            : '<div class="detail-shiny variant-note">Special Puffle colors are exclusive Plinko rewards.</div>'
          : `<div class="detail-shiny color-variants">${variantButtons}</div>`}
      </div>
    </div>`;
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
    </div>
    <div class="realm-list"><div class="realm-card ${open ? '' : 'locked'}" style="--a:${b.grass};--b:${b.rock};--c:${b.crystal}">
        <div class="realm-swatch"><span></span><i></i><b></b></div>
        <div class="realm-info">
          <span class="realm-idx">LEVEL ${i + 1} OF ${BIOMES.length}</span>
          <h3>${b.name}</h3>
          <p>${b.biome} · ${b.weather.join(' / ')}</p>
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
    <div class="sheet-note">The portal at the end of this level carries you onward, and this page follows you: it always shows the one level you are on.</div>`;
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
    const theme = d.uiTheme || 'auto';
    const font = d.uiFont || 'fredoka';
    const themes = UI_THEMES.map((t) => `<button class="theme-card ${t.id === theme ? 'on' : ''}" data-ui-theme="${t.id}" style="--sw-a:${t.accent};--sw-b:${t.hi};--sw-p:${t.paper};--sw-k:${t.ink}">
      <span class="theme-swatch"><i></i><b>Aa</b></span>
      <b>${t.name}</b>
      <small>${t.note}</small>
    </button>`).join('');
    const fonts = UI_FONTS.map((f) => `<button class="chip-btn ${f.id === font ? 'on' : ''}" data-ui-font="${f.id}" style="font-family:${f.id === 'serif' ? 'Georgia, serif' : f.id === 'mono' ? 'ui-monospace, monospace' : 'inherit'}">${f.name}</button>`).join('');
    this.el.panelBody.innerHTML = `
      <div class="sheet-note">Change the colours of every panel, button and letter in the game, and pick the font you read best. Applies straight away and is saved.</div>
      <h4 class="codex-h">Colours</h4>
      <div class="theme-grid">${themes}</div>
      <h4 class="codex-h">Font</h4>
      <div class="filter-row">${fonts}</div>
      <div class="sheet-note">Midnight also darkens the panels and lights the letters, so nothing is pink on black unless you choose it.</div>`;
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
      { id: 'common', label: 'Common Egg', color: '#80c997', pool: 'Common and uncommon Puffles' },
      { id: 'rare', label: 'Rare Egg', color: '#66b8ed', pool: 'Rare and epic Puffles' },
      { id: 'epic', label: 'Epic Egg', color: '#a47ae8', pool: 'Epic and legendary Puffles' },
      { id: 'legendary', label: 'Legendary Egg', color: '#edaf36', pool: 'Legendary and higher Puffles' },
    ];
    const total = Object.values(d.eggs || {}).reduce((sum, count) => sum + count, 0);
    this.el.panelBody.innerHTML = `<div class="sheet-note">Run the floating paths to find eggs. Hatch them here for a new Puffle, or earn a coin bonus when one you own appears again. ${total} egg${total === 1 ? '' : 's'} ready.</div>
      <div class="egg-grid">${tiers.map((egg) => {
        const count = d.eggs?.[egg.id] || 0;
        return `<div class="egg-card" style="--egg:${egg.color}">
          <div class="egg-art" aria-hidden="true">🥚</div>
          <span class="rarity">${egg.label}</span>
          <div class="name">${count} ready</div>
          <div class="blurb">${egg.pool}</div>
          <button class="cta ${count ? 'owned' : 'locked-btn'}" data-hatch="${egg.id}" ${count ? '' : 'disabled'}>HATCH EGG</button>
        </div>`;
      }).join('')}</div>
      <h4 class="codex-h">All 100 Eggs · one per realm</h4>
      <div class="egg-grid">${EGGS.map((egg) => `<div class="egg-card" style="--egg:${egg.colour};--shell:${egg.shell};--spot:${egg.spot}">
          <div class="egg-art egg-shell" data-pat="${egg.pattern}" aria-hidden="true"></div>
          <span class="rarity">${egg.rarity} · ${egg.realm}</span>
          <div class="name">${egg.name}</div>
          <div class="blurb">${(TYPE_BY_ID[egg.type] || {}).name || egg.type} · ${egg.pattern} fur</div>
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
    this.el.panelBody.innerHTML = `<div class="habitat-card" style="--habitat-level:${level}">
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
      <div class="sheet-note">Each home upgrade permanently boosts run coin rewards and improves the chance that found eggs hatch into a higher rarity.</div>`;
  }

  setMissions() {
    if (['missions', 'weekly'].includes(this.activeTab) && !this.el.panel.classList.contains('hidden')) this.renderPanel();
    this.renderPauseMissions();
  }

  renderPauseMissions() {
    if (!this.save) return;
    const list = this.save.d.missions || [];
    this.el.pauseMissions.innerHTML = list
      .map(
        (m) =>
          `<div class="row"><span>${m.done ? '✓ ' : ''}${m.label}</span><b>${Math.min(m.progress, m.target)}/${m.target}</b></div>`
      )
      .join('');
  }

  /* ── HUD ──────────────────────────────────────────────────── */

  resetCounters() {
    this.last = { ...this.last, score: -1, dist: -1, mult: -1, coins: -1, blossoms: -1, board: '' };
    this.powerEls.clear();
    this.el.powers.innerHTML = '';
  }

  setHud(v) {
    if (v.stage !== undefined) this.el.stageLabel.textContent = `LEVEL ${v.stage}`;
    if (v.stageName !== undefined) this.el.stageName.textContent = v.stageName;
    if (v.floorName !== undefined && this.el.stageFloor) {
      const pretty = String(v.floorName).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      this.el.stageFloor.textContent = pretty ? `FLOOR · ${pretty.toUpperCase()}` : '';
    }
    if (v.portalDist !== undefined) this.el.stageDistance.textContent = `PORTAL · ${v.portalDist} M`;
    if (v.stageProgress !== undefined) {
      const progress = Math.round(Math.max(0, Math.min(1, v.stageProgress)) * 100);
      this.el.stageFill.style.transform = `scaleX(${progress / 100})`;
      this.el.stageTrack.setAttribute('aria-valuenow', String(progress));
    }
    if (v.score !== this.last.score) {
      this.last.score = v.score;
      this.el.score.textContent = String(v.score);
    }
    if (v.dist !== this.last.dist) {
      this.last.dist = v.dist;
      this.el.dist.textContent = String(v.dist);
    }
    if (v.coins !== this.last.coins) {
      this.last.coins = v.coins;
      this.el.hudCoins.textContent = String(v.coins);
    }
    if (v.blossoms !== this.last.blossoms) {
      this.last.blossoms = v.blossoms;
      this.el.hudBlossoms.textContent = String(v.blossoms);
    }
    if (v.mult !== this.last.mult) {
      this.last.mult = v.mult;
      this.el.mult.textContent = `x${v.mult}`;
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
        node.innerHTML = `<span class="pip">${def.icon}</span><span>${def.name.split(' ')[1] || def.name}</span><span class="bar"><i></i></span>`;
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
    t.textContent = text;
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

  showOver({ distance, blossoms, coins, score, gates, newBest, revive, keys, deathReason, level, levelName }) {
    this.clearRealmShift();
    const finished = deathReason === 'finish';
    this.el.overTitle.textContent = finished ? 'FINISH' : 'GAME OVER';
    const fell = deathReason === 'hotchocolate' ? 'You sank into the hot melt' : 'You fell off the course';
    this.el.overSub.textContent = finished
      ? newBest ? 'You crossed the finish line · New best!' : 'You crossed the finish line.'
      : deathReason === 'fall' || deathReason === 'hotchocolate'
        ? newBest ? `${fell} · New best!` : `${fell}.`
        : newBest ? 'You hit an obstacle · New best!' : 'You hit an obstacle.';
    this.el.rDist.textContent = `${distance} m`;
    this.el.rBlossoms.textContent = String(blossoms);
    this.el.rCoins.textContent = String(coins);
    this.el.rScore.textContent = String(score);
    // The results name the one level the run ended on, never a list.
    const gateCount = `${gates} Hollow Gate${gates === 1 ? '' : 's'} passed`;
    this.el.gateLine.textContent = level
      ? `LEVEL ${level} · ${String(levelName || '').toUpperCase()} · ${gateCount}`
      : gateCount;
    this.el.btnRevive.classList.toggle('hidden', !revive || finished);
    this.el.reviveKeys.textContent = String(keys || 1);
    this.showLayer(this.el.over);
  }
}
