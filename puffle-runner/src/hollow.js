/**
 * Sprite Hollow: Puffle Rush Realms
 * The universe data — puffle types, rarities, shiny forms, evolution stages,
 * skills, realms (biomes), weather, power-ups and collectibles.
 * Everything the collection book, the codex and the run pull from.
 */

import { CANDY_CHARACTERS, CANDY_MODEL_COATS } from './candyCharacters.js';
import { createEggGenome } from './egg-genetics.js';
import { cosmosBloodline } from './cosmos-catalog.js';
import { PET_PUFFLES, PET_3D_PUFFLES, ALIEN_PUFFLES } from './puffle-pets.js';
import { BOOK_PUFFLES } from './spritehollow-puffles.js';
import { WILD_PUFFLES } from './spritehollow-wilds.js';
import { COMPANION_PETS } from './companion-puffles.js';

/* ── palette helper (shared by the 3D puffle and the card portrait) ── */

export function vivid(hex, { sat = 0.32, dark = 0.025 } = {}) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0.0001) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const ns = Math.min(1, s + sat);
  const nl = Math.max(0.2, Math.min(0.97, l - dark));
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let nr = nl;
  let ng = nl;
  let nb = nl;
  if (ns > 0) {
    const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
    const p = 2 * nl - q;
    nr = hue2rgb(p, q, h + 1 / 3);
    ng = hue2rgb(p, q, h);
    nb = hue2rgb(p, q, h - 1 / 3);
  }
  const to = (v) =>
    Math.round(Math.max(0, Math.min(1, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(nr)}${to(ng)}${to(nb)}`;
}

function toHsl(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0.0001) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h, s, l };
}

export function hslHex(hex, dh = 0, ds = 0, dl = 0) {
  const { h, s, l } = toHsl(hex);
  const nh = (h + dh + 1) % 1;
  const ns = Math.max(0, Math.min(1, s + ds));
  const nl = Math.max(0.04, Math.min(0.98, l + dl));
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
  const p = 2 * nl - q;
  const r = hue2rgb(p, q, nh + 1 / 3);
  const g = hue2rgb(p, q, nh);
  const b = hue2rgb(p, q, nh - 1 / 3);
  const to = (v) =>
    Math.round(Math.max(0, Math.min(1, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/* ── puffle types ─────────────────────────────────────────────── */

export const TYPES = [
  { id: 'candy', name: 'Candy Puffle', element: 'Sugar', accessory: 'petal', skill: 'Coin Burst', ability: 'rainbow',
    blurb: 'A walking sweet shop. Smells of strawberry fizz.',
    puffleModel: '',
    style: { id: 'candycoat', name: 'Candy Floss Coat', pattern: 'candyfur', scale: 1.3, strength: 0.9 },
    patternColors: ['#ff9ed8', '#ffc6ec', '#c6b8ff', '#9fd8ff'],
    pal: { a: '#ffd9ea', b: '#ff6fae', fluff: '#ffa8d0', belly: '#fff5fb', cheek: '#ff5f97', iris: '#c93f78', crystal: '#ffd36e', aura: '#ffb3d9' } },
  { id: 'radioactive', name: 'Radioactive Puffle', element: 'Toxin', accessory: 'leaf', skill: 'Toxic Nova', ability: 'electric',
    blurb: 'Glows gently. Do not lick. It has strong opinions about licking.',
    puffleModel: '',
    style: { id: 'slimecoat', name: 'Slime Coat', pattern: 'gummy', scale: 1.3, strength: 0.95 },
    patternColors: ['#3f8f1a', '#7ef02a', '#b6ff4a', '#e8ffb0'],
    pal: { a: '#e6ffb0', b: '#7ce02a', fluff: '#b6f45c', belly: '#f6ffe0', cheek: '#ffb03c', iris: '#4f8f1a', crystal: '#c6ff4a', aura: '#b6ff6a' } },
  { id: 'crystal', name: 'Crystal Puffle', element: 'Prism', accessory: 'crown', skill: 'Crystal Vision', ability: 'rainbow',
    blurb: 'Chimes when the light hits its crown.',
    puffleModel: '',
    style: { id: 'crystalcoat', name: 'Crystal Facets', pattern: 'sunburst', scale: 1.4, strength: 0.9 },
    patternColors: ['#5a2f9a', '#8f4fd0', '#c6a8ff', '#e8d8ff'],
    pal: { a: '#eaf6ff', b: '#6fd0ff', fluff: '#a8e6ff', belly: '#ffffff', cheek: '#ffa3d0', iris: '#2f8fc4', crystal: '#c6a8ff', aura: '#9fe4ff' } },
  { id: 'shadow', name: 'Shadow Puffle', element: 'Umbra', accessory: 'crescent', skill: 'Speed Dash', ability: 'shadow',
    blurb: 'Steps between one heartbeat and the next.',
    pal: { a: '#6f5a9c', b: '#241a45', fluff: '#6a55a8', belly: '#2a1d4d', cheek: '#ff7fb0', iris: '#ffd6a8', crystal: '#9d7bff', aura: '#8a6ad6' } },
  { id: 'celestial', name: 'Celestial Puffle', element: 'Star', accessory: 'halo', skill: 'Celestial Flight', ability: 'rainbow',
    blurb: 'Carries a little of every sky it has crossed.',
    pal: { a: '#fffbe0', b: '#ffd15c', fluff: '#ffe9a0', belly: '#fffdf0', cheek: '#ff9f6a', iris: '#c98a12', crystal: '#fff3a8', aura: '#ffe066' } },
  { id: 'nature', name: 'Nature Puffle', element: 'Bloom', accessory: 'leaf', skill: 'Air Glide', ability: 'nature',
    blurb: 'Flowers open when it laughs.',
    pal: { a: '#eaffc9', b: '#63d24a', fluff: '#a8ee7c', belly: '#fbfff0', cheek: '#ff9fc4', iris: '#3f8f3a', crystal: '#9dff7a', aura: '#bfff92' } },
  { id: 'frost', name: 'Frost Puffle', element: 'Ice', accessory: 'ice', skill: 'Frost Shield', ability: 'ice',
    blurb: 'Leaves tiny snowprints on warm afternoons.',
    pal: { a: '#eefcff', b: '#8fdcff', fluff: '#c4f0ff', belly: '#ffffff', cheek: '#ffb8e4', iris: '#3f8fc4', crystal: '#a8f0ff', aura: '#c8f4ff' } },
  { id: 'lava', name: 'Lava Puffle', element: 'Ember', accessory: 'star', skill: 'Magma Dash', ability: 'fire',
    blurb: 'Lava lamps are its lullabies.',
    puffleModel: '',
    style: { id: 'lavacoat', name: 'Lava Coat', pattern: 'embervein', scale: 1.3, strength: 0.95 },
    patternColors: ['#1a0a08', '#5a1a0a', '#ff5a1c', '#ffb02a', '#ffe08a'],
    pal: { a: '#ffe0a8', b: '#ff6a3c', fluff: '#ffa06a', belly: '#ffe9c9', cheek: '#ff4f7a', iris: '#a8341a', crystal: '#ffd36e', aura: '#ff8a4a' } },
  { id: 'lightning', name: 'Lightning Puffle', element: 'Spark', accessory: 'star', skill: 'Lightning Warp', ability: 'electric',
    blurb: 'Static clings to its fluff on dry days.',
    pal: { a: '#fffbd0', b: '#ffd02a', fluff: '#ffe86a', belly: '#fffdf0', cheek: '#ff7fd0', iris: '#a86a12', crystal: '#fff3a8', aura: '#ffe066' } },
  { id: 'ocean', name: 'Ocean Puffle', element: 'Tide', accessory: 'seashell', skill: 'Air Glide', ability: 'ice',
    blurb: 'Smells of salt and naps on warm rocks.',
    puffleModel: '',
    style: { id: 'oceancoat', name: 'Tide Coat', pattern: 'waves', scale: 1.2, strength: 0.85 },
    patternColors: ['#0f5a6a', '#1f8fa8', '#3fc0c8', '#8fe8dc'],
    pal: { a: '#d8f6ff', b: '#3fa8e0', fluff: '#8fd8f0', belly: '#f4feff', cheek: '#ffa8c4', iris: '#1f6fa8', crystal: '#c6f6ff', aura: '#8fe8ff' } },
  { id: 'time', name: 'Time Puffle', element: 'Chronos', accessory: 'halo', skill: 'Celestial Flight', ability: 'rainbow',
    blurb: 'Always early. Always late. Never on time.',
    pal: { a: '#f0e8ff', b: '#7a6ab0', fluff: '#c6b8e8', belly: '#fbf8ff', cheek: '#ffb3d9', iris: '#5a4a8a', crystal: '#e0d6ff', aura: '#c6b8e8' } },
  { id: 'cosmic', name: 'Cosmic Puffle', element: 'Cosmos', accessory: 'crescent', skill: 'Star Storm', ability: 'rainbow',
    blurb: 'Keeps a tiny galaxy in its belly fluff.',
    pal: { a: '#b0a8ff', b: '#2a2a6a', fluff: '#8f8fe0', belly: '#2f2f66', cheek: '#ffb3f0', iris: '#e0d6ff', crystal: '#fff0ff', aura: '#a8a8ff' } },
  { id: 'dream', name: 'Dream Puffle', element: 'Slumber', accessory: 'crescent', skill: 'Star Storm', ability: 'rainbow',
    blurb: 'Half awake, half made of clouds.',
    pal: { a: '#f3e8ff', b: '#b48cff', fluff: '#d8c0ff', belly: '#fdf6ff', cheek: '#ffa8da', iris: '#7a52c9', crystal: '#ffd6ff', aura: '#dfc4ff' } },
  { id: 'neon', name: 'Neon Puffle', element: 'Spark', accessory: 'prime', skill: 'Lightning Warp', ability: 'electric',
    blurb: 'Buzzes at a frequency only parties understand.',
    puffleModel: '',
    style: { id: 'neoncoat', name: 'Neon Lines', pattern: 'neonline', scale: 1.2, strength: 0.95 },
    patternColors: ['#2ff0c8', '#7cf0ff', '#ff6fd8'],
    pal: { a: '#d9fff6', b: '#2ff0c8', fluff: '#8cffe8', belly: '#f2fffd', cheek: '#ff5fb0', iris: '#1f9f8c', crystal: '#ff6fd8', aura: '#5fffd0' } },
  { id: 'galaxy', name: 'Galaxy Puffle', element: 'Cosmos', accessory: 'star', skill: 'Magnet Aura', ability: 'rainbow',
    blurb: 'A pocket of night sky with a heartbeat.',
    puffleModel: '',
    style: { id: 'galaxycoat', name: 'Galaxy Coat', pattern: 'starfield', scale: 1.2, strength: 0.95 },
    patternColors: ['#1a0a38', '#3a1f7a', '#7a4fd0', '#c6a8ff', '#ff9ee8'],
    pal: { a: '#8f7ae6', b: '#2e2160', fluff: '#9b82ec', belly: '#342058', cheek: '#ff8fd6', iris: '#c9a8ff', crystal: '#ffd6ff', aura: '#9a7bff' } },
  { id: 'spirit', name: 'Spirit Puffle', element: 'Soul', accessory: 'halo', skill: 'Double Jump', ability: 'ice',
    blurb: 'Guards the gateways between hollows.',
    puffleModel: '',
    style: { id: 'mistcoat', name: 'Mist Coat', pattern: 'mist', scale: 1.1, strength: 0.8 },
    patternColors: ['#e8f8ff', '#ffffff', '#c8ecff'],
    pal: { a: '#ffffff', b: '#c8b6ff', fluff: '#e4d8ff', belly: '#ffffff', cheek: '#ffb3d9', iris: '#7a5fd6', crystal: '#d9c6ff', aura: '#cbb6ff' } },
  { id: 'cyber', name: 'Cyber Puffle', element: 'Circuit', accessory: 'prime', skill: 'Speed Dash', ability: 'electric',
    blurb: 'Runs on bubblegum and bandwidth.',
    pal: { a: '#dff2ff', b: '#5f8fd6', fluff: '#9fc4f0', belly: '#f4f9ff', cheek: '#ff7fd0', iris: '#2f5fc4', crystal: '#6ff0ff', aura: '#8fc8ff' } },
  { id: 'ancient', name: 'Ancient Puffle', element: 'Rune', accessory: 'antler', skill: 'Hollow Shield', ability: 'nature',
    blurb: 'Older than the first gate, younger than the first joke.',
    pal: { a: '#ffeccb', b: '#c98a52', fluff: '#e8c08a', belly: '#fff8ec', cheek: '#ff9a8a', iris: '#7a4a2a', crystal: '#5fe6cf', aura: '#ffd9a8' } },
  { id: 'royal', name: 'Royal Puffle', element: 'Crown', accessory: 'crown', skill: 'Magnet Aura', ability: 'rainbow',
    blurb: 'Expects a red carpet. Accepts a golden path.',
    pal: { a: '#fff2c9', b: '#b06ae0', fluff: '#e0b0ff', belly: '#fff8ff', cheek: '#ff7fbf', iris: '#6a2fa0', crystal: '#ffd36e', aura: '#d8a8ff' } },
  { id: 'redkin', name: 'Redkin', element: 'Harvest', accessory: 'leaf', skill: 'Coin Burst', ability: 'fire',
    blurb: 'Half pumpkin, half radish, all heart. Rolls like a dream.',
    pal: { a: '#ff9a5a', b: '#d83a22', fluff: '#ffb284', belly: '#fff2dc', cheek: '#ff6f8f', iris: '#9a2a10', crystal: '#ffd36e', aura: '#ffb284' } },
  { id: 'shark', name: 'Smallfin', element: 'Tide', accessory: 'fin', skill: 'Magnet Aura', ability: 'ice',
    blurb: 'Small but fierce. Smells of salt and ambition.',
    pal: { a: '#b0d8ff', b: '#3a8fd6', fluff: '#8fc4f0', belly: '#e8f4ff', cheek: '#ff8fc4', iris: '#1f6fa8', crystal: '#8ff0ff', aura: '#6fc8ff' } },
  { id: 'pigeon', name: 'Pigeon', element: 'Wind', accessory: 'wing', skill: 'Air Glide', ability: 'shadow',
    blurb: 'Coos at the moon. Navigates by instinct and breadcrumbs.',
    pal: { a: '#d8d0c8', b: '#8a8078', fluff: '#c0b8b0', belly: '#f0ece8', cheek: '#ff9fc4', iris: '#4a4038', crystal: '#c8c0b8', aura: '#b0a8a0' } },
  { id: 'dog', name: 'Barkin', element: 'Loyalty', accessory: 'collar', skill: 'Frost Shield', ability: 'nature',
    blurb: 'Loyal to the bone. Fetches stars, crystals, and compliments.',
    pal: { a: '#d4a87a', b: '#8a6038', fluff: '#c49868', belly: '#f0e4d4', cheek: '#ff8fc4', iris: '#5a3818', crystal: '#ffd36e', aura: '#e0b888' } },
  { id: 'unicorn', name: 'Dreaming', element: 'Dream', accessory: 'horn', skill: 'Celestial Flight', ability: 'nature',
    blurb: 'Half awake, half made of rainbows and wishes.',
    pal: { a: '#ffc8e8', b: '#d888ff', fluff: '#e8b0ff', belly: '#fff0fa', cheek: '#ff9fd4', iris: '#8a4fc4', crystal: '#ffd6ff', aura: '#e8c0ff' } },
  { id: 'skull', name: 'Sugar Skull', element: 'Spirit', accessory: 'skull', skill: 'Toxic Nova', ability: 'shadow',
    blurb: 'Sweet to the bone. Celebrates every day like it is the last.',
    pal: { a: '#ffffff', b: '#ff8fc2', fluff: '#ffc8e0', belly: '#ffffff', cheek: '#ff4f8f', iris: '#c93f78', crystal: '#ffffff', aura: '#ffb3d9' } },
  { id: 'fox', name: 'Fox Puffle', element: 'Ember', accessory: 'fox', skill: 'Speed Dash', ability: 'fire',
    blurb: 'A quick little fox with bright ears and a cloud-soft tail.',
    pal: { a: '#ffd7a3', b: '#ec762f', fluff: '#ffad58', belly: '#fff2df', cheek: '#ff8b87', iris: '#703719', crystal: '#ffd36e', aura: '#ff9a52' } },
  { id: 'bunny', name: 'Bunny Puffle', element: 'Bloom', accessory: 'bunny', skill: 'Double Jump', ability: 'nature',
    blurb: 'Long-eared, soft-pawed, and always hopping toward a new surprise.',
    pal: { a: '#fff0f8', b: '#df9ccf', fluff: '#f5c2e8', belly: '#fffaff', cheek: '#ff92b8', iris: '#784767', crystal: '#ffd6ff', aura: '#ffc3ec' } },
  { id: 'bee', name: 'Honeybee Puffle', element: 'Bloom', accessory: 'bee', skill: 'Coin Burst', ability: 'nature',
    blurb: 'A tiny pollen collector with sunny stripes and fluttery wings.',
    pal: { a: '#fff5ae', b: '#e8a923', fluff: '#ffe36b', belly: '#fffbea', cheek: '#ff9a84', iris: '#68471b', crystal: '#fff3a8', aura: '#ffe04f' } },
  { id: 'axolotl', name: 'Axolotl Puffle', element: 'Tide', accessory: 'gills', skill: 'Air Glide', ability: 'ice',
    blurb: 'A smiling lagoon explorer with feathery frills on both sides.',
    pal: { a: '#ffe4ee', b: '#f080a8', fluff: '#ffb4cc', belly: '#fff7fa', cheek: '#ff779e', iris: '#843a68', crystal: '#8ff0ff', aura: '#ffa6d1' } },
  { id: 'owl', name: 'Owl Puffle', element: 'Wind', accessory: 'owl', skill: 'Celestial Flight', ability: 'shadow',
    blurb: 'Keeps watch over the hollow and naps through the sunny bits.',
    pal: { a: '#f6e5c7', b: '#9b6849', fluff: '#d3a578', belly: '#fff5df', cheek: '#e88987', iris: '#513522', crystal: '#ffe27a', aura: '#d8ab78' } },
  { id: 'raccoon', name: 'Raccoon Puffle', element: 'Moon', accessory: 'raccoon', skill: 'Magnet Aura', ability: 'shadow',
    blurb: 'A midnight scavenger with a striped tail and a fondness for shiny things.',
    pal: { a: '#d7e2ee', b: '#68778b', fluff: '#aebccc', belly: '#f7fbff', cheek: '#ff9fc4', iris: '#344153', crystal: '#c6d8ff', aura: '#9aafd0' } },
  { id: 'turtle', name: 'Turtle Puffle', element: 'Tide', accessory: 'shell', skill: 'Hollow Shield', ability: 'nature',
    blurb: 'A gentle garden wanderer with a sturdy shell and a patient smile.',
    pal: { a: '#d6f0b0', b: '#5d9c67', fluff: '#9bce83', belly: '#f7f5d9', cheek: '#ff9b9b', iris: '#355d3c', crystal: '#8ff0c0', aura: '#8ed69c' } },
  /* Violet pack: purple animals that can be met in a run, hatched or adopted. */
  { id: 'violetcat', name: 'Violet Cat Puffle', element: 'Dream', accessory: 'star', skill: 'Star Storm', ability: 'shadow',
    blurb: 'Purrs in a colour somewhere between lilac and a good idea.',
    pal: { a: '#f3e2ff', b: '#9b5cf0', fluff: '#cba8ff', belly: '#fdf7ff', cheek: '#ff8fc4', iris: '#5f2f9a', crystal: '#d6b0ff', aura: '#b98cff' } },
  { id: 'plumfrog', name: 'Plum Frog Puffle', element: 'Tide', accessory: 'leaf', skill: 'Air Glide', ability: 'nature',
    blurb: 'Hops between lily pads it has personally approved.',
    pal: { a: '#e8d4ff', b: '#7a3fb8', fluff: '#b58ce0', belly: '#fbf3ff', cheek: '#ff9fc4', iris: '#4a2170', crystal: '#c39cff', aura: '#a074d6' } },
  { id: 'lavenderbat', name: 'Lavender Bat Puffle', element: 'Umbra', accessory: 'crescent', skill: 'Speed Dash', ability: 'shadow',
    blurb: 'Sleeps upside down and still beats you to the gate.',
    pal: { a: '#ded0ff', b: '#5e3a9c', fluff: '#a68ad6', belly: '#f6efff', cheek: '#ff9ad0', iris: '#3f2168', crystal: '#c6a8ff', aura: '#8f6ad6' } },
  { id: 'amethystgecko', name: 'Amethyst Gecko Puffle', element: 'Prism', accessory: 'crown', skill: 'Crystal Vision', ability: 'rainbow',
    blurb: 'Sticks to any wall, sparkling the whole way up.',
    pal: { a: '#f0daff', b: '#8f4fd0', fluff: '#c8a0f0', belly: '#fff8ff', cheek: '#ffa0d0', iris: '#552a8a', crystal: '#dcb6ff', aura: '#b07ce8' } },
  { id: 'orchidmoth', name: 'Orchid Moth Puffle', element: 'Wind', accessory: 'wing', skill: 'Celestial Flight', ability: 'rainbow',
    blurb: 'Drawn to lanterns, moonlight and anything glittering.',
    pal: { a: '#fbe4ff', b: '#b05ad6', fluff: '#dfa8f0', belly: '#fff6ff', cheek: '#ff9ecb', iris: '#6a2f8a', crystal: '#e6baff', aura: '#cf8ce8' } },
  { id: 'grapepenguin', name: 'Grape Penguin Puffle', element: 'Ice', accessory: 'ice', skill: 'Frost Shield', ability: 'ice',
    blurb: 'Waddles on ice it makes itself, then slides home.',
    pal: { a: '#ece0ff', b: '#6a45b0', fluff: '#b0a0e8', belly: '#fdfbff', cheek: '#ff9ed6', iris: '#3a2470', crystal: '#cbb4ff', aura: '#9a86e0' } },
  { id: 'lilacotter', name: 'Lilac Otter Puffle', element: 'Tide', accessory: 'halo', skill: 'Rainbow Bounce', ability: 'ice',
    blurb: 'Floats on its back and holds your snacks while you run.',
    pal: { a: '#f2e6ff', b: '#8a5cc8', fluff: '#c4a8ea', belly: '#fffaff', cheek: '#ffa2cc', iris: '#4f2f88', crystal: '#d8bcff', aura: '#ab8ce0' } },
  { id: 'amethystdragon', name: 'Amethyst Dragon Puffle', element: 'Star', accessory: 'halo', skill: 'Sweet Attraction', ability: 'fire',
    blurb: 'A pocket-sized dragon with violet scales and very warm feet.',
    pal: { a: '#efe0ff', b: '#7c3ce0', fluff: '#c09aff', belly: '#fdf7ff', cheek: '#ff8fc8', iris: '#4a1f92', crystal: '#d4aaff', aura: '#a874ff' } },
  /* ── other worlds, myths and creatures ─────────────────────── */
  { id: 'alien', name: 'Alien Puffle', element: 'Alien', accessory: 'antennae', skill: 'Lightning Warp', ability: 'electric',
    blurb: 'Landed in a saucer. Insists it is just visiting.',
    pal: { a: '#d8ffe8', b: '#3fc06a', fluff: '#8fe8a8', belly: '#f0fff4', cheek: '#c68fff', iris: '#1f7f4a', crystal: '#8ff0ff', aura: '#7fffb0' } },
  { id: 'phoenix', name: 'Phoenix Puffle', element: 'Ember', accessory: 'star', skill: 'Magma Dash', ability: 'fire',
    blurb: 'Warms up from its own ashes every morning.',
    pal: { a: '#ffe6b0', b: '#ff5a1c', fluff: '#ffa04a', belly: '#fff4d8', cheek: '#ff4f7a', iris: '#a83410', crystal: '#ffd36e', aura: '#ff8a3a' } },
  { id: 'griffin', name: 'Griffin Puffle', element: 'Sky', accessory: 'wing', skill: 'Air Glide', ability: 'rainbow',
    blurb: 'Half lion, half eagle, entirely dramatic.',
    pal: { a: '#fff0c0', b: '#d99a2a', fluff: '#f5d68f', belly: '#fffaf0', cheek: '#ffa8c0', iris: '#8a6410', crystal: '#ffe27a', aura: '#ffd76e' } },
  { id: 'kraken', name: 'Kraken Puffle', element: 'Abyss', accessory: 'fin', skill: 'Tidal Float', ability: 'ice',
    blurb: 'Eight arms, none of them willing to do the dishes.',
    pal: { a: '#c6b0ff', b: '#3a1f6a', fluff: '#8f6fd6', belly: '#e8dcff', cheek: '#ff8fd6', iris: '#c6a8ff', crystal: '#8ff0ff', aura: '#9f7ae8' } },
  { id: 'fairy', name: 'Fairy Puffle', element: 'Bloom', accessory: 'petal', skill: 'Air Glide', ability: 'nature',
    blurb: 'Leaves a trail of tiny flowers wherever it flies.',
    pal: { a: '#fff0fa', b: '#ff8fd0', fluff: '#ffc0e8', belly: '#fffafd', cheek: '#ff6fb0', iris: '#c93f8f', crystal: '#c6ffb0', aura: '#ffb3e8' } },
  { id: 'mermaid', name: 'Mermaid Puffle', element: 'Tide', accessory: 'fin', skill: 'Rainbow Bounce', ability: 'rainbow',
    blurb: 'Sings in bubbles. Collects seashell combs.',
    pal: { a: '#d8fff8', b: '#2fbfb0', fluff: '#8fe8dc', belly: '#f2fffd', cheek: '#ffa8d8', iris: '#1f8f88', crystal: '#c6f6ff', aura: '#7fe8dc' } },
  { id: 'genie', name: 'Genie Puffle', element: 'Wish', accessory: 'crescent', skill: 'Celestial Flight', ability: 'rainbow',
    blurb: 'Three wishes, all of them snacks.',
    pal: { a: '#e8d8ff', b: '#7a4fd0', fluff: '#b89aee', belly: '#f8f0ff', cheek: '#ff9fd8', iris: '#5a2fa8', crystal: '#ffd36e', aura: '#c6a0ff' } },
  { id: 'vampire', name: 'Vampire Puffle', element: 'Night', accessory: 'crescent', skill: 'Speed Dash', ability: 'shadow',
    blurb: 'Sleeps all day. Extremely dramatic about it.',
    pal: { a: '#f0d8e0', b: '#6a1030', fluff: '#b0607a', belly: '#fff0f4', cheek: '#ff4f7a', iris: '#c62f4a', crystal: '#ff6f9c', aura: '#b0405f' } },
  { id: 'werewolf', name: 'Werewolf Puffle', element: 'Moon', accessory: 'collar', skill: 'Bulldoze', ability: 'shadow',
    blurb: 'Howls on schedule. Sheds on everything.',
    pal: { a: '#c6b8a8', b: '#4a3f36', fluff: '#8f8072', belly: '#e8e0d6', cheek: '#ff9fa8', iris: '#c6a85c', crystal: '#d8d0c0', aura: '#9a8a7a' } },
  { id: 'pegasus', name: 'Pegasus Puffle', element: 'Sky', accessory: 'wing', skill: 'Celestial Flight', ability: 'rainbow',
    blurb: 'Leaves a soft trail of cloud behind every wingbeat.',
    pal: { a: '#ffffff', b: '#8fc6ff', fluff: '#d8ecff', belly: '#ffffff', cheek: '#ffb3d9', iris: '#4f7fc4', crystal: '#fff0a8', aura: '#c6e4ff' } },
  { id: 'chimera', name: 'Chimera Puffle', element: 'Chaos', accessory: 'horn', skill: 'Star Storm', ability: 'rainbow',
    blurb: 'Three opinions. One puffle. Zero agreement.',
    pal: { a: '#e0ffd8', b: '#8a3fc0', fluff: '#b0e88a', belly: '#f8fff0', cheek: '#ff8f6a', iris: '#6a2f9a', crystal: '#ffd36e', aura: '#b8e08a' } },
  { id: 'golem', name: 'Golem Puffle', element: 'Stone', accessory: 'crown', skill: 'Hollow Shield', ability: 'nature',
    blurb: 'Carved from a mountain that was in a good mood.',
    pal: { a: '#e8e0d0', b: '#6a6258', fluff: '#b0a898', belly: '#f4f0e8', cheek: '#d9a888', iris: '#5a5248', crystal: '#8ff0d0', aura: '#c6bfae' } },
  { id: 'slime', name: 'Slime Puffle', element: 'Goo', accessory: 'leaf', skill: 'Sweet Attraction', ability: 'nature',
    blurb: 'Wobbles. Bounces. Occasionally absorbs a sock.',
    pal: { a: '#e8ffb0', b: '#6fd82a', fluff: '#b6f45c', belly: '#f8ffe8', cheek: '#ff9fd8', iris: '#3f8f1a', crystal: '#c6ff4a', aura: '#b6ff7a' } },
  { id: 'voidling', name: 'Voidling Puffle', element: 'Void', accessory: 'halo', skill: 'Speed Dash', ability: 'shadow',
    blurb: 'Stares back. Politely.',
    pal: { a: '#5a4a8a', b: '#120a28', fluff: '#4a3a7a', belly: '#1a1038', cheek: '#ff7fb0', iris: '#d8c0ff', crystal: '#a88fff', aura: '#7a5fbf' } },
  { id: 'seraph', name: 'Seraph Puffle', element: 'Light', accessory: 'halo', skill: 'Celestial Flight', ability: 'rainbow',
    blurb: 'Six wings, all of them extremely tidy.',
    pal: { a: '#fffbe8', b: '#ffe08a', fluff: '#fff2c6', belly: '#ffffff', cheek: '#ffb3c8', iris: '#d0a030', crystal: '#ffffff', aura: '#ffeaa8' } },
  { id: 'titan', name: 'Titan Puffle', element: 'Power', accessory: 'prime', skill: 'Bulldoze', ability: 'fire',
    blurb: 'Stands as tall as a hill and is still small for its family.',
    pal: { a: '#ffe0b0', b: '#a0602a', fluff: '#d9a06a', belly: '#fff2dc', cheek: '#ff8f6a', iris: '#6a3a10', crystal: '#ffd36e', aura: '#e8b070' } },
  { id: 'nebula', name: 'Nebula Puffle', element: 'Cosmos', accessory: 'crescent', skill: 'Star Storm', ability: 'rainbow',
    blurb: 'Made mostly of gas and good intentions.',
    pal: { a: '#ffd6ff', b: '#4a2f9a', fluff: '#b88fe8', belly: '#f0e0ff', cheek: '#8ff0ff', iris: '#ffe6ff', crystal: '#ffd6ff', aura: '#c69aff' } },
  { id: 'comet', name: 'Comet Puffle', element: 'Star', accessory: 'star', skill: 'Speed Dash', ability: 'rainbow',
    blurb: 'Always arrives at the exact wrong moment.',
    pal: { a: '#d8f6ff', b: '#3f8fd0', fluff: '#8fd0f0', belly: '#ffffff', cheek: '#a8f0ff', iris: '#1f6aa0', crystal: '#ffffff', aura: '#9fdcff' } },
  { id: 'starwhale', name: 'Star Whale Puffle', element: 'Cosmos', accessory: 'fin', skill: 'Tidal Float', ability: 'rainbow',
    blurb: 'Sings in a frequency that makes the sky ripple.',
    pal: { a: '#c6d8ff', b: '#2f3f8a', fluff: '#8fa8e8', belly: '#eef4ff', cheek: '#ffa8e0', iris: '#1f2f6a', crystal: '#c6f6ff', aura: '#8fa8ff' } },
  { id: 'djinn', name: 'Djinn Puffle', element: 'Wish', accessory: 'crescent', skill: 'Galaxy Warp', ability: 'rainbow',
    blurb: 'Bottled, released, rebottled. Loves a good nap.',
    pal: { a: '#d8fff8', b: '#2fa8a0', fluff: '#8fe8dc', belly: '#f2fffc', cheek: '#ffcf6a', iris: '#1f7f7a', crystal: '#ffe27a', aura: '#7fe8d0' } },
  { id: 'redpanda', name: 'Red Panda Puffle', element: 'Harvest', accessory: 'collar', skill: 'Coin Burst', ability: 'fire',
    blurb: 'Fluffy tail, loud opinions about bamboo.',
    pal: { a: '#ffe0c6', b: '#c95f2a', fluff: '#ffb07a', belly: '#fff6ee', cheek: '#ff8f9f', iris: '#8a3f1a', crystal: '#ffcf6a', aura: '#ff9a5a' } },
  { id: 'dolphin', name: 'Dolphin Puffle', element: 'Tide', accessory: 'fin', skill: 'Rainbow Bounce', ability: 'fire',
    blurb: 'Surfs the wake of every gate it passes.',
    pal: { a: '#d8f4ff', b: '#4f8fc6', fluff: '#a8d8f0', belly: '#f2fbff', cheek: '#ffb3d9', iris: '#2f6a9a', crystal: '#c6f6ff', aura: '#8fd0f0' } },
  { id: 'koala', name: 'Koala Puffle', element: 'Bloom', accessory: 'leaf', skill: 'Air Glide', ability: 'nature',
    blurb: 'Sleeps eighteen hours, cuddles for six.',
    pal: { a: '#e8e8f0', b: '#7a8290', fluff: '#b8c0c8', belly: '#ffffff', cheek: '#ffb3c8', iris: '#4a5260', crystal: '#d8f0ff', aura: '#c6ccd6' } },
  { id: 'panda', name: 'Panda Puffle', element: 'Harvest', accessory: 'leaf', skill: 'Hollow Shield', ability: 'nature',
    blurb: 'A monochrome puffle with very strong snack ethics.',
    pal: { a: '#ffffff', b: '#2a2a30', fluff: '#f0f0f4', belly: '#ffffff', cheek: '#ffb3c8', iris: '#303038', crystal: '#c6ffd0', aura: '#d8d8e0' } },
  { id: 'deer', name: 'Deer Puffle', element: 'Bloom', accessory: 'antler', skill: 'Air Glide', ability: 'nature',
    blurb: 'Antlers that light up near the gates.',
    pal: { a: '#ffe8c6', b: '#a06a3a', fluff: '#f0c896', belly: '#fff8ec', cheek: '#ff9fb8', iris: '#6a4a20', crystal: '#ffe27a', aura: '#e8bf8a' } },
  /* Material pack: the coats from the character sheet, each with its own
     surface and its own mark on the crown. */
  { id: 'steamgear', name: 'Steamgear Puffle', element: 'Steam', accessory: 'gears', skill: 'Hollow Shield', ability: 'fire',
    blurb: 'Brass fur and a clockwork heart. Ticks when it is happy.',
    puffleModel: '',
    style: { id: 'steamcoat', name: 'Steam Coat', pattern: 'bokeh', scale: 1.2, strength: 0.5 },
    patternColors: ['#6a3f1a', '#a06a3a', '#c08a3a', '#e8c08a'],
    pal: { a: '#c08a5a', b: '#5a3418', fluff: '#a06a3a', belly: '#e8c8a0', cheek: '#ff9a8a', iris: '#3a2410', crystal: '#e8c08a', aura: '#c08a3a' } },
  { id: 'mushroom', name: 'Mushroom Puffle', element: 'Bloom', accessory: 'mushroomcap', skill: 'Coin Burst', ability: 'nature',
    blurb: 'A red cap with white spots, and a very soft white belly.',
    puffleModel: '',
    style: { id: 'mushcoat', name: 'Mushroom Coat', pattern: 'spots', scale: 1.4, strength: 0.9 },
    patternColors: ['#d93a2a', '#ff6a4a', '#fff6ec'],
    pal: { a: '#ff8a6a', b: '#c92a1a', fluff: '#ff9a7a', belly: '#fff6ec', cheek: '#ff9fb8', iris: '#5a1a10', crystal: '#ffe27a', aura: '#ff8a6a' } },
  /* Orb pack: round, big-eyed Puffles with a mark on the crown. */
  { id: 'orbviolet', name: 'Violet Swirl Puffle', element: 'Dream', accessory: 'swirl', skill: 'Star Storm', ability: 'shadow',
    puffleModel: '',
    blurb: 'A violet fluff ball with a swirl on its crown and eyes like a night sky.',
    pal: { a: '#cba8ff', b: '#8a4fe0', fluff: '#b88ffb', belly: '#d8c0ff', cheek: '#ff9fdc', iris: '#7a2fb8', crystal: '#c6a0ff', aura: '#b48cff' } },
  { id: 'orbflame', name: 'Flame Crown Puffle', element: 'Ember', accessory: 'flame', skill: 'Magma Dash', ability: 'fire',
    puffleModel: '',
    blurb: 'A red-orange fluff ball that wears its fire on its head.',
    pal: { a: '#ffb060', b: '#d9341a', fluff: '#ff8a3c', belly: '#ffcf8a', cheek: '#ff4f6a', iris: '#ffb020', crystal: '#ffc24a', aura: '#ff7a2a' } },
  { id: 'orbice', name: 'Ice Crown Puffle', element: 'Frost', accessory: 'icecrown', skill: 'Frost Shield', ability: 'ice',
    puffleModel: '',
    blurb: 'Pale blue fur under a low crown of ice that never melts.',
    pal: { a: '#d8f2ff', b: '#9fd0f0', fluff: '#c6e8fb', belly: '#f2fbff', cheek: '#ffb0d8', iris: '#3f7fb8', crystal: '#bff2ff', aura: '#c8ecff' } },
  { id: 'orbbolt', name: 'Bolt Puffle', element: 'Spark', accessory: 'bolt', skill: 'Lightning Warp', ability: 'electric',
    puffleModel: '',
    blurb: 'A sunny yellow fluff ball with a lightning bolt tucked in its tuft.',
    pal: { a: '#ffe872', b: '#f0c020', fluff: '#ffe25a', belly: '#fff6c0', cheek: '#ff9a8a', iris: '#a86a12', crystal: '#fff07a', aura: '#ffe04a' } },
  { id: 'orbleaf', name: 'Leaf Bloom Puffle', element: 'Bloom', accessory: 'leafbloom', skill: 'Coin Burst', ability: 'nature',
    puffleModel: '',
    blurb: 'Grass-green fluff with a leaf and a pink flower on its crown.',
    pal: { a: '#a6d86a', b: '#5a9a36', fluff: '#8fc85a', belly: '#d8f0a8', cheek: '#ff9fb8', iris: '#4a7a2a', crystal: '#ffb3d9', aura: '#9fe070' } },
  { id: 'orbdusk', name: 'Dusk Swirl Puffle', element: 'Umbra', accessory: 'duskswirl', skill: 'Speed Dash', ability: 'shadow',
    puffleModel: '',
    blurb: 'Near-black fluff, a tall curly tuft and bright violet eyes.',
    pal: { a: '#5a4a6a', b: '#241c2e', fluff: '#4a3c58', belly: '#6a5878', cheek: '#a86ac8', iris: '#d88fff', crystal: '#b88fff', aura: '#8a6ac8' } },
  { id: 'orbprismfur', name: 'Prism Fur Puffle', element: 'Prism', accessory: 'prismswirl', skill: 'Crystal Vision', ability: 'rainbow',
    puffleModel: '',
    blurb: 'Pastel rainbow fur from nose to toes, with a swirl of every colour.',
    pal: { a: '#ffe6f2', b: '#a6e8f0', fluff: '#ffd6ec', belly: '#fff6f2', cheek: '#ffb3d9', iris: '#9a5fb8', crystal: '#fff0a8', aura: '#c6e8ff' },
    rainbow: true },
  { id: 'orbglass', name: 'Glass Crystal Puffle', element: 'Prism', accessory: 'glasscrown', skill: 'Crystal Vision', ability: 'ice',
    puffleModel: '',
    blurb: 'Made of clear blue crystal. Light bends through it and lands on the floor.',
    pal: { a: '#d8f4ff', b: '#7fc8f0', fluff: '#a8dcf8', belly: '#c8ecff', cheek: '#9fd8ff', iris: '#2f6fc4', crystal: '#bfe8ff', aura: '#a8dcff' },
    glass: true },
  /* Pet pack: classic colours, holiday and specialized pet puffles.
     Original designs; they follow the player as teamed pets. */
  ...PET_PUFFLES,
  /* 3D pet pack: dimensional original pets, each with its own 3D
     model and silhouette (src/pet-3d.js). */
  ...PET_3D_PUFFLES,
  /* SpriteHollow Puffle Book port: 344 more collectible pets (the
     other 36 book creatures are the PET_PUFFLES above). */
  ...BOOK_PUFFLES,
  ...WILD_PUFFLES,
  /* Alien puffles: the same round 3D puffle body, eyes and fluff as
     every other puffle, with antennae, saucer hats and glow. */
  ...ALIEN_PUFFLES,
  ...COMPANION_PETS,
];

export const TYPE_BY_ID = Object.fromEntries(TYPES.map((t) => [t.id, t]));
// The Orb pack is its own shelf: the game unlocks the eight at the start.
export const ORB_PACK = TYPES.filter((t) => t.id.startsWith('orb'));

/* ── abilities ─────────────────────────────────────────────────────
   Every Sprite Puffle has one run ability. The game reads `ability` on the
   selected Puffle, so the species you run as changes how the run plays. */
export const ABILITY_IDS = ['fire', 'ice', 'electric', 'nature', 'shadow', 'rainbow'];
export const ABILITIES = {
  fire: {
    name: 'Fire Dash', icon: '🔥',
    blurb: 'A short flaming dash that burns through a hazard.',
  },
  ice: {
    name: 'Freeze', icon: '❄️',
    blurb: 'Chills the next hazard so it breaks on touch.',
  },
  electric: {
    name: 'Lightning Boost', icon: '⚡',
    blurb: 'A quick burst of speed, then a little pace left behind.',
  },
  nature: {
    name: 'Coin Growth', icon: '🌿',
    blurb: 'Every coin is worth a bit more.',
  },
  shadow: {
    name: 'Phase', icon: '🌑',
    blurb: 'Slips through a hazard for a moment like mist.',
  },
  rainbow: {
    name: 'Super Ability', icon: '🌈',
    blurb: 'A random boost: dash, magnet, shield or slow time.',
  },
};
const ABILITY_FALLBACK = [/frost|ice|snow|glac|tundra|mint/i, /fire|lava|volcan|magma|ember/i, /electric|neon|storm|spark|cyber/i, /shadow|night|dark|void|moon/i, /nature|leaf|bloom|garden|fern|honey|bee/i];
const ABILITY_FALLBACK_IDS = ['ice', 'fire', 'electric', 'shadow', 'nature'];
/** Ability id for a species id. Unlisted ids get a stable pick, never none. */
const abilityNamed = (typeId) => {
  for (let i = 0; i < ABILITY_FALLBACK.length; i += 1) {
    if (ABILITY_FALLBACK[i].test(typeId)) return ABILITY_FALLBACK_IDS[i];
  }
  let h = 0;
  for (const ch of typeId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ABILITY_IDS[h % ABILITY_IDS.length];
};

/** Every type's battle element. */
export const TYPE_ELEMENT = {
  candy: 'candy', radioactive: 'toxic', crystal: 'crystal', shadow: 'dark', celestial: 'celestial',
  nature: 'nature', frost: 'frost', lava: 'lava', dream: 'dream', neon: 'electric', galaxy: 'cosmic',
  spirit: 'spirit', cyber: 'cyber', ancient: 'time', royal: 'light', lightning: 'electric',
  ocean: 'water', time: 'time', cosmic: 'cosmic',
  shark: 'water', pigeon: 'wind', dog: 'light', unicorn: 'dream', skull: 'spirit', redkin: 'nature',
  fox: 'lava', bunny: 'nature', bee: 'nature', axolotl: 'water', owl: 'wind', raccoon: 'dark', turtle: 'water',
  violetcat: 'dream', plumfrog: 'water', lavenderbat: 'dark', amethystgecko: 'crystal',
  orchidmoth: 'wind', grapepenguin: 'frost', lilacotter: 'water', amethystdragon: 'cosmic',
  alien: 'cosmic', phoenix: 'lava', griffin: 'wind', kraken: 'water', fairy: 'nature',
  mermaid: 'water', genie: 'dream', vampire: 'dark', werewolf: 'dark', pegasus: 'wind',
  chimera: 'light', golem: 'nature', slime: 'toxic', voidling: 'cosmic', seraph: 'light',
  titan: 'light', nebula: 'cosmic', comet: 'celestial', starwhale: 'water', djinn: 'dream',
  redpanda: 'nature', dolphin: 'water', koala: 'nature', panda: 'nature', deer: 'nature',
};

export const elementOfType = (typeId) => TYPE_ELEMENT[typeId] || 'candy';

/* ── 14 rarities ──────────────────────────────────────────────── */

export const RARITIES = {
  common: { label: 'Common', color: '#a8e0b0', edge: '#4f8f5f', tier: 0, weight: 30, mul: 1.0 },
  uncommon: { label: 'Uncommon', color: '#8fe0c8', edge: '#2f8f77', tier: 1, weight: 22, mul: 1.1 },
  rare: { label: 'Rare', color: '#8fd0ff', edge: '#2f6fbf', tier: 2, weight: 16, mul: 1.25 },
  epic: { label: 'Epic', color: '#c7a4ff', edge: '#6a3fc0', tier: 3, weight: 11, mul: 1.45 },
  legendary: { label: 'Legendary', color: '#ffd36e', edge: '#b8791a', tier: 4, weight: 7, mul: 1.7 },
  mythic: { label: 'Mythic', color: '#ff9ab8', edge: '#b02f5c', tier: 5, weight: 4.5, mul: 2.0 },
  ancient: { label: 'Ancient', color: '#d6b98f', edge: '#7d5a2a', tier: 6, weight: 3, mul: 2.35 },
  divine: { label: 'Divine', color: '#fff2b8', edge: '#b8912a', tier: 7, weight: 2, mul: 2.75 },
  cosmic: { label: 'Cosmic', color: '#a8b8ff', edge: '#3f4fc0', tier: 8, weight: 1.3, mul: 3.2 },
  celestial: { label: 'Celestial', color: '#c6fff6', edge: '#2f9f9a', tier: 9, weight: 0.9, mul: 3.7 },
  hollowborn: { label: 'Hollowborn', color: '#bfa8ff', edge: '#5b3b9c', tier: 10, weight: 0.5, mul: 4.6 },
  eternal: { label: 'Eternal', color: '#ffe6a8', edge: '#a86fd6', tier: 11, weight: 0.24, mul: 5.4 },
  creator: { label: 'Creator', color: '#ffffff', edge: '#ff6fb0', tier: 12, weight: 0.08, mul: 7.0 },
};

export const RARITY_KEYS = Object.keys(RARITIES);

/* ── shiny variants ───────────────────────────────────────────── */

export const SHINIES = [
  { id: 'shiny', name: 'Shiny', cls: 'sh-shiny', mul: 1.15, tint: { s: 0.12, l: 0.04 }, blurb: 'Sparkles under any light.' },
  { id: 'rainbow', name: 'Rainbow', cls: 'sh-rainbow', mul: 1.3, tint: null, rainbow: true, blurb: 'Every hair a different colour.' },
  { id: 'crystal', name: 'Crystal', cls: 'sh-crystal', mul: 1.45, tint: { h: 0.02, s: 0.06, l: 0.1 }, blurb: 'Fur like cut glass.' },
  { id: 'neon', name: 'Neon', cls: 'sh-neon', mul: 1.55, tint: { h: 0.1, s: 0.3, l: 0.1 }, blurb: 'Glows at a frequency only parties understand.' },
  { id: 'cosmic', name: 'Cosmic', cls: 'sh-galaxy', mul: 1.7, tint: { h: 0.03, s: 0.18, l: -0.14 }, blurb: 'Bottled starlight in every curl.' },
  { id: 'celestial', name: 'Celestial', cls: 'sh-eternal', mul: 1.85, tint: { s: 0.1, l: 0.16 }, blurb: 'Carries a halo of its own dawn.' },
  { id: 'prism', name: 'Prism', cls: 'sh-prismatic', mul: 2.0, tint: { h: 0.12, s: 0.2, l: 0.06 }, blurb: 'Refracts into seven puffles.' },
  { id: 'eternal', name: 'Eternal', cls: 'sh-eternal', mul: 2.3, tint: { s: 0.22, l: 0.12 }, blurb: 'Will outlive the hollow itself.' },
  { id: 'creator', name: 'Creator', cls: 'sh-creator', mul: 2.8, tint: { s: 0.3, l: 0.18 }, blurb: 'Signed by whoever wrote the stars.' },
  { id: 'sunset', name: 'Sunset', cls: 'sh-sunset', mul: 1.2, tint: { h: 0.92, s: 0.42, l: 0.04 }, price: 180, currency: 'coins', blurb: 'Warm coral and golden-hour color.' },
  { id: 'lagoon', name: 'Lagoon', cls: 'sh-lagoon', mul: 1.2, tint: { h: 0.48, s: 0.42, l: 0.02 }, price: 260, currency: 'coins', blurb: 'Bright tropical blues and greens.' },
  { id: 'berry', name: 'Berry Pop', cls: 'sh-berry', mul: 1.2, tint: { h: 0.88, s: 0.46, l: 0.02 }, price: 340, currency: 'coins', blurb: 'Juicy magenta with a berry-bright glow.' },
  { id: 'citrus', name: 'Citrus', cls: 'sh-citrus', mul: 1.2, tint: { h: 0.16, s: 0.46, l: 0.06 }, price: 420, currency: 'coins', blurb: 'Electric lime, lemon and fresh orange.' },
  { id: 'cherryblossom', name: 'Cherry Blossom', cls: 'sh-blossom', mul: 1.2, tint: { h: 0.94, s: 0.36, l: 0.12 }, price: 4, currency: 'blossoms', blurb: 'Soft rose petals with a vivid spring finish.' },
  { id: 'amethyst', name: 'Amethyst', cls: 'sh-amethyst', mul: 1.2, tint: { h: 0.78, s: 0.44, l: 0.04 }, price: 7, currency: 'blossoms', blurb: 'Rich violet with a polished crystal sheen.' },
  { id: 'coral', name: 'Coral', cls: 'sh-coral', mul: 1.2, tint: { h: 0.96, s: 0.5, l: 0.02 }, price: 520, currency: 'coins', blurb: 'Vivid reef coral with a sunny peach highlight.' },
  { id: 'mint', name: 'Mint Chip', cls: 'sh-mint', mul: 1.2, tint: { h: 0.42, s: 0.48, l: 0.06 }, price: 620, currency: 'coins', blurb: 'Fresh mint green with a cool candy finish.' },
  { id: 'blueberry', name: 'Blueberry', cls: 'sh-blueberry', mul: 1.2, tint: { h: 0.62, s: 0.5, l: -0.02 }, price: 720, currency: 'coins', blurb: 'Saturated blueberry blue with a violet shadow.' },
  { id: 'grape', name: 'Grape Soda', cls: 'sh-grape', mul: 1.2, tint: { h: 0.8, s: 0.5, l: 0.02 }, price: 820, currency: 'coins', blurb: 'Bright grape purple, fizzy from fluff to toes.' },
  { id: 'lemon', name: 'Lemon Drop', cls: 'sh-lemon', mul: 1.2, tint: { h: 0.14, s: 0.5, l: 0.1 }, price: 920, currency: 'coins', blurb: 'A punchy lemon-yellow colorway.' },
  { id: 'rosegold', name: 'Rose Gold', cls: 'sh-rosegold', mul: 1.2, tint: { h: 0.94, s: 0.32, l: 0.16 }, price: 5, currency: 'blossoms', blurb: 'Polished pink with a warm golden glow.' },
  { id: 'arctic', name: 'Arctic Pop', cls: 'sh-arctic', mul: 1.2, tint: { h: 0.54, s: 0.34, l: 0.16 }, price: 7, currency: 'blossoms', blurb: 'Icy aqua made crisp and bright.' },
  { id: 'electric', name: 'Electric', cls: 'sh-electric', mul: 1.2, tint: { h: 0.26, s: 0.56, l: 0.02 }, price: 9, currency: 'blossoms', blurb: 'A high-voltage mix of vivid lime and teal.' },
  { id: 'gold', name: 'Gold', cls: 'sh-gold', mul: 1.45, tint: { h: 0.1, s: 0.34, l: 0.2 }, price: 1400, currency: 'coins', blurb: 'Leafed in real gold and fully aware of it.' },
  { id: 'silver', name: 'Silver', cls: 'sh-silver', mul: 1.35, tint: { s: -0.38, l: 0.24 }, price: 1200, currency: 'coins', blurb: 'Polished silver with a mirrored shine.' },
  { id: 'aluminium', name: 'Aluminium', cls: 'sh-aluminium', mul: 1.25, tint: { s: -0.52, l: 0.14 }, price: 8, currency: 'blossoms', blurb: 'Brushed metal, light as a paper plane.' },
  { id: 'platinum', name: 'Platinum', cls: 'sh-platinum', mul: 1.5, tint: { h: 0.06, s: -0.3, l: 0.3 }, price: 12, currency: 'blossoms', blurb: 'Cool white metal that never tarnishes.' },
  { id: 'chrome', name: 'Chrome', cls: 'sh-chrome', mul: 1.4, tint: { s: -0.6, l: 0.32 }, price: 10, currency: 'blossoms', blurb: 'Shows the whole level in its reflection.' },
  { id: 'holo', name: 'Holographic', cls: 'sh-holo', mul: 1.75, tint: { h: 0.5, s: 0.4, l: 0.2 }, price: 15, currency: 'blossoms', blurb: 'Every angle shows another colour of the rainbow.' },
  { id: 'pearl', name: 'Pearlescent', cls: 'sh-pearl', mul: 1.4, tint: { h: 0.9, s: -0.18, l: 0.26 }, price: 11, currency: 'blossoms', blurb: 'Soft pearl with a pink-green shimmer.' },
  { id: 'obsidian', name: 'Obsidian', cls: 'sh-obsidian', mul: 1.5, tint: { h: 0.76, s: 0.14, l: -0.3 }, price: 14, currency: 'blossoms', blurb: 'Black glass with violet edges.' },
  { id: 'aurora', name: 'Aurora', cls: 'sh-aurora', mul: 1.6, tint: { h: 0.45, s: 0.38, l: 0.16 }, price: 16, currency: 'blossoms', blurb: 'Northern lights caught mid-dance.' },
  { id: 'twilight', name: 'Twilight', cls: 'sh-twilight', mul: 1.45, tint: { h: 0.76, s: 0.28, l: -0.12 }, price: 1500, currency: 'coins', blurb: 'The exact purple of the sky after sunset.' },
];

export const SHINY_BY_ID = Object.fromEntries(SHINIES.map((s) => [s.id, s]));

/* ── evolution ────────────────────────────────────────────────── */

export const STAGES = [
  { id: 'baby', name: 'Baby', scale: 0.8, aura: 0.5, xp: 0 },
  { id: 'young', name: 'Young', scale: 0.9, aura: 0.7, xp: 120 },
  { id: 'adult', name: 'Adult', scale: 1.0, aura: 0.95, xp: 320 },
  { id: 'elder', name: 'Elder', scale: 1.08, aura: 1.2, xp: 700 },
  { id: 'legendary', name: 'Legendary', scale: 1.15, aura: 1.5, xp: 1200 },
  { id: 'divine', name: 'Divine', scale: 1.22, aura: 1.85, xp: 1900 },
  { id: 'cosmic', name: 'Cosmic', scale: 1.3, aura: 2.3, xp: 2800 },
  { id: 'eternal', name: 'Eternal', scale: 1.4, aura: 3.0, xp: 4000 },
];

/* ── elements: strengths and weaknesses ───────────────────────── */

export const ELEMENTS = {
  candy: { name: 'Candy', color: '#ff8fc2', strong: ['nature', 'dream'], weak: ['toxic', 'lava'] },
  frost: { name: 'Frost', color: '#8fdcff', strong: ['nature', 'water'], weak: ['lava', 'crystal'] },
  lava: { name: 'Lava', color: '#ff6a3c', strong: ['frost', 'crystal'], weak: ['water', 'toxic'] },
  crystal: { name: 'Crystal', color: '#8ff0ff', strong: ['frost', 'light'], weak: ['lava', 'time'] },
  toxic: { name: 'Toxic', color: '#c6ff4a', strong: ['candy', 'nature'], weak: ['light', 'frost'] },
  nature: { name: 'Nature', color: '#63d24a', strong: ['water', 'spirit'], weak: ['lava', 'frost'] },
  water: { name: 'Water', color: '#3fa8e0', strong: ['lava', 'dark'], weak: ['electric', 'frost'] },
  light: { name: 'Light', color: '#fff3b0', strong: ['dark', 'spirit'], weak: ['cosmic', 'crystal'] },
  dark: { name: 'Darkness', color: '#6f5a9c', strong: ['dream', 'light'], weak: ['light', 'water'] },
  spirit: { name: 'Spirit', color: '#c6ffd6', strong: ['dark', 'dream'], weak: ['light', 'cosmic'] },
  electric: { name: 'Electric', color: '#ffe86a', strong: ['water', 'cyber'], weak: ['nature', 'crystal'] },
  cosmic: { name: 'Cosmic', color: '#a89aff', strong: ['light', 'spirit'], weak: ['time', 'dark'] },
  dream: { name: 'Dream', color: '#e0d0ff', strong: ['time', 'spirit'], weak: ['dark', 'electric'] },
  time: { name: 'Time', color: '#c6b8e8', strong: ['cosmic', 'crystal'], weak: ['dream', 'chaos'] },
  celestial: { name: 'Celestial', color: '#fff0a8', strong: ['dark', 'toxic'], weak: ['time', 'cosmic'] },
  cyber: { name: 'Circuit', color: '#8fc8ff', strong: ['electric', 'dream'], weak: ['nature', 'toxic'] },
  chaos: { name: 'Chaos', color: '#ff7fd0', strong: ['time', 'cosmic'], weak: ['celestial', 'light'] },
};

export function stageForXp(xp = 0) {
  let stage = STAGES[0];
  for (const s of STAGES) if (xp >= s.xp) stage = s;
  return stage;
}

/* ── skills ───────────────────────────────────────────────────── */

export const SKILLS = {
  'Double Jump': { icon: '⇈', blurb: 'One extra hop in mid-air.' },
  'Air Glide': { icon: '☁', blurb: 'Hold jump to float on fluff wings.' },
  'Magnet Aura': { icon: '⌾', blurb: 'Collectibles lean toward you.' },
  'Coin Burst': { icon: '✦', blurb: 'Every candy star is worth extra.' },
  'Speed Dash': { icon: '»', blurb: 'Runs a little hotter than the rest.' },
  'Crystal Vision': { icon: '◈', blurb: 'Crystals count double.' },
  'Frost Shield': { icon: '❄', blurb: 'Starts each run shielded.' },
  'Toxic Nova': { icon: '☢', blurb: 'First hit is burned away.' },
  'Star Storm': { icon: '★', blurb: 'Combo multiplier climbs faster.' },
  'Celestial Flight': { icon: '✧', blurb: 'Glides over the first stretch.' },
  'Rainbow Bounce': { icon: '🌈', blurb: 'Double tap to bounce and vacuum up nearby rewards.' },
  'Sweet Attraction': { icon: '🍬', blurb: 'Collectibles drift toward you all run long.' },
};

/* ── realms (each is a biome) ─────────────────────────────────── */

const realm = (id, name, biome, pal, weather, blurb) => ({
  id, name, biome, blurb, weather,
  grass: pal.grass, grassAlt: pal.grassAlt, dirt: pal.dirt, rock: pal.rock,
  rockDark: pal.rockDark, leaf: pal.leaf, leafDark: pal.leafDark,
  blossom: pal.blossom, crystal: pal.crystal, sky: pal.sky, fog: pal.fog,
});

export const BIOMES = [
  realm('candy', 'Sugar Shores', 'Cake Cliffs',
    { grass: '#ffc8e6', grassAlt: '#f5abd8', dirt: '#e8a47f', rock: '#ff9ecf', rockDark: '#d96eaa', leaf: '#ff78ad', leafDark: '#e65791', blossom: '#fff0f8', crystal: '#8fd8ff', sky: '#ffd6ea', fog: '#ffe0f0' },
    ['Gumball Rain', 'Popcorn Rain', 'Gummy Bear Rain', 'Sprinkle Squall', 'Gumdrop Shower'], 'Icing-pink cliffs, peppermint groves, and a trail of sugar stars.'),
  realm('sugarcloud', 'Sugarcloud Castle', 'Rainbow Cloud Kingdom',
    { grass: '#ffd3ec', grassAlt: '#f2c2e4', dirt: '#c9a0dc', rock: '#c9b4f2', rockDark: '#9d7fd0', leaf: '#ffb0dc', leafDark: '#c98ff0', blossom: '#ffffff', crystal: '#8ff0ff', sky: '#d9b8f2', fog: '#ffe2f6' },
    ['Rainbow Rain', 'Sprinkle Squall', 'Candy Snow'], 'Pastel castles on fluffy clouds, under a wide rainbow and a road of candy.'),
  realm('prismatica', 'Prismatic Nebula', 'Painted Star Clouds',
    { grass: '#c58aff', grassAlt: '#a86ef0', dirt: '#5f3a8a', rock: '#b48aff', rockDark: '#7a4fc0', leaf: '#ff8fd0', leafDark: '#c85aac', blossom: '#fff0ff', crystal: '#8ff0ff', sky: '#d06ae8', fog: '#e0a8f0' },
    ['Cosmic Eclipses', 'Rainbow Rain', 'Starfall'], 'A rainbow nebula of painted smoke, with stars in every colour of the sky.'),
  realm('spectrum', 'Spectrum Sky', 'Star Cloud Sea',
    { grass: '#ffc6ee', grassAlt: '#f0a8de', dirt: '#a86ab0', rock: '#a89aff', rockDark: '#6f5ac0', leaf: '#ff9ed8', leafDark: '#c06ac0', blossom: '#ffe0ff', crystal: '#ffd6ff', sky: '#b07ae0', fog: '#f0b8e8' },
    ['Aurora Winds', 'Rainbow Rain', 'Starfall'], 'Pink cloud banks under a wide rainbow, lit by a hundred falling stars.'),
  realm('opalmoon', 'Opal Moon Bay', 'Rose Mirror Sea',
    { grass: '#ffd6ec', grassAlt: '#f5bde0', dirt: '#b98ac8', rock: '#f0c6f0', rockDark: '#b98ac8', leaf: '#ffa8d8', leafDark: '#d078b0', blossom: '#fff0fa', crystal: '#c6f6ff', sky: '#ffd0ea', fog: '#ffe4f4' },
    ['Sea Spray', 'Bubble Bloom', 'Mirror Haze'], 'A pink glass sea under a huge opal moon, with soft clouds on the water.'),
  realm('lullaby', 'Lullaby Stars', 'Starry Dream Skies',
    { grass: '#c6d8ff', grassAlt: '#a8c0f8', dirt: '#8a7ac0', rock: '#c6b8ff', rockDark: '#8a7ac8', leaf: '#ffc6e8', leafDark: '#d88ac0', blossom: '#fff0ff', crystal: '#ffd6f0', sky: '#c6c0ff', fog: '#e0d8ff' },
    ['Starfall', 'Aurora Winds', 'Wish Showers'], 'A pastel hush of blue and pink, where white stars and little hearts drift between sleepy clouds.'),
  realm('silkveil', 'Silk Veil Nebula', 'Marbled Lilac Smoke',
    { grass: '#a888e8', grassAlt: '#8a6ad8', dirt: '#4a2a80', rock: '#b8a8ff', rockDark: '#6a4ab0', leaf: '#8ac0ff', leafDark: '#5a8ae0', blossom: '#f0e8ff', crystal: '#8ae8ff', sky: '#a888f0', fog: '#d0c0f8' },
    ['Starfall', 'Aurora Winds', 'Meteor Showers'], 'Lilac and blue smoke folds over itself, and every fold holds a little starlight.'),
  realm('starwish', 'Starwish Night', 'Wishing Star Field',
    { grass: '#7a90e8', grassAlt: '#6a7ad8', dirt: '#2a2a70', rock: '#a8b0ff', rockDark: '#4a4a9a', leaf: '#ffb8e8', leafDark: '#c07ac8', blossom: '#f0f0ff', crystal: '#a8f0ff', sky: '#5a70e0', fog: '#a8b0f0' },
    ['Starfall', 'Wish Showers', 'Meteor Showers'], 'A deep blue night where the stars come down as little candy shapes.'),
  realm('rainbowveil', 'Rainbow Veil', 'Deep Rainbow Stars',
    { grass: '#6a5ab8', grassAlt: '#5a4aa8', dirt: '#2a1a58', rock: '#9a8ad8', rockDark: '#4a3a88', leaf: '#8ae8c0', leafDark: '#4a9a80', blossom: '#e8e0ff', crystal: '#9af0ff', sky: '#4a3a9a', fog: '#a898e0' },
    ['Meteor Showers', 'Starfall', 'Cosmic Eclipses'], 'One wide rainbow band cuts through a dark field of quiet stars.'),
  realm('sorbetcloud', 'Sorbet Skies', 'Rainbow Cloud Drift',
    { grass: '#c6f0ff', grassAlt: '#a8e0f8', dirt: '#8aa8c8', rock: '#e0d0ff', rockDark: '#a890c8', leaf: '#ffd0ec', leafDark: '#d890b8', blossom: '#ffffff', crystal: '#fff0c0', sky: '#ffe0f0', fog: '#fff0fa' },
    ['Sea Spray', 'Rainbow Rain', 'Candy Snow'], 'Tall pastel cloud towers in mint, peach and pink, soft as sorbet.'),
  realm('toybox', 'Toybox Terrace', 'Block Toy Hills',
    { grass: '#bff0d8', grassAlt: '#a8e0c8', dirt: '#e8b884', rock: '#ffc6d8', rockDark: '#d8909f', leaf: '#8fd8f0', leafDark: '#5aa8c8', blossom: '#fff6c8', crystal: '#ffb84a', sky: '#cfe8ff', fog: '#e8f4ff' },
    ['Gumball Rain', 'Popcorn Rain', 'Sparkle Rain'], 'A sunny playroom hillside of toy bricks, wooden trains and balloons on strings.'),
  realm('pastelcloudway', 'Pastel Cloudway', 'Rainbow Cloud Road',
    { grass: '#f6e7ff', grassAlt: '#ffd6e7', dirt: '#c8b8e8', rock: '#d8c8ff', rockDark: '#a898d0', leaf: '#ff9ecd', leafDark: '#e078aa', blossom: '#ffffff', crystal: '#7ce8ff', sky: '#b8b5ff', fog: '#f7d9ec' },
    ['Rainbow Rain', 'Sparkle Rain', 'Candy Snow'], 'A lavender cloud road with a wide rainbow and a castle on every hill.'),
  realm('berryswirl', 'Berry Swirl Sunset', 'Berry Sunset Hills',
    { grass: '#ffe3f1', grassAlt: '#ffc8dc', dirt: '#e08a9a', rock: '#ffb8c8', rockDark: '#e08098', leaf: '#ff9ec0', leafDark: '#e070a0', blossom: '#fff0f6', crystal: '#ffd166', sky: '#ff9a9e', fog: '#fbc2eb' },
    ['Gumball Rain', 'Sprinkle Squall', 'Popcorn Rain'], 'A warm peach sky over berry swirls, sugar scoops and soft pink hills.'),
  realm('starlightcrochet', 'Starlight Crochet Cosmos', 'Crochet Star Cosmos',
    { grass: '#dcd6ff', grassAlt: '#c8b8f8', dirt: '#5a4a9a', rock: '#a898e0', rockDark: '#6a5acd', leaf: '#cfc6ff', leafDark: '#8f84d0', blossom: '#fff6d8', crystal: '#ffeaa7', sky: '#3b2d71', fog: '#6a5acd' },
    ['Starfall', 'Aurora Winds', 'Wish Showers'], 'A deep purple night of wool stars, a crochet moon and a stitched sun.'),
  realm('sugarrush', 'Sugar Rush Grand Prix', 'Candy Raceway',
    { grass: '#fff5fb', grassAlt: '#ffe6d8', dirt: '#e8b088', rock: '#ffd0b8', rockDark: '#d09888', leaf: '#8ff0e8', leafDark: '#4ac8c0', blossom: '#fff0c8', crystal: '#5efce8', sky: '#70e1f5', fog: '#fceabb' },
    ['Popcorn Rain', 'Sparkle Rain', 'Rainbow Rain'], 'A fast mint and gold raceway of candy hurdles, flag poles and sugar pads.'),
  // The four newest realms: gumdrop swamp, glow meadow, ice field and spice canyon.
  realm('bubblegumbayou', 'Bubblegum Bayou', 'Gumdrop Swamp',
    { grass: '#ffd6ef', grassAlt: '#ffc0e4', dirt: '#c89ac0', rock: '#e0a8d8', rockDark: '#b878b8', leaf: '#8ff0d0', leafDark: '#4ac8b0', blossom: '#fff0fb', crystal: '#9ff0ff', sky: '#ffc8e8', fog: '#ffd8f0' },
    ['Bubble Bloom', 'Gumball Rain', 'Mirror Haze'], 'A pink swamp of gumdrop reeds, glass water and slow drifting bubbles.'),
  realm('neonnectar', 'Neon Nectar Meadow', 'Glowfire Meadow',
    { grass: '#c6ff8a', grassAlt: '#a8f06a', dirt: '#6aa85a', rock: '#7ae0c0', rockDark: '#3aa890', leaf: '#ff6fd8', leafDark: '#d03fa8', blossom: '#fff6a8', crystal: '#7cffe8', sky: '#3a2a6e', fog: '#5a4a9a' },
    ['Firefly Drift', 'Aurora Winds', 'Sparkle Rain'], 'A violet night meadow of glowing nectar flowers and drifting fireflies.'),
  realm('opaltundra', 'Opal Tundra', 'Aurora Ice Field',
    { grass: '#e8f6ff', grassAlt: '#d0ecff', dirt: '#a8c8e0', rock: '#cfe8ff', rockDark: '#9db8d8', leaf: '#bff0ff', leafDark: '#7ac8e8', blossom: '#ffffff', crystal: '#a8f0ff', sky: '#bfe6ff', fog: '#dcf2ff' },
    ['Aurora Winds', 'Candy Snow', 'Mirror Haze'], 'A wide white ice field under a mint aurora and slow falling snow.'),
  realm('cinnamonspire', 'Cinnamon Spire', 'Spice Canyon',
    { grass: '#ffdca8', grassAlt: '#ffc888', dirt: '#c07a4a', rock: '#e8a868', rockDark: '#b06a3a', leaf: '#ff9a6a', leafDark: '#d06a3a', blossom: '#fff0d0', crystal: '#ffe08a', sky: '#ffb080', fog: '#ffd0a8' },
    ['Popcorn Rain', 'Sparkle Rain', 'Gumball Rain'], 'Warm amber spires of cinnamon rock, dusted with sugar and spice.'),
  // Four more realms: a glass lagoon, a cream peak range, a mint temple and a
  // violet star spiral.
  realm('lagoonlace', 'Lagoon Lace', 'Glass Lagoon',
    { grass: '#d8fff6', grassAlt: '#c0f6e8', dirt: '#8ac8c0', rock: '#a8f0e8', rockDark: '#6ab8b0', leaf: '#8ff0d8', leafDark: '#4ac8b0', blossom: '#ffffff', crystal: '#9ff6ff', sky: '#bff2ff', fog: '#dff8ff' },
    ['Sea Spray', 'Bubble Bloom', 'Mirror Haze'], 'A clear mint lagoon of glass water, lily lace and slow floating pearls.'),
  realm('peachparfait', 'Peach Parfait Peaks', 'Whipped Peak Range',
    { grass: '#ffe4d0', grassAlt: '#ffd0b8', dirt: '#d89878', rock: '#ffc6a8', rockDark: '#d09070', leaf: '#ffb0a0', leafDark: '#d07868', blossom: '#fff4e8', crystal: '#ffd166', sky: '#ffd0b0', fog: '#ffe8d8' },
    ['Sprinkle Squall', 'Candy Snow', 'Popcorn Rain'], 'Peach and cream peaks with whipped cream snow and warm afternoon light.'),
  realm('mintmeridian', 'Mint Meridian', 'Silver Mint Temple',
    { grass: '#d8ffe8', grassAlt: '#c0f6d8', dirt: '#88b8a8', rock: '#c8f6e0', rockDark: '#88c8b0', leaf: '#8ff0c0', leafDark: '#4ac890', blossom: '#ffffff', crystal: '#c8fff0', sky: '#c0f6ff', fog: '#e0fff8' },
    ['Sparkle Rain', 'Aurora Winds', 'Wish Showers'], 'A mint and silver temple line, with ribbons of light between the pillars.'),
  realm('violetvortex', 'Violet Vortex', 'Spiral Star Well',
    { grass: '#e0d0ff', grassAlt: '#d0b8ff', dirt: '#6a4a9a', rock: '#c0a0ff', rockDark: '#8a68c8', leaf: '#ff9ee8', leafDark: '#c86ab8', blossom: '#ffe8ff', crystal: '#c8b0ff', sky: '#b88aff', fog: '#dcc0ff' },
    ['Starfall', 'Cosmic Eclipses', 'Wish Showers'], 'A violet spiral of stars, turning slowly over a field of soft purple light.'),
  // Five more levels: rose reef, lemon grove, frost fern, amber woods, pearl pier.
  realm('rosereef', 'Rose Reef', 'Coral Garden',
    { grass: '#ffd8e4', grassAlt: '#ffc0d4', dirt: '#e08aa0', rock: '#ffb0c8', rockDark: '#d07890', leaf: '#ff9eb8', leafDark: '#d07090', blossom: '#fff4f8', crystal: '#ffd0e0', sky: '#ffc6d8', fog: '#ffe0ea' },
    ['Sea Spray', 'Bubble Bloom', 'Mirror Haze'], 'A rose coral garden of soft fans, pink water and slow pearls.'),
  realm('lemonlane', 'Lemon Lane', 'Citrus Grove',
    { grass: '#fff6c0', grassAlt: '#ffeaa0', dirt: '#d8c070', rock: '#fff2a8', rockDark: '#d0b858', leaf: '#c6f070', leafDark: '#8fc040', blossom: '#ffffff', crystal: '#fff0a0', sky: '#fff0b8', fog: '#fff8d8' },
    ['Sun Shower', 'Golden Pollen', 'Sparkle Rain'], 'A warm lemon grove of round trees, citrus slices and honey light.'),
  realm('frostfern', 'Frost Fern', 'Winter Fern Gully',
    { grass: '#d8f0ff', grassAlt: '#c0e8f8', dirt: '#8ab0c8', rock: '#c0e8ff', rockDark: '#88b8d8', leaf: '#8ff0d0', leafDark: '#4ac0a8', blossom: '#ffffff', crystal: '#bff6ff', sky: '#c6e8ff', fog: '#e4f6ff' },
    ['Candy Snow', 'Aurora Winds', 'Mirror Haze'], 'Frosted ferns under a pale aurora, with snow on every frond.'),
  realm('amberautumn', 'Amber Autumn', 'Sugar Maple Woods',
    { grass: '#ffe0b0', grassAlt: '#ffcc90', dirt: '#c08048', rock: '#ffc070', rockDark: '#b07038', leaf: '#ff9a4a', leafDark: '#c0602a', blossom: '#fff0c8', crystal: '#ffd166', sky: '#ffc890', fog: '#ffe0c0' },
    ['Petal Storm', 'Sun Shower', 'Popcorn Rain'], 'Amber and gold maple woods, with sugar leaves drifting down.'),
  realm('pearlpier', 'Pearl Pier', 'Shell Harbour',
    { grass: '#e8f8ff', grassAlt: '#d8f0fa', dirt: '#a8c0c8', rock: '#e0f8ff', rockDark: '#a0c0cc', leaf: '#bff0ff', leafDark: '#7ac8e0', blossom: '#ffffff', crystal: '#e8ffff', sky: '#d8f4ff', fog: '#f0fcff' },
    ['Sea Spray', 'Bubble Bloom', 'Sparkle Rain'], 'A pearl-white harbour of shell arches, calm water and bright sky.'),
  // Four more realms: a glitter swirl, a ribbon sky, a moon drift and a
  // candyfloss nebula, each painted from its own picture.
  realm('glitterswirl', 'Glitter Swirl', 'Rainbow Glitter Swirl',
    { grass: '#ffb0e0', grassAlt: '#ff98d8', dirt: '#b05ac0', rock: '#ffd0f0', rockDark: '#c05aa8', leaf: '#8ff0c0', leafDark: '#4ac8a0', blossom: '#fff0b8', crystal: '#ffd166', sky: '#ff9ad8', fog: '#ffd0f0' },
    ['Rainbow Rain', 'Sparkle Rain', 'Candy Snow'], 'A wide rainbow swirl of sugar icing, shot through with gold glitter.'),
  realm('iridescent', 'Iridescent Ribbons', 'Ribbon Light Sky',
    { grass: '#c6f0ff', grassAlt: '#d8e8ff', dirt: '#a88ad8', rock: '#e0d0ff', rockDark: '#b0a0e0', leaf: '#ffd0f0', leafDark: '#d8a0d8', blossom: '#ffffff', crystal: '#8ff0ff', sky: '#b8e0ff', fog: '#e8e0ff' },
    ['Rainbow Rain', 'Aurora Winds', 'Wish Showers'], 'Long bright ribbons of light, bent over soft pink cloud banks.'),
  realm('candymoon', 'Candy Moon Drift', 'Cotton Moon Skies',
    { grass: '#ffb8e0', grassAlt: '#ffa0d8', dirt: '#c078b0', rock: '#ffd0f0', rockDark: '#d088c0', leaf: '#8ff0ff', leafDark: '#4ac8e0', blossom: '#ffffff', crystal: '#bff6ff', sky: '#ff8fd8', fog: '#ffd0f8' },
    ['Starfall', 'Candy Snow', 'Wish Showers'], 'Pink and mint clouds under a thin crescent moon, drifting all night.'),
  realm('candyfloss', 'Candyfloss Nebula', 'Pastel Cloud Nebula',
    { grass: '#d8c8ff', grassAlt: '#c8b8ff', dirt: '#8a6ab0', rock: '#e0d8ff', rockDark: '#a898d0', leaf: '#ffd0c0', leafDark: '#d8a0a0', blossom: '#fff0d8', crystal: '#ffe0a0', sky: '#b8a8ff', fog: '#ded0ff' },
    ['Starfall', 'Cosmic Eclipses', 'Sparkle Rain'], 'Pastel candyfloss clouds that glow like a rainbow nebula, full of stars.'),
  // Four more realms: a sparkle galaxy, a gummy star sky, a candy fruit
  // garden and a crochet cosmos, each painted from its own picture.
  realm('starglitter', 'Starglitter Galaxy', 'Pastel Sparkle Cosmos',
    { grass: '#ffb8e8', grassAlt: '#ffa0d8', dirt: '#b06ac0', rock: '#e0c0ff', rockDark: '#a880d0', leaf: '#8fe8ff', leafDark: '#4ab8e0', blossom: '#fff0c0', crystal: '#ffd166', sky: '#ff9ad8', fog: '#ffd0f0' },
    ['Starfall', 'Wish Showers', 'Sparkle Rain'], 'A pink and blue sky of gold moons, ringed planets and glitter dust.'),
  realm('gummystars', 'Gummy Star Sky', 'Glossy Star Drift',
    { grass: '#d8c8ff', grassAlt: '#c8b8ff', dirt: '#8a7ac0', rock: '#ffe0f8', rockDark: '#c8a8d8', leaf: '#a8e8ff', leafDark: '#68b8e0', blossom: '#fff6c0', crystal: '#ffe08a', sky: '#c8b0ff', fog: '#e8d8ff' },
    ['Sparkle Rain', 'Starfall', 'Candy Snow'], 'Round gummy stars in every pastel colour, floating over a soft violet sky.'),
  realm('fruitparade', 'Pastel Fruit Parade', 'Candy Fruit Garden',
    { grass: '#e0d8ff', grassAlt: '#d0c8ff', dirt: '#a898c0', rock: '#ffd0e0', rockDark: '#d0a0b8', leaf: '#a8f0a8', leafDark: '#68c078', blossom: '#fff0f0', crystal: '#ffe08a', sky: '#e8d8ff', fog: '#f4e8ff' },
    ['Petal Storm', 'Sun Shower', 'Sparkle Rain'], 'A lilac garden of glassy strawberries, cherries and bright fruit slices.'),
  realm('woolcosmos', 'Woolly Cosmos', 'Crochet Space Clouds',
    { grass: '#ffd0e8', grassAlt: '#ffc0dc', dirt: '#c090b0', rock: '#e0d8ff', rockDark: '#b0a0d0', leaf: '#a8e0ff', leafDark: '#68b0d8', blossom: '#fff0c8', crystal: '#ffe8a0', sky: '#b8c8ff', fog: '#ffe0f0' },
    ['Starfall', 'Aurora Winds', 'Wish Showers'], 'A wool sky of smiling moons, stitched suns and rainbow crochet clouds.'),
  // Four more realms: a marshmallow swirl, a buttercream rainbow, a wool
  // rainbow cloud and a cuddle cloud garden, each painted from its picture.
  realm('mallowswirl', 'Mallow Swirl', 'Pink Marshmallow Swirl',
    { grass: '#ffb0dc', grassAlt: '#ff98cc', dirt: '#c07ab8', rock: '#ffc8f0', rockDark: '#c890c8', leaf: '#a8d8ff', leafDark: '#6898e0', blossom: '#fff0f8', crystal: '#ffd0f0', sky: '#ffa8dc', fog: '#ffd0f0' },
    ['Sparkle Rain', 'Candy Snow', 'Rainbow Rain'], 'A pink and blue marshmallow swirl, thick with sugar stars and soft puffs.'),
  realm('creamrainbow', 'Cream Rainbow', 'Buttercream Rainbow Swirl',
    { grass: '#ffe0f0', grassAlt: '#ffd0e8', dirt: '#d8a8b8', rock: '#e8f0c0', rockDark: '#b8c898', leaf: '#a8e8d8', leafDark: '#68c0b0', blossom: '#fffaf0', crystal: '#ffe8a0', sky: '#ffc8e8', fog: '#fff0f8' },
    ['Petal Storm', 'Sun Shower', 'Sprinkle Squall'], 'Wide bands of soft buttercream in cream, mint, pink and lilac.'),
  realm('woolrainbow', 'Wool Rainbow Clouds', 'Crochet Rainbow Clouds',
    { grass: '#ffd8c8', grassAlt: '#ffc8b8', dirt: '#c09888', rock: '#e8e0ff', rockDark: '#b0a8d0', leaf: '#c8f0c0', leafDark: '#88c088', blossom: '#fff6e0', crystal: '#ffe8b0', sky: '#b8d0ff', fog: '#ffe8e0' },
    ['Wish Showers', 'Starfall', 'Aurora Winds'], 'Wool clouds and a stitched rainbow, with a moon and a sun that both smile.'),
  realm('cuddlecloud', 'Cuddle Cloud Garden', 'Kawaii Cloud Garden',
    { grass: '#ffd0e8', grassAlt: '#ffc0dc', dirt: '#c090c0', rock: '#e8f4ff', rockDark: '#b0c8e0', leaf: '#a8e8ff', leafDark: '#68b8e0', blossom: '#fff4d8', crystal: '#ffe08a', sky: '#e8c8ff', fog: '#ffe4f4' },
    ['Gumball Rain', 'Sparkle Rain', 'Petal Storm'], 'Smiling clay clouds, fat hearts and bright rainbows over a lilac lawn.'),
  realm('cake', 'Cake Kingdom', 'Layer Cake Hills',
    { grass: '#ffe9c9', grassAlt: '#ffd9b0', dirt: '#d99a6c', rock: '#ffc2d8', rockDark: '#e08fb4', leaf: '#ff9ec7', leafDark: '#d9759f', blossom: '#fff6e0', crystal: '#ffd36e', sky: '#ffe6f0', fog: '#fff1f6' },
    ['Sprinkle Squall', 'Popcorn Rain', 'Gumball Rain'], 'Tiered cakes, frosting rivers and a trail you can eat.'),
  realm('palmie', 'Palmie Plains', 'Sunlit Palm Grove',
    { grass: '#8ddd59', grassAlt: '#71ca48', dirt: '#d5a66b', rock: '#e7bd83', rockDark: '#aa794b', leaf: '#42b85a', leafDark: '#278c50', blossom: '#ffe49a', crystal: '#74d9ec', sky: '#c3ecc0', fog: '#d6f0cf' },
    ['Sparkle Rain', 'Rainbow Winds'], 'A breezy green island lined with friendly little palms.'),
  realm('radioactive', 'Radioactive Wasteland', 'Toxic Swamps',
    { grass: '#b6e84a', grassAlt: '#9fd83a', dirt: '#6a7a3a', rock: '#8fae4a', rockDark: '#5f7a2a', leaf: '#c6ff4a', leafDark: '#8fbf2a', blossom: '#e0ff7a', crystal: '#c6ff4a', sky: '#8dff4f', fog: '#b3ff85' },
    ['Toxic Fog', 'Meteor Showers'], 'Glow-green swamps that hum at night.'),
  realm('crystal', 'Crystal Caverns', 'Crystal Forests',
    { grass: '#7ef0d6', grassAlt: '#63e0c6', dirt: '#6a7ac0', rock: '#8fa8e8', rockDark: '#5f78c0', leaf: '#7ee8d8', leafDark: '#5fc0b8', blossom: '#c6fff6', crystal: '#8ff0ff', sky: '#a6efff', fog: '#c3f6ff' },
    ['Crystal Blizzards', 'Sparkle Rain'], 'A forest that rings when the wind finds it.'),
  realm('frost', 'Frosty Fields', 'Frozen Lakes',
    { grass: '#dff6ff', grassAlt: '#c6ecff', dirt: '#9fb8d6', rock: '#b0cbe8', rockDark: '#8aa4c8', leaf: '#d8f4ff', leafDark: '#a8d0e8', blossom: '#ffffff', crystal: '#a8f0ff', sky: '#d4ecff', fog: '#e4f4ff' },
    ['Crystal Blizzards', 'Aurora Nights'], 'Snow so still you can hear it settle.'),
  realm('shadow', 'Shadow Hollow', 'Mushroom Jungles',
    { grass: '#8a6ad6', grassAlt: '#7458c0', dirt: '#4a3a72', rock: '#6a55a0', rockDark: '#493a72', leaf: '#9f8fe0', leafDark: '#6a55a8', blossom: '#c6a8ff', crystal: '#9d7bff', sky: '#7f63d6', fog: '#9a83dd' },
    ['Celestial Storms', 'Toxic Fog'], 'Quiet, purple, and full of listening mushrooms.'),
  realm('neon', 'Neon Metropolis', 'Rainbow Canyons',
    { grass: '#4ff0d0', grassAlt: '#3fd8c0', dirt: '#3f4a8a', rock: '#5f6fd6', rockDark: '#3f4fa0', leaf: '#5fffe0', leafDark: '#2fc0b0', blossom: '#ff6fd8', crystal: '#6ff0ff', sky: '#7ee9ff', fog: '#a9d8ff' },
    ['Rainbow Winds', 'Sparkle Rain'], 'A city that never stops humming.'),
  realm('dream', 'Dream Meadows', 'Cotton Candy Mountains',
    { grass: '#dff0ff', grassAlt: '#cbe4ff', dirt: '#b0a8d6', rock: '#c6b8f0', rockDark: '#9a8ac6', leaf: '#d6e8ff', leafDark: '#a8c0ee', blossom: '#ffc6ea', crystal: '#e0d0ff', sky: '#f2d8ff', fog: '#f6e6ff' },
    ['Aurora Nights', 'Rainbow Winds'], 'Where naps go when they grow up.'),
  realm('spirit', 'Spirit Forest', 'Star Gardens',
    { grass: '#b0f0c0', grassAlt: '#98e0ac', dirt: '#7aa88a', rock: '#9fc6b0', rockDark: '#7aa08c', leaf: '#c6ffd6', leafDark: '#8fd0a0', blossom: '#e0fff0', crystal: '#c6fff6', sky: '#bfe9c8', fog: '#d3efd8' },
    ['Toxic Fog', 'Aurora Nights'], 'Lanterns that light themselves for visitors.'),
  realm('sky', 'Sky Kingdom', 'Floating Islands',
    { grass: '#dff6ff', grassAlt: '#c6ecff', dirt: '#a8c6e8', rock: '#c6d8f0', rockDark: '#9fb2d6', leaf: '#e0f4ff', leafDark: '#b0d4ea', blossom: '#ffffff', crystal: '#c6f6ff', sky: '#cbe8ff', fog: '#e0f2ff' },
    ['Rainbow Rain', 'Aurora Nights'], 'Islands stacked all the way to the clouds.'),
  realm('ocean', 'Ocean Depths', 'Crystal Valleys',
    { grass: '#8ff0e0', grassAlt: '#6fd8c8', dirt: '#2f6f8a', rock: '#3f8fa8', rockDark: '#266a80', leaf: '#8ff0e0', leafDark: '#4fbfb0', blossom: '#d8fffa', crystal: '#8ff0ff', sky: '#8fdcef', fog: '#aee8f5' },
    ['Sparkle Storms', 'Crystal Blizzards'], 'Sunlight in stripes, whales in the distance.'),
  realm('desert', 'Desert Dunes', 'Mirage Sands',
    { grass: '#d9bf83', grassAlt: '#c9a968', dirt: '#9a744e', rock: '#e4c995', rockDark: '#9b784e', leaf: '#83a75a', leafDark: '#587d45', blossom: '#ffe6a1', crystal: '#9ed9e6', sky: '#ffd88c', fog: '#ffe3b0' },
    ['Sandstorm', 'Meteor Showers'], 'Golden dunes, sun-baked stone, and hardy cacti.'),
  realm('volcano', 'Volcano Valley', 'Cinder Crags',
    { grass: '#6d493f', grassAlt: '#53342f', dirt: '#432c2a', rock: '#a84a2a', rockDark: '#391d1b', leaf: '#ffb07a', leafDark: '#d06a3a', blossom: '#ffd36e', crystal: '#ff7542', sky: '#ff9c66', fog: '#ffb58a' },
    ['Meteor Showers', 'Toxic Fog'], 'A scorched valley of tiny smoking cones and glowing magma cracks.'),
  realm('temple', 'Celestial Temple', 'Celestial Clouds',
    { grass: '#fff2c9', grassAlt: '#ffe6a8', dirt: '#c6a870', rock: '#e0d0a8', rockDark: '#b8a880', leaf: '#fff6d0', leafDark: '#d8c690', blossom: '#fff8e0', crystal: '#fff0a8', sky: '#ffedb4', fog: '#fff3d0' },
    ['Celestial Storms', 'Aurora Nights'], 'Bells that ring without wind.'),
  realm('galaxy', 'Galaxy Frontier', 'Galaxy Gardens',
    { grass: '#a89aff', grassAlt: '#8f7ae6', dirt: '#3f3a8a', rock: '#5f52a8', rockDark: '#3a2f7a', leaf: '#c6b8ff', leafDark: '#8f7ae6', blossom: '#ffd6ff', crystal: '#c6d8ff', sky: '#6b5cc9', fog: '#8678dd' },
    ['Cosmic Eclipses', 'Meteor Showers'], 'The last quiet place before the rift.'),
  realm('rift', 'Time Rift', 'Rainbow Cliffs',
    { grass: '#e0d8f0', grassAlt: '#cfc6e6', dirt: '#7a6a9a', rock: '#9a8ac6', rockDark: '#6a5a96', leaf: '#e8e0ff', leafDark: '#b8a8e0', blossom: '#ffd6ff', crystal: '#e0d6ff', sky: '#d6c2ff', fog: '#e4d6ff' },
    ['Time Distortions', 'Celestial Storms'], 'Yesterday is just up the path.'),
  realm('creator', 'Creator Realm', 'Cotton Candy Mountains',
    { grass: '#ffffff', grassAlt: '#fff2ff', dirt: '#d8c0e8', rock: '#f0e0ff', rockDark: '#c6a8d8', leaf: '#ffffff', leafDark: '#e0c8f0', blossom: '#ffe0ff', crystal: '#ffffff', sky: '#fff8ff', fog: '#fdf0ff' },
    ['Celestial Storms', 'Rainbow Rain'], 'Where the stars are signed before they fall.'),
  realm('farland', 'Farland Flora', 'Alien Gardens',
    { grass: '#4bb9d8', grassAlt: '#3898bb', dirt: '#273765', rock: '#5364b8', rockDark: '#353c7c', leaf: '#6be887', leafDark: '#39b96b', blossom: '#c8efff', crystal: '#ae83ff', sky: '#5f43b5', fog: '#7a5fc8' },
    ['Cosmic Eclipses', 'Rainbow Rain'], 'Purple grass and pink alien trees on a world that is not ours.'),
  realm('donut', 'Donut Gardens', 'Frosted Ringlands',
    { grass: '#ffc7a6', grassAlt: '#f5aa91', dirt: '#bd7858', rock: '#e8a77d', rockDark: '#a75c4d', leaf: '#f278a2', leafDark: '#c95183', blossom: '#fff0d6', crystal: '#ffe078', sky: '#ffe0c9', fog: '#ffd8d0' },
    ['Gumball Rain', 'Popcorn Rain', 'Gummy Bear Rain', 'Gumdrop Shower', 'Sprinkle Squall'], 'Frosted donut arches rise over warm chocolate rivers and sprinkle-covered paths.'),
  realm('chocolate', 'Chocolate Swirl', 'Cocoa Spiral Basin',
    { grass: '#a96e50', grassAlt: '#8d563e', dirt: '#4e2c25', rock: '#9a6652', rockDark: '#53342d', leaf: '#d99b69', leafDark: '#a96649', blossom: '#ffe0b0', crystal: '#ffd06e', sky: '#d9a479', fog: '#e0b593' },
    ['Chocolate Chip Rain', 'Popcorn Rain', 'Gummy Bear Rain', 'Gumball Rain', 'Caramel Drizzle'], 'A rich cocoa canyon ribboned with vanilla cream and glossy caramel.'),
  realm('lollipop', 'Lollipop Grove', 'Swirlstick Forest',
    { grass: '#9fe58b', grassAlt: '#7cd47e', dirt: '#b27b62', rock: '#e68ab5', rockDark: '#a85684', leaf: '#54c88a', leafDark: '#319b71', blossom: '#fff2ac', crystal: '#87eaff', sky: '#ffd6ef', fog: '#e6fff2' },
    ['Gumball Rain', 'Popcorn Rain', 'Gummy Bear Rain', 'Lollipop Drizzle', 'Sprinkle Squall'], 'A bright candy forest where giant striped lollipops sway like trees.'),
  realm('gummy', 'Gumdrop Lagoon', 'Jellybean Marsh',
    { grass: '#94dfc0', grassAlt: '#73cfae', dirt: '#8f6c91', rock: '#c18bd4', rockDark: '#805b9b', leaf: '#79d99c', leafDark: '#4eae7e', blossom: '#ffe2f2', crystal: '#8ff0ff', sky: '#d3fff0', fog: '#e6fff6' },
    ['Gumball Rain', 'Popcorn Rain', 'Gummy Bear Rain', 'Gumdrop Shower', 'Jellybean Drizzle'], 'Bouncy gumdrop hills surround a shimmering lagoon of fruit jelly.'),
  realm('spaghetti', 'Spaghetti Skies', 'Pasta Cloudlands',
    { grass: '#f5cf73', grassAlt: '#e8b955', dirt: '#ad573b', rock: '#d99d57', rockDark: '#874431', leaf: '#69ad64', leafDark: '#43804c', blossom: '#fff0bd', crystal: '#ff9d59', sky: '#ffdaa6', fog: '#f6cfa2' },
    ['Meatball Rain', 'Parmesan Flurries'], 'Follow a winding spaghetti trail beneath clouds that rain bouncing meatballs.'),
  realm('caneforest', 'Candy Cane Forest', 'Peppermint Pines',
    { grass: '#d5ffe8', grassAlt: '#b9f2d3', dirt: '#c78f9e', rock: '#ff93b4', rockDark: '#c94f76', leaf: '#ff6f97', leafDark: '#d81e57', blossom: '#fff4f8', crystal: '#8ff0d0', sky: '#ffe3ef', fog: '#ffd7e6' },
    ['Peppermint Flurries', 'Sprinkle Squall', 'Candy Storms'], 'A whole forest of peppermint trunks and candy cane hooks, dusted with icing snow.'),
  realm('chocolatelava', 'Chocolate Lava', 'Molten Cocoa Floes',
    { grass: '#6b3a26', grassAlt: '#542b1c', dirt: '#3a1d14', rock: '#8a3f22', rockDark: '#4a1d12', leaf: '#ff8a3a', leafDark: '#d1420f', blossom: '#ffcf6a', crystal: '#ffa63c', sky: '#ffb178', fog: '#ff9a63' },
    ['Caramel Drizzle', 'Meteor Showers', 'Chocolate Chip Rain'], 'Molten chocolate rivers, cotton-candy trees glowing like lava, and chocolate bars you can ride.'),
  realm('luckygalaxy', 'Lucky Galaxy', 'Charm Constellation Sea',
    { grass: '#8ff0e8', grassAlt: '#7fd8e0', dirt: '#9aa8e8', rock: '#c6a8ff', rockDark: '#7a63c9', leaf: '#ffb3e6', leafDark: '#c68cff', blossom: '#fff0ff', crystal: '#8ff0ff', sky: '#9adcff', fog: '#ffd6ef' },
    ['Aurora Nights', 'Rainbow Rain', 'Sparkle Rain'], 'A pastel galaxy sea of stars, crescent-moon trees, and a lucky horseshoe that launches you in.'),
  realm('berry', 'Bramble Berry', 'Strawberry Brambles',
    { grass: '#ffb3c7', grassAlt: '#ff9db6', dirt: '#8a3f52', rock: '#d94f74', rockDark: '#9c2b48', leaf: '#5fd08a', leafDark: '#2f9a5c', blossom: '#fff0f4', crystal: '#ff6f9c', sky: '#ffe0ea', fog: '#ffd0dd' },
    ['Gumdrop Shower', 'Sprinkle Squall'], 'Strawberry hills, blueberry brambles to duck through and jam slides that pour between the vines.'),
  realm('citrus', 'Citrus Grove', 'Lemon Orchard',
    { grass: '#f7e88a', grassAlt: '#eed86b', dirt: '#c98a3a', rock: '#f0a83a', rockDark: '#b06b1c', leaf: '#6fd06a', leafDark: '#3f9c44', blossom: '#fffbe0', crystal: '#ffd24a', sky: '#fff4bf', fog: '#fff0b0' },
    ['Candy Snow', 'Sprinkle Squall'], 'Lemon and orange groves with peel bridges, marmalade rivers and zesty cliffs to dive off.'),
  realm('tropical', 'Tropical Fruit Isle', 'Mango Falls',
    { grass: '#8fe2a8', grassAlt: '#6fd090', dirt: '#a9713f', rock: '#e08a4a', rockDark: '#a1502a', leaf: '#3fc07a', leafDark: '#1f8a52', blossom: '#ffe6a8', crystal: '#ffe27a', sky: '#c8ffe4', fog: '#d8fff0' },
    ['Gumball Rain', 'Parmesan Flurries'], 'Mango cliffs, pineapple towers, and a waterfall slide that carries you down the island.'),
  realm('savanna', 'Sunscar Savanna', 'Acacia Grasslands',
    { grass: '#e8d07a', grassAlt: '#d9bd63', dirt: '#b08a4a', rock: '#d9b878', rockDark: '#a1793f', leaf: '#8fb04a', leafDark: '#6a8a3a', blossom: '#ffe6a0', crystal: '#ffcf5a', sky: '#ffe6b0', fog: '#f5e0b5' },
    ['Dust Devils', 'Golden Pollen', 'Sun Shower'], 'Dry gold grass, flat-topped acacia trees and dust devils that dance along the trail.'),
  realm('bamboo', 'Whisper Bamboo', 'Emerald Bamboo Sea',
    { grass: '#9fe0a8', grassAlt: '#86cf95', dirt: '#7a9a6a', rock: '#a8d8b0', rockDark: '#6f9a78', leaf: '#4fbf6a', leafDark: '#2f8f52', blossom: '#d8ffe0', crystal: '#9ff0c0', sky: '#c6f0d8', fog: '#d8f5e2' },
    ['Bamboo Mist', 'Firefly Drift', 'Monsoon'], 'A jade sea of bamboo that knocks together in the wind and glows with fireflies at dusk.'),
  realm('maple', 'Emberleaf Autumn', 'Maple Woodlands',
    { grass: '#e0a85a', grassAlt: '#cf8f45', dirt: '#8a5a34', rock: '#c98a55', rockDark: '#8a5432', leaf: '#ff8f3a', leafDark: '#d95a22', blossom: '#ffe0a0', crystal: '#ffb85a', sky: '#ffd6a8', fog: '#f2c49a' },
    ['Falling Leaves', 'Maple Gust', 'Dust Devils'], 'Amber forest floors, red and orange canopies, and leaves that never stop falling.'),
  realm('sakura', 'Petal Dawn Vale', 'Cherry Blossom Hills',
    { grass: '#ffd6e6', grassAlt: '#f5c2d6', dirt: '#b9927a', rock: '#ffc6dc', rockDark: '#d98fb0', leaf: '#ff9ec6', leafDark: '#e573a3', blossom: '#fff0f8', crystal: '#ffd0e8', sky: '#ffe0ef', fog: '#ffd8e8' },
    ['Petal Storm', 'Hanami Breeze', 'Sparkle Rain'], 'Soft pink hills under a slow blizzard of cherry petals.'),
  realm('tundra', 'Silver Tundra', 'Frozen Tussock',
    { grass: '#cfd8c0', grassAlt: '#b8c4ab', dirt: '#8a8f7a', rock: '#c6ccc0', rockDark: '#8a8f84', leaf: '#a8bfa0', leafDark: '#7a936f', blossom: '#e8fff0', crystal: '#c6f0ff', sky: '#dff0f4', fog: '#e8f2f5' },
    ['Hail Squall', 'Whiteout', 'Ice Fog'], 'Grey-green tussock grass, bald rocks and a wind that never warms up.'),
  realm('saltflat', 'Glass Marches', 'Mirror Salt Flats',
    { grass: '#f2f6f0', grassAlt: '#e3ebe6', dirt: '#b8b8a8', rock: '#ffffff', rockDark: '#b0b8b0', leaf: '#c6e0d8', leafDark: '#93b8ae', blossom: '#ffffff', crystal: '#c6fff6', sky: '#e6ffff', fog: '#effffb' },
    ['Mirror Haze', 'Brine Rain', 'Sun Shower'], 'Blinding white salt pans that mirror the clouds, cracked into slow hexagons.'),
  realm('coral', 'Coral Cathedral', 'Sunken Reef',
    { grass: '#ffb8c8', grassAlt: '#f59fb5', dirt: '#6a9aa8', rock: '#ff9ec0', rockDark: '#c96a92', leaf: '#7fe8d0', leafDark: '#45bfa8', blossom: '#ffe0f0', crystal: '#8ff0ff', sky: '#9fe8f5', fog: '#c6f5ff' },
    ['Sea Spray', 'Bubble Bloom', 'Sparkle Storms'], 'A drained reef shelf of coral fans and tube sponges, still wet from the tide.'),
  realm('geyser', 'Steamspire Basin', 'Geyser Fields',
    { grass: '#c6d8c0', grassAlt: '#b0c6ab', dirt: '#8a8f7a', rock: '#e0d0a0', rockDark: '#9a8f6a', leaf: '#a8c8a0', leafDark: '#7a9a7a', blossom: '#fff6c6', crystal: '#ffe08a', sky: '#e8f0e8', fog: '#eef4ea' },
    ['Steam Plumes', 'Mineral Rain', 'Hail Squall'], 'Mineral terraces and hissing vents under a permanent low steam.'),
  realm('cloudforest', 'Mistveil Canopy', 'Cloud Forest',
    { grass: '#5fbf8a', grassAlt: '#4fa878', dirt: '#5f7a5a', rock: '#8fb89a', rockDark: '#557a66', leaf: '#3fa86a', leafDark: '#277a4f', blossom: '#d8ffe8', crystal: '#a8f0d0', sky: '#bfe0cf', fog: '#d4ead9' },
    ['Cloud Drizzle', 'Mist Drift', 'Monsoon'], 'Mossy trunks wrapped in cloud, dripping ferns and hanging vines.'),
  realm('riceterrace', 'Rain Terrace', 'Rice Terraces',
    { grass: '#9fe0a0', grassAlt: '#86cf8a', dirt: '#8a7a4a', rock: '#a8c890', rockDark: '#6f8a5a', leaf: '#6fd06a', leafDark: '#3f9c4a', blossom: '#e8ffe0', crystal: '#b8f0e8', sky: '#cfe8d8', fog: '#dcefe2' },
    ['Monsoon', 'Cloud Drizzle', 'Bamboo Mist'], 'Stepped green paddies holding mirrors of the sky between their banks.'),
  realm('biolum', 'Glowtide Bay', 'Bioluminescent Bay',
    { grass: '#4fc8b8', grassAlt: '#3fb0a8', dirt: '#1f5f6a', rock: '#5fe0d0', rockDark: '#2f8a8a', leaf: '#7fffe0', leafDark: '#3fc8b8', blossom: '#d8fff8', crystal: '#7fffe8', sky: '#2fa8b8', fog: '#5fd0d8' },
    ['Glow Tide', 'Bubble Bloom', 'Starfall'], 'A turquoise shoreline where every ripple and mushroom glows in the dark.'),
  realm('obsidian', 'Obsidian Reach', 'Volcanic Glass Fields',
    { grass: '#3a3450', grassAlt: '#2c2840', dirt: '#1f1a2c', rock: '#4a4468', rockDark: '#2a2438', leaf: '#6a5a9a', leafDark: '#4a3f78', blossom: '#c6b8ff', crystal: '#a88fff', sky: '#4a4068', fog: '#5f5480' },
    ['Ash Fall', 'Glass Hail', 'Meteor Showers'], 'Black glass shards and violet seams where the ground cooled too fast.'),
  realm('honeycomb', 'Golden Hive', 'Honeycomb Hollow',
    { grass: '#f5cf73', grassAlt: '#e8b955', dirt: '#a8763a', rock: '#ffd88a', rockDark: '#c68a3a', leaf: '#ffc24a', leafDark: '#d9932a', blossom: '#fff0b0', crystal: '#ffd34a', sky: '#ffecb0', fog: '#fff0c0' },
    ['Honey Drizzle', 'Bee Drift', 'Golden Pollen'], 'Amber comb walls, dripping wax and slow clouds of sleepy bees.'),
  realm('lavender', 'Lavender Hush', 'Lavender Fields',
    { grass: '#cbb8f0', grassAlt: '#b8a3e0', dirt: '#8a7a9a', rock: '#d8c6ff', rockDark: '#9a86c0', leaf: '#a88fe0', leafDark: '#8066bf', blossom: '#f0e0ff', crystal: '#d8b8ff', sky: '#e8d8ff', fog: '#f0e6ff' },
    ['Pollen Drift', 'Lavender Mist', 'Sparkle Rain'], 'Endless rows of purple bloom, soft hills and a haze that smells of summer.'),
  realm('mangrove', 'Rootwater Mangrove', 'Tidal Roots',
    { grass: '#8fb08a', grassAlt: '#7a9a78', dirt: '#5f5a44', rock: '#9a9a7a', rockDark: '#5f5f48', leaf: '#6fa85a', leafDark: '#4a7a3f', blossom: '#d8e8a8', crystal: '#a8e0c0', sky: '#c6d8b8', fog: '#d8e0c8' },
    ['Tide Rise', 'Mud Rain', 'Monsoon'], 'A tangle of stilt roots standing in warm shallow water.'),
  realm('stormpeak', 'Thunder Crags', 'Storm Highlands',
    { grass: '#5f6a8a', grassAlt: '#4f5a78', dirt: '#3a3f52', rock: '#7a86a8', rockDark: '#4a5266', leaf: '#8fa8c6', leafDark: '#6a7fa0', blossom: '#d8e8ff', crystal: '#a8c6ff', sky: '#6a7fa8', fog: '#8fa3c0' },
    ['Thunderstorms', 'Static Rain', 'Hail Squall'], 'Wind-bent ridges and split slate spires under a sky that keeps flashing.'),
  realm('glacier', 'Glacier Fang', 'Blue Ice Caves',
    { grass: '#c6e8f5', grassAlt: '#aad8ec', dirt: '#7a9ab0', rock: '#bfe6f5', rockDark: '#82a8bf', leaf: '#d8f6ff', leafDark: '#a8d8ee', blossom: '#ffffff', crystal: '#8fe8ff', sky: '#cfeeff', fog: '#e0f6ff' },
    ['Ice Fog', 'Avalanche Dust', 'Crystal Blizzards'], 'Ice fangs and blue meltwater caves carved through the glacier.'),
  realm('mesa', 'Painted Mesa', 'Red Rock Badlands',
    { grass: '#d98a5a', grassAlt: '#c97a4a', dirt: '#8a4a30', rock: '#e0a26a', rockDark: '#a8663a', leaf: '#b8a05a', leafDark: '#8a7240', blossom: '#ffe0a8', crystal: '#ff9e5a', sky: '#ffcfa8', fog: '#f0c9a8' },
    ['Red Dust', 'Sun Shower', 'Dust Devils'], 'Banded red rock stacks, dry scrub and long orange shadows.'),
  realm('starlit', 'Starlit Steppe', 'Night Prairie',
    { grass: '#4a4a8a', grassAlt: '#3f3f7a', dirt: '#2f2f52', rock: '#6a6aa8', rockDark: '#454578', leaf: '#8f8fd8', leafDark: '#6a6ab8', blossom: '#fff6c6', crystal: '#ffe27a', sky: '#2f2f6a', fog: '#4a4a80' },
    ['Starfall', 'Aurora Winds', 'Cosmic Eclipses'], 'A night prairie of glowing starflowers and grass that moves like water.'),
  realm('mint', 'Frostmint Springs', 'Mint Pools',
    { grass: '#c6ffe8', grassAlt: '#a8f5d8', dirt: '#8ab8a8', rock: '#c6f0e0', rockDark: '#8fc0b0', leaf: '#8ff0c8', leafDark: '#5fc0a0', blossom: '#f0fffa', crystal: '#c6fff0', sky: '#d8fff2', fog: '#e6fff8' },
    ['Mint Hail', 'Whiteout', 'Ice Fog'], 'Pale mint pools steaming in the cold, ringed with frost crystals.'),
  realm('geode', 'Geode Garden', 'Crystal Geode Caves',
    { grass: '#b88fd8', grassAlt: '#a87ac8', dirt: '#5f4a78', rock: '#c6a8e8', rockDark: '#7a5f9a', leaf: '#d8a8ff', leafDark: '#a878d8', blossom: '#ffe0ff', crystal: '#8ff0ff', sky: '#c6a8f0', fog: '#d8c0f5' },
    ['Crystal Dust', 'Geode Sparks', 'Sparkle Storms'], 'Cracked geodes the size of houses, their crystal interiors catching the light.'),

  /* ── 49 more food and treat realms, so the run has 100 levels ── */
  realm('caramel', 'Caramel Cascades', 'Toffee Terrace',
    { grass: '#e6a94e', grassAlt: '#d3963e', dirt: '#7a4a28', rock: '#e8b877', rockDark: '#a06b33', leaf: '#ffd58a', leafDark: '#d99b3c', blossom: '#fff0c8', crystal: '#ffc861', sky: '#f5cf8e', fog: '#ffe2b5' },
    ['Caramel Drizzle', 'Candy Snow'], 'Warm toffee cliffs with caramel pouring in slow ribbons between the rocks.'),
  realm('waffle', 'Waffle Wolds', 'Buttermilk Ranges',
    { grass: '#f0c079', grassAlt: '#e3ab60', dirt: '#a8703c', rock: '#f5cd8e', rockDark: '#b07f45', leaf: '#e8a95a', leafDark: '#bb7635', blossom: '#fff3d8', crystal: '#ffd98a', sky: '#ffe2b3', fog: '#ffedcd' },
    ['Parmesan Flurries', 'Golden Pollen'], 'Gridded buttermilk hills that crunch underfoot all the way to the ridge.'),
  realm('pancake', 'Pancake Prairie', 'Batter Flats',
    { grass: '#f5d59a', grassAlt: '#e8c384', dirt: '#b98a52', rock: '#f7dcae', rockDark: '#c69a63', leaf: '#dba95f', leafDark: '#a8743c', blossom: '#fff6e2', crystal: '#ffd98f', sky: '#ffeed0', fog: '#fff4e0' },
    ['Caramel Drizzle', 'Golden Pollen'], 'Flat golden stacks that rise in tiers, dripping syrup at every seam.'),
  realm('cupcake', 'Cupcake Cove', 'Frosting Tidepools',
    { grass: '#ffc6df', grassAlt: '#f7aed1', dirt: '#d48ea8', rock: '#ffd0e6', rockDark: '#df94b6', leaf: '#ff9ed0', leafDark: '#d96aa5', blossom: '#ffffff', crystal: '#9ee8ff', sky: '#ffe3f2', fog: '#fff0f8' },
    ['Sprinkle Squall', 'Candy Snow'], 'Pastel frosting pools under paper-cup cliffs, with sprinkles on the wind.'),
  realm('cookie', 'Cookie Canyon', 'Crumb Crags',
    { grass: '#d9a86a', grassAlt: '#c89453', dirt: '#6b4327', rock: '#c9985f', rockDark: '#8a5c33', leaf: '#a86b3a', leafDark: '#7a4826', blossom: '#ffe7bb', crystal: '#ffcf7a', sky: '#e8c79a', fog: '#f2dcc0' },
    ['Chocolate Chip Rain', 'Sprinkle Squall'], 'Warm crumb cliffs studded with chocolate chips that fall like rain.'),
  realm('pretzel', 'Pretzel Pass', 'Knotstone Ridge',
    { grass: '#c98a4a', grassAlt: '#b0753b', dirt: '#5c3520', rock: '#a86b3a', rockDark: '#6b4126', leaf: '#d9a05c', leafDark: '#a06a33', blossom: '#fff2d4', crystal: '#ffe0a0', sky: '#e0b585', fog: '#efd0aa' },
    ['Parmesan Flurries', 'Brine Rain'], 'Salted knotstone arches twist over the trail and the ground crackles as you cross.'),
  realm('macaron', 'Macaron Meadows', 'Pastel Patisserie',
    { grass: '#ffd9c8', grassAlt: '#f5c4b3', dirt: '#c79a8c', rock: '#ffc6d8', rockDark: '#d88fa8', leaf: '#a8e0d0', leafDark: '#6fbfae', blossom: '#fff8fb', crystal: '#ffe1f0', sky: '#ffeef3', fog: '#fff7fa' },
    ['Candy Snow', 'Sprinkle Squall'], 'Mint, rose and pistachio shells stacked in soft pastel dunes.'),
  realm('croissant', 'Croissant Crags', 'Butter Flake Hills',
    { grass: '#f2c07a', grassAlt: '#e5ac63', dirt: '#a87440', rock: '#f7d29b', rockDark: '#b4834c', leaf: '#e0a154', leafDark: '#b2733a', blossom: '#fff4dc', crystal: '#ffd99b', sky: '#ffe7bf', fog: '#fff2dd' },
    ['Parmesan Flurries', 'Golden Pollen'], 'Flaking golden ridges that curl into crescents wherever the path bends.'),
  realm('pie', 'Pie Plateau', 'Lattice Crust Flats',
    { grass: '#e8b06a', grassAlt: '#d99a52', dirt: '#8a5a30', rock: '#e6b881', rockDark: '#a87a45', leaf: '#c9773a', leafDark: '#95502a', blossom: '#ffedc2', crystal: '#ffbe6a', sky: '#f5d5a2', fog: '#ffe8c8' },
    ['Gummy Bear Rain', 'Candy Snow'], 'Lattice-crust flats with fruit filling glowing through the gaps.'),
  realm('muffin', 'Muffin Hollow', 'Blueberry Sink',
    { grass: '#b8b0e0', grassAlt: '#a49bd6', dirt: '#5f5480', rock: '#9e93d0', rockDark: '#6a5f96', leaf: '#c6a8f0', leafDark: '#9370cf', blossom: '#f0e8ff', crystal: '#d8c8ff', sky: '#cdc4ef', fog: '#e0d8f7' },
    ['Chocolate Chip Rain', 'Gumball Rain'], 'Blueberry bowls sunk between purple crags, their tops domed and golden.'),
  realm('brownie', 'Brownie Basin', 'Cocoa Crumb Dells',
    { grass: '#8a5a40', grassAlt: '#6f4530', dirt: '#3d2418', rock: '#7a4c34', rockDark: '#42281c', leaf: '#b87a4c', leafDark: '#8a5432', blossom: '#ffd6a8', crystal: '#ffb877', sky: '#a87a5c', fog: '#c9a084' },
    ['Chocolate Chip Rain', 'Parmesan Flurries'], 'Fudgy dark dells that crack open into warm, gooey chocolate seams.'),
  realm('fudge', 'Fudge Falls', 'Sticky Toffee Steps',
    { grass: '#a8672f', grassAlt: '#8c5226', dirt: '#4a2714', rock: '#b07539', rockDark: '#5e381c', leaf: '#e0a052', leafDark: '#b0702e', blossom: '#ffe0a8', crystal: '#ffb559', sky: '#c78c52', fog: '#e0b184' },
    ['Caramel Drizzle', 'Candy Snow'], 'Thick fudge terraces where the waterfalls pour slow enough to skate on.'),
  realm('nougat', 'Nougat Narrows', 'Almond Gorge',
    { grass: '#e8cfae', grassAlt: '#d9bd98', dirt: '#a08a6a', rock: '#f0dcc0', rockDark: '#b09b7c', leaf: '#d9c08f', leafDark: '#a88f60', blossom: '#fff6e6', crystal: '#ffe6b8', sky: '#f2e2c8', fog: '#faefdd' },
    ['Parmesan Flurries', 'Caramel Drizzle'], 'Pale nutty walls with whole almonds set into the rock like windows.'),
  realm('taffy', 'Taffy Tides', 'Stretch Pans',
    { grass: '#ffb3d1', grassAlt: '#ff9ec4', dirt: '#c97f9c', rock: '#ffc6e0', rockDark: '#d98fb0', leaf: '#a8e8ff', leafDark: '#6fc0e0', blossom: '#fff0f8', crystal: '#b8f0ff', sky: '#ffd9ec', fog: '#ffe8f4' },
    ['Gumball Rain', 'Candy Snow'], 'Salt-water taffy flats that stretch into long pink-and-blue ribbons at low tide.'),
  realm('marshmallow', 'Marshmallow Marsh', 'Fluff Bog',
    { grass: '#fff0f5', grassAlt: '#f7e0ea', dirt: '#d6c0cc', rock: '#ffffff', rockDark: '#d8c8d4', leaf: '#fbe4f0', leafDark: '#dcc0d0', blossom: '#ffffff', crystal: '#ffe9f7', sky: '#fff6fa', fog: '#fffbfd' },
    ['Candy Snow', 'Sparkle Rain'], 'Soft white bog cushions that bounce you back up if you land flat.'),
  realm('smore', 'Smore Slopes', 'Graham Crags',
    { grass: '#c99a63', grassAlt: '#b08350', dirt: '#5e3b22', rock: '#a8763f', rockDark: '#66431f', leaf: '#8a4f2c', leafDark: '#5e3320', blossom: '#ffe0b0', crystal: '#ffc46a', sky: '#d9ac78', fog: '#e8c8a4' },
    ['Chocolate Chip Rain', 'Caramel Drizzle'], 'Graham ledges pressed between toasted marshmallow and melting chocolate slabs.'),
  realm('icecream', 'Ice Cream Isle', 'Sundae Summit',
    { grass: '#ffe8d6', grassAlt: '#ffd9c0', dirt: '#d9b39a', rock: '#fff0e0', rockDark: '#e0c0a8', leaf: '#ffc6e0', leafDark: '#e08fba', blossom: '#ffffff', crystal: '#a8e8ff', sky: '#ffeede', fog: '#fff6ee' },
    ['Candy Snow', 'Sprinkle Squall'], 'Scoop-shaped hills with a cherry on top and syrup running down every slope.'),
  realm('gelato', 'Gelato Grotto', 'Frozen Cream Caves',
    { grass: '#f5e0c8', grassAlt: '#e8cfb0', dirt: '#b8a08a', rock: '#fff0dc', rockDark: '#c8b09a', leaf: '#ffe0b8', leafDark: '#d9ac74', blossom: '#ffffff', crystal: '#c8f0ff', sky: '#e8f2f8', fog: '#f2fafd' },
    ['Candy Snow', 'Ice Fog'], 'Cool cream caves scooped smooth, with pistachio veins in the walls.'),
  realm('sorbet', 'Sorbet Springs', 'Sugar Ice Pools',
    { grass: '#e0f0ff', grassAlt: '#cfe6ff', dirt: '#a8bcd6', rock: '#e8f6ff', rockDark: '#b0c8e0', leaf: '#ffd0e8', leafDark: '#d99ac0', blossom: '#ffffff', crystal: '#b8e8ff', sky: '#e6f4ff', fog: '#f0f9ff' },
    ['Crystal Blizzards', 'Candy Snow'], 'Frozen fruit pools ringed with sugar ice that hums when you roll over it.'),
  realm('milkshake', 'Milkshake Mills', 'Cream Churn Flat',
    { grass: '#ffeef2', grassAlt: '#ffdce6', dirt: '#d9b8c4', rock: '#fff6f8', rockDark: '#e0c4d0', leaf: '#ffc6dd', leafDark: '#e09ab8', blossom: '#ffffff', crystal: '#ffd9ea', sky: '#fff4f8', fog: '#fffafc' },
    ['Candy Snow', 'Parmesan Flurries'], 'Churn-wheel mills spinning thick strawberry cream across the flats.'),
  realm('soda', 'Fizz Springs', 'Carbonated Crags',
    { grass: '#8fd9e8', grassAlt: '#73c6da', dirt: '#5f8a9a', rock: '#a8e8f0', rockDark: '#6fa8b8', leaf: '#c6f6ff', leafDark: '#7fc8dd', blossom: '#ffffff', crystal: '#d8fff8', sky: '#bfeaf5', fog: '#dcf6fb' },
    ['Sparkle Rain', 'Bubble Bloom'], 'Fizzy blue springs that bubble up through cracks in the soda-rock.'),
  realm('bubblegum', 'Bubblegum Bluff', 'Chew Cliffs',
    { grass: '#ff9ecd', grassAlt: '#ff86c0', dirt: '#cf6a9a', rock: '#ffb3da', rockDark: '#d97aae', leaf: '#c6a8ff', leafDark: '#9a7ae0', blossom: '#fff0fa', crystal: '#a8f0ff', sky: '#ffc6e6', fog: '#ffdcef' },
    ['Gumball Rain', 'Candy Storms'], 'Pink bluffs that bulge into bubbles before popping back flat.'),
  realm('cottoncandy', 'Cotton Candy Circus', 'Spun Sugar Sky',
    { grass: '#ffd9ec', grassAlt: '#ffc6e0', dirt: '#d9a8c0', rock: '#ffe6f2', rockDark: '#e0b0c8', leaf: '#bfe0ff', leafDark: '#8fb8e0', blossom: '#ffffff', crystal: '#fff0ff', sky: '#ffe6f5', fog: '#fff2fa' },
    ['Petal Storm', 'Candy Snow'], 'A fairground of spun-sugar tents floating on pale blue clouds.'),
  realm('popcorn', 'Popcorn Peak', 'Kernel Crags',
    { grass: '#f5e0a8', grassAlt: '#e8cf8f', dirt: '#b0955f', rock: '#fff0c0', rockDark: '#c6a86a', leaf: '#fffae0', leafDark: '#d9c68a', blossom: '#ffffff', crystal: '#ffe89a', sky: '#fff2c9', fog: '#fffae6' },
    ['Popcorn Rain', 'Parmesan Flurries'], 'Buttered white peaks that pop and settle as you pass beneath them.'),
  realm('cereal', 'Cereal Swirl', 'Milk Bowl Valley',
    { grass: '#f5d9a8', grassAlt: '#e8c68a', dirt: '#b8935f', rock: '#ffe8c6', rockDark: '#c9a06a', leaf: '#ffc880', leafDark: '#d99a4a', blossom: '#ffffff', crystal: '#ffd98f', sky: '#fff0d8', fog: '#fff8ec' },
    ['Gummy Bear Rain', 'Parmesan Flurries'], 'A valley of milk with loops and hoops of cereal rounding the bends.'),
  realm('toast', 'Toast Tundra', 'Butter Slope',
    { grass: '#e8c99a', grassAlt: '#d9b884', dirt: '#a8804f', rock: '#f0d6a8', rockDark: '#b8935f', leaf: '#f7d98a', leafDark: '#c9a85a', blossom: '#fff6c9', crystal: '#ffe08a', sky: '#f7e0b8', fog: '#fff0d8' },
    ['Parmesan Flurries', 'Golden Pollen'], 'Golden slopes with a pat of butter melting on every crest.'),
  realm('jam', 'Jam Jar Gully', 'Preserve Hollows',
    { grass: '#e05f7a', grassAlt: '#c94a63', dirt: '#7a2c3c', rock: '#e87a92', rockDark: '#a83a50', leaf: '#ff9ab0', leafDark: '#d95f7a', blossom: '#ffe0e8', crystal: '#ffb3c9', sky: '#f5a8bc', fog: '#ffd0dc' },
    ['Gummy Bear Rain', 'Sun Shower'], 'Deep red gullies of set jam, sealed with wax lids the size of hills.'),
  realm('peanutbutter', 'Peanut Butter Flats', 'Nutty Plains',
    { grass: '#c9965a', grassAlt: '#b0804a', dirt: '#6b4728', rock: '#d9a86a', rockDark: '#8a5c33', leaf: '#e8b877', leafDark: '#b0854a', blossom: '#ffe6bc', crystal: '#ffcf8a', sky: '#e8c49a', fog: '#f2dcb8' },
    ['Parmesan Flurries', 'Golden Pollen'], 'Smooth tan flats that hold a footprint for the rest of the run.'),
  realm('jelly', 'Jelly Jiggle Fields', 'Wobble Downs',
    { grass: '#ff8fc4', grassAlt: '#ff79b5', dirt: '#cf5f96', rock: '#ffa8d0', rockDark: '#d973a8', leaf: '#a8f0c6', leafDark: '#6fc99a', blossom: '#fff0f8', crystal: '#ffe06a', sky: '#ffc0dd', fog: '#ffd9ea' },
    ['Gumdrop Shower', 'Gumball Rain'], 'Whole downs of set jelly that wobble in time with your rolls.'),
  realm('pudding', 'Pudding Ponds', 'Custard Sinks',
    { grass: '#f7d97a', grassAlt: '#e8c65f', dirt: '#b8952f', rock: '#ffe89a', rockDark: '#c9a83a', leaf: '#ffd36e', leafDark: '#d9a83a', blossom: '#fff6c9', crystal: '#ffe887', sky: '#fff0b5', fog: '#fff8d8' },
    ['Caramel Drizzle', 'Candy Snow'], 'Custard sinks with a caramel skin that cracks as the trail crosses them.'),
  realm('cheesecake', 'Cheesecake Cliffs', 'Crumb Coast',
    { grass: '#f5e6c6', grassAlt: '#e8d6ae', dirt: '#c0a87c', rock: '#fff2d8', rockDark: '#cbb489', leaf: '#e8c98a', leafDark: '#bf9f5f', blossom: '#ffffff', crystal: '#ffd98f', sky: '#fdf0d6', fog: '#fff9ea' },
    ['Sprinkle Squall', 'Sun Shower'], 'Pale cream cliffs over a crumb beach, cut clean as a slice.'),
  realm('tiramisu', 'Tiramisu Terrace', 'Coffee Cream Slopes',
    { grass: '#a8836a', grassAlt: '#8f6d56', dirt: '#4a3328', rock: '#b8967c', rockDark: '#6b4d3c', leaf: '#f0dcc0', leafDark: '#c0a082', blossom: '#fff0d8', crystal: '#e8c9a0', sky: '#c9a88f', fog: '#e0c9b5' },
    ['Chocolate Chip Rain', 'Parmesan Flurries'], 'Cocoa terraces dusted with bitter cocoa and layered with sweet cream.'),
  realm('cannoli', 'Cannoli Caves', 'Shell Hollows',
    { grass: '#e8d0a8', grassAlt: '#d9bd8f', dirt: '#a88a5f', rock: '#f0dcb8', rockDark: '#b89a6a', leaf: '#f7e6c9', leafDark: '#c9b088', blossom: '#ffffff', crystal: '#ffe6b0', sky: '#f5e6c9', fog: '#fff2de' },
    ['Parmesan Flurries', 'Golden Pollen'], 'Fried shell tunnels packed with sweet ricotta and a dust of sugar.'),
  realm('churro', 'Churro Canyon', 'Cinnamon Slots',
    { grass: '#d9a05a', grassAlt: '#c68a45', dirt: '#7a4f28', rock: '#e8b877', rockDark: '#a0703a', leaf: '#c97a3a', leafDark: '#95522a', blossom: '#ffe0a8', crystal: '#ffc46a', sky: '#e8b884', fog: '#f5d2aa' },
    ['Golden Pollen', 'Caramel Drizzle'], 'Ridged slot canyons rolled in cinnamon sugar, warm to the touch.'),
  realm('baklava', 'Baklava Bluffs', 'Honey Nut Steppe',
    { grass: '#e8c46a', grassAlt: '#d9b04f', dirt: '#a8802f', rock: '#f7d98a', rockDark: '#c09a3a', leaf: '#a8d06a', leafDark: '#78a03f', blossom: '#fff2c9', crystal: '#ffe887', sky: '#f7e0a8', fog: '#fff2c9' },
    ['Honey Drizzle', 'Golden Pollen'], 'Flaky layered bluffs with honey seeping out between every sheet.'),
  realm('gingerbread', 'Gingerbread Grove', 'Spice Woods',
    { grass: '#b8794a', grassAlt: '#a0653a', dirt: '#54331f', rock: '#a86d40', rockDark: '#6b4428', leaf: '#c98a52', leafDark: '#8f5c33', blossom: '#ffe6c0', crystal: '#ffcf8a', sky: '#c99a6a', fog: '#e0bc94' },
    ['Candy Snow', 'Golden Pollen'], 'Spiced biscuit woods with icing trim and gumdrop shingles on every roof.'),
  realm('marzipan', 'Marzipan Mesa', 'Almond Rock',
    { grass: '#f0ddc0', grassAlt: '#e0cbaa', dirt: '#b8a082', rock: '#fbeed6', rockDark: '#c6b094', leaf: '#f7e8c9', leafDark: '#cbb08a', blossom: '#ffffff', crystal: '#ffe6b8', sky: '#f8eed8', fog: '#fdf7ea' },
    ['Parmesan Flurries', 'Candy Snow'], 'Smooth almond-paste mesas, carved rather than worn.'),
  realm('licorice', 'Licorice Labyrinth', 'Black Twist Warrens',
    { grass: '#3f3546', grassAlt: '#332a3a', dirt: '#221a26', rock: '#4f4557', rockDark: '#2b2231', leaf: '#6b5b78', leafDark: '#4a3d54', blossom: '#ff6f9c', crystal: '#ff8fb0', sky: '#4a3f54', fog: '#5f5368' },
    ['Candy Storms', 'Candy Snow'], 'Black twisted warrens lit only by pink candy glints in the dark.'),
  realm('jawbreaker', 'Jawbreaker Jaws', 'Rock Candy Ridge',
    { grass: '#f5b8d9', grassAlt: '#e8a0c9', dirt: '#a87f96', rock: '#ffe0f0', rockDark: '#c9a0b8', leaf: '#a8e8f5', leafDark: '#6fc0d9', blossom: '#ffffff', crystal: '#ffe06a', sky: '#e8d0f5', fog: '#f5e6fb' },
    ['Gumball Rain', 'Crystal Dust'], 'Layered rock candy ridges in every colour, hard as glass underfoot.'),
  realm('banana', 'Banana Split Bay', 'Sundae Shore',
    { grass: '#ffe07a', grassAlt: '#f7d05f', dirt: '#b8952f', rock: '#ffe88f', rockDark: '#c9a83f', leaf: '#fff2c0', leafDark: '#d9c07a', blossom: '#ffffff', crystal: '#ffe6a0', sky: '#fff2b8', fog: '#fff8d9' },
    ['Gumball Rain', 'Sun Shower'], 'A bright yellow shore split by cream rivers and a cherry-red lighthouse.'),
  realm('cherry', 'Cherry Chasm', 'Stone Fruit Gulch',
    { grass: '#e85f7a', grassAlt: '#d94a68', dirt: '#7a2c3c', rock: '#f57a94', rockDark: '#b03a52', leaf: '#5fc06a', leafDark: '#3f8f4a', blossom: '#ffe6ec', crystal: '#ff9ab0', sky: '#f5a0b5', fog: '#ffc9d6' },
    ['Petal Storm', 'Gummy Bear Rain'], 'A deep red gulch with two cherry-stem bridges and a stone pit at the bottom.'),
  realm('grape', 'Grape Gorge', 'Vineyard Vines',
    { grass: '#a86ad9', grassAlt: '#9557c6', dirt: '#5f3a80', rock: '#b885e8', rockDark: '#7a4aa8', leaf: '#8fd06a', leafDark: '#5f9a45', blossom: '#f0e0ff', crystal: '#d8b0ff', sky: '#c9a8e8', fog: '#e0cbf5' },
    ['Pollen Drift', 'Gummy Bear Rain'], 'Purple vines hang over a gorge of clustered grapes and winding trellis tunnels.'),
  realm('watermelon', 'Watermelon Wash', 'Rind Canyons',
    { grass: '#6fc97a', grassAlt: '#57b864', dirt: '#8f4a3a', rock: '#8fd98f', rockDark: '#4f8f57', leaf: '#ff7a8f', leafDark: '#d94a63', blossom: '#fff0f4', crystal: '#ff9ab0', sky: '#c6f0c9', fog: '#e0f7e2' },
    ['Sun Shower', 'Gumdrop Shower'], 'Green rind canyons split open to a pink heart, with black seeds underfoot.'),
  realm('pineapple', 'Pineapple Pass', 'Spiky Ridge',
    { grass: '#e8d05a', grassAlt: '#d9bb45', dirt: '#a8802f', rock: '#f7e08f', rockDark: '#c9a83a', leaf: '#5fa85f', leafDark: '#3f7f45', blossom: '#fff2b8', crystal: '#ffe075', sky: '#f7e8a8', fog: '#fff4c9' },
    ['Sun Shower', 'Rainbow Winds'], 'Golden diamond ridges crowned with a spiky green crest at every pass.'),
  realm('coconut', 'Coconut Cay', 'Shaved Shore',
    { grass: '#e0d0b0', grassAlt: '#d0bd98', dirt: '#8f7a5f', rock: '#f0e8d8', rockDark: '#b0a08a', leaf: '#8fd0a8', leafDark: '#5fa87a', blossom: '#ffffff', crystal: '#d8f0ff', sky: '#e8f4f8', fog: '#f5fbfd' },
    ['Sea Spray', 'Parmesan Flurries'], 'A shaved-ice cay ringed with palms and drifts of sweet white flakes.'),
  realm('kiwi', 'Kiwi Cliffs', 'Fuzzy Crags',
    { grass: '#8fd05f', grassAlt: '#78bd4a', dirt: '#7a5f33', rock: '#a8d97a', rockDark: '#6b8f45', leaf: '#c6e89a', leafDark: '#8fbf5f', blossom: '#fff0c0', crystal: '#d9e86a', sky: '#c9e8a8', fog: '#e2f2c9' },
    ['Golden Pollen', 'Sun Shower'], 'Fuzzy green cliffs cut open to a pale seeded heart at the summit.'),
  realm('peach', 'Peach Peak', 'Fuzzy Bluff',
    { grass: '#ffc6a8', grassAlt: '#f7ac8f', dirt: '#c98f75', rock: '#ffd6bc', rockDark: '#d9a085', leaf: '#ffb39a', leafDark: '#d9806a', blossom: '#fff0e8', crystal: '#ffe0c6', sky: '#ffdcc9', fog: '#ffeedd' },
    ['Petal Storm', 'Sun Shower'], 'Soft blushing bluffs with a cleft stone at the peak and a fuzzy haze below.'),
  realm('ramen', 'Ramen Rapids', 'Broth Bay',
    { grass: '#f0c98a', grassAlt: '#e0b56f', dirt: '#a87a45', rock: '#f7dca8', rockDark: '#c09a5f', leaf: '#fff0c0', leafDark: '#d9c07a', blossom: '#ffffff', crystal: '#ffd98f', sky: '#f5d9a8', fog: '#fff0d0' },
    ['Meatball Rain', 'Parmesan Flurries'], 'Steaming broth rapids with noodle bridges and egg halves bobbing in the current.'),
  realm('sushi', 'Sushi Shoals', 'Rice Reef',
    { grass: '#f0ece0', grassAlt: '#e0dacb', dirt: '#a89a86', rock: '#fbf7ec', rockDark: '#c0b5a4', leaf: '#ff9a8a', leafDark: '#d9705f', blossom: '#ffffff', crystal: '#b8e8d9', sky: '#e8f2ec', fog: '#f5faf7' },
    ['Sea Spray', 'Parmesan Flurries'], 'Rice-grain shoals with salmon-pink reefs and seaweed wrapping the rocks.'),
  // The two candy-dream level realms: bright Candy Rush and pastel Cloud Castle.
  realm('candyrush', 'Candy Rush', 'Candy Kingdom',
    { grass: '#ffb8e0', grassAlt: '#ff9cd2', dirt: '#d9995c', rock: '#ffa8d8', rockDark: '#e07ab8', leaf: '#ff8fc4', leafDark: '#ff6fa8', blossom: '#fffaf0', crystal: '#8fe6ff', sky: '#9fd6ff', fog: '#ffe6f2' },
    ['Gumball Rain', 'Sprinkle Squall', 'Popcorn Rain'], 'A bright candy kingdom of waffle roads, icing hills and giant ice-cream mountains.'),
  realm('cloudcastle', 'Cloud Castle Dream', 'Rainbow Cloud Kingdom',
    { grass: '#ffe0f2', grassAlt: '#f4d0f4', dirt: '#c9a0dc', rock: '#c9b4f2', rockDark: '#9d7fd0', leaf: '#ffb0dc', leafDark: '#c98ff0', blossom: '#ffffff', crystal: '#8ff0ff', sky: '#c8b4ff', fog: '#ffe0f4' },
    ['Rainbow Rain', 'Sparkle Rain', 'Candy Snow'], 'Pastel castles on fluffy clouds under a wide rainbow and a road of candy.'),
  realm('sugarmetro', 'Sugar Metropolis', 'Candy Avenue',
    { grass: '#ffd6f0', grassAlt: '#ffc2e6', dirt: '#7a4a6a', rock: '#ff8fc8', rockDark: '#c8508f', leaf: '#8ff0d8', leafDark: '#4fd0b0', blossom: '#ffffff', crystal: '#8fd8ff', sky: '#ffc6ea', fog: '#ffdcf0' },
    ['Sprinkle Squall', 'Gumball Rain', 'Candy Snow'], 'A candy city of lollipop street lamps, frosted skyscrapers and taxis with sugar roofs.'),
  realm('candyskyline', 'Candy Skyline', 'Frosting Towers',
    { grass: '#ffe4f4', grassAlt: '#ffd0ea', dirt: '#8a5a7a', rock: '#ffb0d8', rockDark: '#d870aa', leaf: '#ffd27a', leafDark: '#e8a040', blossom: '#fff8ff', crystal: '#b8f0ff', sky: '#ffd8ee', fog: '#ffe8f6' },
    ['Rainbow Rain', 'Starfall', 'Candy Snow'], 'Frosted towers with cherry caps, glowing billboards and a road of candy.'),
  realm('neonlollipop', 'Neon Lollipop Lanes', 'Glowing Candy Streets',
    { grass: '#c0a8ff', grassAlt: '#a890f0', dirt: '#4a2a6a', rock: '#ff8ae8', rockDark: '#b050c8', leaf: '#8affd8', leafDark: '#40d8b0', blossom: '#fff0ff', crystal: '#8af0ff', sky: '#c8a0ff', fog: '#e0b8ff' },
    ['Cosmic Eclipses', 'Aurora Winds', 'Starfall'], 'Night-time candy streets lit with neon lollipops and glowing sugar windows.'),
  realm('donutdistrict', 'Donut District', 'Glaze Boulevard',
    { grass: '#ffd9b8', grassAlt: '#ffc9a0', dirt: '#9a5a30', rock: '#ffb27a', rockDark: '#d87a40', leaf: '#ff8fb8', leafDark: '#e05a88', blossom: '#fff6ee', crystal: '#ffe68a', sky: '#ffd8c0', fog: '#ffe8d4' },
    ['Sprinkle Squall', 'Bubble Bloom', 'Gumdrop Shower'], 'A boulevard of giant donuts, burger stands and fizzing soda towers.'),
  realm('critterkingdom', 'Candy Critter Kingdom', 'Sugar Critter City',
    { grass: '#80ed99', grassAlt: '#64dd85', dirt: '#8a5a3a', rock: '#c8f0b8', rockDark: '#7ac88a', leaf: '#72efdd', leafDark: '#48d6c0', blossom: '#fff0f6', crystal: '#bde0fe', sky: '#bde0fe', fog: '#f7c6e0' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A meadow of hopping gummy frogs, cotton-candy woods and bunny bakeries, with turtles and sheep on the road.'),
  realm('skycity', 'Sky City', 'Sugar Boulevard',
    { grass: '#ffe5f1', grassAlt: '#ffd6ea', dirt: '#5c2c16', rock: '#ff70a6', rockDark: '#d94a80', leaf: '#ffd166', leafDark: '#ff9f1c', blossom: '#ffffff', crystal: '#4cc9f0', sky: '#ffd6ea', fog: '#ffd6ea' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A candy city in the clouds above Sugar Boulevard, with a chocolate wafer road, lollipop trees, whipped-cream roofs and drifting cotton-candy clouds.'),
  // A portal-only realm: a quiet violet pocket dimension with prism bridges and star pools.
  realm('prismhollow', 'Prism Hollow', 'The Hidden Prism Dimension',
    { grass: '#39245f', grassAlt: '#51317e', dirt: '#211638', rock: '#8b6bce', rockDark: '#49316f', leaf: '#62e8d0', leafDark: '#328f9b', blossom: '#f4dcff', crystal: '#7ff5ff', sky: '#17112f', fog: '#514078' },
    ['Cosmic Eclipses', 'Aurora Winds', 'Starfall'], 'A secret pocket dimension of floating prism bridges, glowing star pools and drifting violet mist.'),
];

export const WEATHERS = {
  'Sparkle Rain': { color: '#fff3b0', accent: '#ffffff', speed: 9, density: 1.0, icon: '✦' },
  'Peppermint Flurries': { color: '#ffffff', accent: '#ff8fb0', speed: 7, density: 1.15, icon: '❄' },
  'Candy Storms': { color: '#ff9ecf', accent: '#fff0f8', speed: 13, density: 1.3, icon: '🍬' },
  'Crystal Blizzards': { color: '#d8f6ff', accent: '#ffffff', speed: 15, density: 1.5, icon: '❄' },
  'Toxic Fog': { color: '#c6ff7a', accent: '#e0ffb0', speed: 3, density: 0.7, icon: '☣' },
  Sandstorm: { color: '#e8bd74', accent: '#ffe6ad', speed: 9, density: 1.15, icon: '〰' },
  'Meteor Showers': { color: '#ffb36a', accent: '#ffe0a8', speed: 18, density: 1.1, icon: '☄' },
  'Rainbow Winds': { color: '#ffd6ff', accent: '#a8fff0', speed: 11, density: 1.0, icon: '🌈' },
  'Aurora Nights': { color: '#a8fff0', accent: '#c6b0ff', speed: 5, density: 0.9, icon: '✧' },
  'Celestial Storms': { color: '#fff0a8', accent: '#ffffff', speed: 16, density: 1.4, icon: '★' },
  'Rainbow Rain': { color: '#ff9ecf', accent: '#8ff0ff', speed: 10, density: 1.2, icon: '🌈' },
  'Sparkle Storms': { color: '#ffffff', accent: '#ffe27a', speed: 14, density: 1.5, icon: '✦' },
  'Candy Snow': { color: '#ffd6ee', accent: '#ffffff', speed: 6, density: 1.4, icon: '❅' },
  'Time Distortions': { color: '#d8c8ff', accent: '#fff0ff', speed: 4, density: 0.8, icon: '⧗' },
  'Cosmic Eclipses': { color: '#3a2f6a', accent: '#ffd6ff', speed: 7, density: 1.0, icon: '◑' },
  'Gumball Rain': { color: '#ff72ba', accent: '#63e5ff', speed: 10, density: 1.2, icon: '●', kind: 'gumballs', colors: ['#ff4f9a', '#ffd94d', '#59dfff', '#9d73ff', '#64e89a'] },
  'Sprinkle Squall': { color: '#ffd34a', accent: '#ff72ba', speed: 12, density: 1.35, icon: '✦', kind: 'sprinkles', colors: ['#ff4f9a', '#ffd34a', '#63dfff', '#72df89', '#bd79ff'] },
  'Gumdrop Shower': { color: '#89e888', accent: '#ff83bd', speed: 8, density: 0.9, icon: '●', kind: 'gumdrops', colors: ['#ff68a6', '#ffd34a', '#64dfff', '#8ee774'] },
  'Chocolate Chip Rain': { color: '#70422f', accent: '#f4c38b', speed: 9, density: 1.0, icon: '●', kind: 'chocochips', colors: ['#54291d', '#8e5439', '#d89a5c'] },
  'Caramel Drizzle': { color: '#d8933c', accent: '#ffe2a1', speed: 6, density: 0.8, icon: '〰', kind: 'caramel', colors: ['#d8933c', '#f4c36e', '#ffe2a1'] },
  'Lollipop Drizzle': { color: '#ff79b6', accent: '#72e1ff', speed: 9, density: 1.05, icon: '🍭', kind: 'lollipops', colors: ['#ff79b6', '#72e1ff', '#ffd34a', '#a477ff'] },
  'Jellybean Drizzle': { color: '#65dcbd', accent: '#ffa0d6', speed: 8, density: 1.0, icon: '●', kind: 'jellybeans', colors: ['#65dcbd', '#ffa0d6', '#ffd34a', '#9c80ff'] },
  'Meatball Rain': { color: '#9b5135', accent: '#f2c99a', speed: 7, density: 0.85, icon: '●', kind: 'meatballs', colors: ['#75402f', '#a85e3b', '#c07a4a'] },
  'Parmesan Flurries': { color: '#ffe5a0', accent: '#fff6d8', speed: 5, density: 1.1, icon: '✦', kind: 'parmesan', colors: ['#ffe5a0', '#fff6d8', '#e8c66c'] },
  'Popcorn Rain': { color: '#ffe9b0', accent: '#fff8e0', speed: 8, density: 1.15, icon: '🍿', kind: 'popcorn', colors: ['#fff6d8', '#ffe6ac', '#f5cc78'] },
  'Gummy Bear Rain': { color: '#9bf0a0', accent: '#ff9ecd', speed: 9, density: 1.1, icon: '🐻', kind: 'gummybears', colors: ['#7be88a', '#ff8fc4', '#ffd34a', '#7ad8ff', '#c58cff'] },
  // Weather for the newer realms.
  'Dust Devils': { color: '#e8c48a', accent: '#fff0c8', speed: 13, density: 1.05, icon: '〰' },
  'Golden Pollen': { color: '#ffe27a', accent: '#fff6c0', speed: 5, density: 1.0, icon: '✿' },
  'Bamboo Mist': { color: '#c8f0d8', accent: '#e8fff0', speed: 3, density: 0.8, icon: '≋' },
  'Firefly Drift': { color: '#b8ff9a', accent: '#fff6a8', speed: 3, density: 0.55, icon: '✧' },
  'Falling Leaves': { color: '#ff9a4a', accent: '#ffd06a', speed: 5, density: 1.0, icon: '❦', kind: 'leaves', colors: ['#ff8f3a', '#d95a22', '#ffd06a', '#c94f2a'] },
  'Maple Gust': { color: '#ff9a5a', accent: '#ffd8a0', speed: 16, density: 1.25, icon: '❦', kind: 'leaves', colors: ['#ff8f3a', '#e0682a', '#ffc24a'] },
  'Petal Storm': { color: '#ffc6e0', accent: '#fff0f8', speed: 9, density: 1.5, icon: '❀' },
  'Hanami Breeze': { color: '#ffe0f0', accent: '#ffffff', speed: 5, density: 1.1, icon: '❀' },
  'Hail Squall': { color: '#e0f6ff', accent: '#ffffff', speed: 20, density: 1.5, icon: '❄' },
  Whiteout: { color: '#ffffff', accent: '#e8f6ff', speed: 15, density: 1.7, icon: '❅' },
  'Mirror Haze': { color: '#d8fff6', accent: '#ffffff', speed: 3, density: 0.7, icon: '◌' },
  'Brine Rain': { color: '#b8f0e8', accent: '#e8fffb', speed: 10, density: 1.1, icon: '≈' },
  'Sea Spray': { color: '#a8f0ff', accent: '#ffffff', speed: 12, density: 1.2, icon: '≈' },
  'Bubble Bloom': { color: '#8ff0ff', accent: '#d8fff8', speed: 4, density: 0.9, icon: '○' },
  'Steam Plumes': { color: '#e8f0ff', accent: '#ffffff', speed: 3, density: 0.9, icon: '≋' },
  'Mineral Rain': { color: '#ffe6a8', accent: '#fff8d8', speed: 9, density: 1.0, icon: '✦' },
  'Cloud Drizzle': { color: '#d8e8f0', accent: '#ffffff', speed: 6, density: 1.0, icon: '☂' },
  'Mist Drift': { color: '#e0f6e8', accent: '#ffffff', speed: 2, density: 0.8, icon: '≋' },
  Monsoon: { color: '#9fd8e8', accent: '#d8f6ff', speed: 18, density: 1.6, icon: '☂' },
  'Glow Tide': { color: '#7fffe0', accent: '#d8fff8', speed: 4, density: 1.1, icon: '✧' },
  Starfall: { color: '#fff6a8', accent: '#ffffff', speed: 14, density: 1.2, icon: '✧' },
  'Ash Fall': { color: '#8a8a8a', accent: '#c6c6c6', speed: 4, density: 1.1, icon: '●' },
  'Glass Hail': { color: '#d8d0ff', accent: '#ffffff', speed: 18, density: 1.3, icon: '❄' },
  'Honey Drizzle': { color: '#ffcf6a', accent: '#fff0b8', speed: 5, density: 0.85, icon: '〰' },
  'Bee Drift': { color: '#ffd34a', accent: '#ffecb0', speed: 7, density: 0.7, icon: '✿' },
  'Pollen Drift': { color: '#e8d0ff', accent: '#fff0ff', speed: 4, density: 1.0, icon: '✿' },
  'Lavender Mist': { color: '#d8c6ff', accent: '#f0e6ff', speed: 3, density: 0.9, icon: '❀' },
  'Tide Rise': { color: '#8fe0d0', accent: '#d8fff6', speed: 6, density: 1.0, icon: '≈' },
  'Mud Rain': { color: '#a88a6a', accent: '#d8c0a0', speed: 9, density: 1.15, icon: '●' },
  Thunderstorms: { color: '#8fa8ff', accent: '#ffffff', speed: 20, density: 1.6, icon: '⚡' },
  'Static Rain': { color: '#c6b8ff', accent: '#ffffff', speed: 14, density: 1.3, icon: '⚡' },
  'Ice Fog': { color: '#d8f6ff', accent: '#ffffff', speed: 3, density: 0.9, icon: '❄' },
  'Avalanche Dust': { color: '#ffffff', accent: '#e0f6ff', speed: 12, density: 1.5, icon: '❅' },
  'Red Dust': { color: '#e08a6a', accent: '#ffd0b0', speed: 13, density: 1.2, icon: '〰' },
  'Sun Shower': { color: '#ffe6a8', accent: '#ffffff', speed: 8, density: 1.05, icon: '☀' },
  'Aurora Winds': { color: '#a8fff0', accent: '#c6b0ff', speed: 9, density: 0.95, icon: '✧' },
  'Mint Hail': { color: '#c6ffe8', accent: '#ffffff', speed: 15, density: 1.35, icon: '❄' },
  'Crystal Dust': { color: '#ffd6ff', accent: '#ffffff', speed: 7, density: 1.2, icon: '✦' },
  'Geode Sparks': { color: '#e0b8ff', accent: '#8ff0ff', speed: 11, density: 1.1, icon: '✦' },
};

/* ── caps (level-long transformations) ───────────────────────── */

/** Mario-style caps: one per level, kept until the next portal, each granting
 *  the ability that level's terrain asks for. */
export const CAPS = [
  { id: 'tide', name: 'Tide Cap', icon: '🌊', color: '#5fd8e8', glow: '#c6f6ff', tag: 'WATER',
    blurb: 'Rides every liquid channel at full speed.' },
  { id: 'ember', name: 'Ember Cap', icon: '🔥', color: '#ff8a3a', glow: '#ffd36e', tag: 'FIRE',
    blurb: 'Burns straight through one blocking obstacle every couple of seconds.' },
  { id: 'gale', name: 'Gale Cap', icon: '🌀', color: '#a8c6ff', glow: '#e0ecff', tag: 'TURN',
    blurb: 'Snaps between lanes almost instantly for tight corners.' },
  { id: 'sugar', name: 'Sugar Cap', icon: '🍬', color: '#ff9ecf', glow: '#ffe0f0', tag: 'FOOD',
    blurb: 'Every star you touch is worth half again as much.' },
  { id: 'prism', name: 'Prism Cap', icon: '💎', color: '#c6a8ff', glow: '#efe0ff', tag: 'CRYSTAL',
    blurb: 'A shield that rebuilds itself a few seconds after it breaks.' },
  { id: 'glide', name: 'Glide Cap', icon: '🪶', color: '#a8ffd6', glow: '#e8fff4', tag: 'AIR',
    blurb: 'One extra jump and a slow, soft fall.' },
];

export const CAP_BY_ID = Object.fromEntries(CAPS.map((c) => [c.id, c]));

const CAP_THEMES = {
  sugar: ['candy','donut','chocolate','chocolatelava','gummy','lollipop','caneforest','honeycomb','berry','tropical','citrus','spaghetti','sakura','riceterrace','savanna','maple','lavender','mint','sorbetcloud'],
  tide: ['ocean','coral','biolum','glacier','frost','geyser','mangrove','saltflat','cloudforest','opalmoon','starwhale','tundra'],
  ember: ['volcano','obsidian','mesa','phoenix','radioactive','lava'],
  gale: ['neon','stormpeak','rift','cyber','sky','pegasus','temple','comet'],
  prism: ['crystal','geode','luckygalaxy','galaxy','nebula','starlit','shadow','prismatica','voidling','silkveil','rainbowveil'],
  glide: ['dream','spirit','creator','time','bamboo','farland','sugarcloud','spectrum','lullaby','starwish','djinn','fairy'],
};

/** The cap a realm hands out when you enter it. */
export const capForRealm = (biomeId, index = 0) => {
  for (const cap of CAPS) if ((CAP_THEMES[cap.id] || []).includes(biomeId)) return cap;
  return CAPS[index % CAPS.length];
};

/* ── power-ups ────────────────────────────────────────────────── */

export const POWERUPS = {
  magnet: { name: 'Magmelon', color: '#ff7fbf', icon: '≈', duration: 9 },
  shield: { name: 'Hollow Shield', color: '#7ee6ff', icon: '✧', duration: 14 },
  boost: { name: 'Galaxy Boost', color: '#ffd34a', icon: '✦', duration: 10 },
  glide: { name: 'Celestial Flight', color: '#bfa8ff', icon: '☁', duration: 5 },
  spring: { name: 'Jump Plum', color: '#8ff0a8', icon: '⇧', duration: 12 },
  berry: { name: 'Boomberry', color: '#ff7f8f', icon: '✹', duration: 0 },
  freeze: { name: 'Freeze Time', color: '#8fd8ff', icon: '❄', duration: 4 },
  dash: { name: 'Magma Dash', color: '#ff7a4a', icon: '»', duration: 6 },
  radio: { name: 'Radio Burst', color: '#c6ff4a', icon: '☢', duration: 5 },
  collector: { name: 'Crystal Collector', color: '#c6a8ff', icon: '◈', duration: 10 },
  rainbowDash: { name: 'Rainbow Dash', color: '#ff8fc2', icon: '🌈', duration: 7 },
  crystalBooster: { name: 'Crystal Booster', color: '#8ff0ff', icon: '◈', duration: 9 },
  giant: { name: 'Giant Growth', color: '#8ff0a8', icon: '⬆', duration: 8 },
  doubleRewards: { name: 'Double Rewards', color: '#ffd34a', icon: '×2', duration: 12 },
  tripleXp: { name: 'Triple XP', color: '#bfa8ff', icon: '×3', duration: 12 },
  rocket: { name: 'Rocket Launch', color: '#ff7a4a', icon: '➤', duration: 6 },
  warp: { name: 'Galaxy Warp', color: '#a89aff', icon: '✧', duration: 8 },
  luckyStar: { name: 'Lucky Star', color: '#fff3a8', icon: '★', duration: 10 },
  infiniteJump: { name: 'Infinite Jump', color: '#c6ffd6', icon: '⇈', duration: 9 },
  invisible: { name: 'Ghost Bloom', color: '#d8c8ff', icon: '◌', duration: 8 },
  megaCoin: { name: 'Mega Coin', color: '#ffd34a', icon: '★', duration: 10 },
  jetpack: { name: 'Hover Jetpack', color: '#ff9f4a', icon: '▲', duration: 7 },
  pollenBurst: { name: 'Pollen Burst', color: '#a8ef78', icon: '✿', duration: 6 },
  tidalFloat: { name: 'Tidal Float', color: '#66dff0', icon: '◉', duration: 5 },
  candyBurst: { name: 'Candy Cascade', color: '#ff8fc2', icon: '🍬', duration: 7 },
  roll: { name: 'Puffle Roll', color: '#a8ef78', icon: '◉', duration: 8 },
  sonic: { name: 'Sonic Zoom', color: '#ffe23a', icon: '⚡', duration: 12 },
  zipline: { name: 'Zip Line', color: '#8ff0ff', icon: '⇢', duration: 0 },
  pogo: { name: 'Pogo Boots', color: '#ffd36e', icon: '⇑', duration: 8 },
  slowmo: { name: 'Slow Motion', color: '#8fd8ff', icon: '◷', duration: 8 },
  coinStorm: { name: 'Coin Storm', color: '#ffd34a', icon: '✸', duration: 8 },
  autopilot: { name: 'Auto Pilot', color: '#8ff0ff', icon: '◎', duration: 9 },
  doubleJump: { name: 'Double Jump', color: '#c6ffd6', icon: '⇈', duration: 10 },
  goldRush: { name: 'Gold Rush', color: '#ffe27a', icon: '×5', duration: 10 },
  bulldoze: { name: 'Bulldoze', color: '#ff9f4a', icon: '⇉', duration: 7 },
  ghostBane: { name: 'Ghost Bane', color: '#c6a8ff', icon: '👻', duration: 0 },
  candyMagnet: { name: 'Candy Magnet', color: '#ff3e8e', icon: '🧲', duration: 9.5, alias: 'magnet' },
  bubblegumShield: { name: 'Bubblegum Shield', color: '#ff7ae0', icon: '🫧', duration: 14, alias: 'shield' },
  sugarFever: { name: '2x Sugar Fever', color: '#ffd84d', icon: '2×', duration: 10, alias: 'doubleRewards' },
  gummyBounce: { name: 'Gummy Bounce', color: '#6ef5a8', icon: '⇧', duration: 10, alias: 'spring' },
  sugarRush: { name: 'Sugar Rush', color: '#ff4d9e', icon: '»', duration: 6.5, alias: 'boost' },
  lollipopLift: { name: 'Lollipop Lift', color: '#ff9fd6', icon: '🍭', duration: 9, alias: 'spring' },
  donutDash: { name: 'Donut Dash', color: '#ffb3d9', icon: '🍩', duration: 6, alias: 'dash' },
  cupcakeCrown: { name: 'Cupcake Crown', color: '#ffe0f0', icon: '🧁', duration: 8, alias: 'giant' },
  burgerBlast: { name: 'Burger Blast', color: '#ffb347', icon: '🍔', duration: 5, alias: 'rocket' },
  chocoWave: { name: 'Choco Wave', color: '#8b5a3c', icon: '🍫', duration: 5, alias: 'radio' },
  candyRain: { name: 'Candy Rain', color: '#b366ff', icon: '🍬', duration: 7, alias: 'coinStorm' },
  mintChill: { name: 'Mint Chill', color: '#6be8ff', icon: '❄', duration: 8, alias: 'freeze' },
  jawbreakerCrush: { name: 'Jawbreaker Crush', color: '#3d7bff', icon: '●', duration: 7.5, alias: 'bulldoze' },
  caramelGlide: { name: 'Caramel Glide', color: '#ffb347', icon: '☁', duration: 8, alias: 'glide' },
  tripleSprinkle: { name: '3x Sprinkle Fever', color: '#ff6fd8', icon: '×3', duration: 8, alias: 'tripleXp' },
  caneComboLock: { name: 'Cane Combo Lock', color: '#ff4d6d', icon: '⚓', duration: 9, alias: 'luckyStar' },
  taffyTurbo: { name: 'Taffy Turbo', color: '#ff9a3c', icon: '⚡', duration: 6, alias: 'dash' },
  candyComet: { name: 'Candy Comet', color: '#7af0ff', icon: '☄', duration: 5, alias: 'rocket' },
  sugarWings: { name: 'Sugar Wings', color: '#b8f0ff', icon: '✈', duration: 4, alias: 'glide' },
};

/* ── collectibles / currencies ────────────────────────────────── */

export const CURRENCIES = [
  { id: 'coins', name: 'Candy Stars', icon: '★', color: '#ffd34a' },
  { id: 'blossoms', name: 'Gems', icon: '◈', color: '#ff9ecf' },
  { id: 'keys', name: 'Spirit Tokens', icon: '❥', color: '#ffe27a' },
  { id: 'shards', name: 'Hollow Shards', icon: '⟁', color: '#bfa8ff' },
  { id: 'dust', name: 'Rainbow Dust', icon: '✧', color: '#a8fff0' },
  { id: 'crystals', name: 'Cosmic Crystals', icon: '❖', color: '#8ff0ff' },
  { id: 'fragments', name: 'Eternal Fragments', icon: '✷', color: '#ffd6ff' },
];

/* ── special puffles ──────────────────────────────────────────── */

const special = (id, name, typeId, pal, rarity, blurb, extra = {}) => ({
  id: `special.${id}`,
  name,
  rarity,
  special: true,
  type: typeId,
  shiny: '',
  price: 160,
  currency: 'blossoms',
  blurb,
  pal,
  accessory: TYPE_BY_ID[typeId]?.accessory || 'star',
  skill: TYPE_BY_ID[typeId]?.skill || 'Coin Burst',
  // Specials take their base species' ability unless they set their own.
  ability: TYPE_BY_ID[typeId]?.ability || abilityNamed(typeId),
  ...extra,
});

/** The mascot: the first puffle ever found, and the puffle you start with. */
export const SPRINKLEPUFF = special(
  'sprinklepuff',
  'Sprinklepuff',
  'candy',
  { a: '#fff0fb', b: '#ff9ed8', fluff: '#ffc6ea', belly: '#fffafd', cheek: '#8fd8ff', iris: '#3f9fe0', crystal: '#fff0a8', aura: '#ffd6f6' },
  'mythic',
  'The first Sprite Puffle. Cotton candy fur, a rainbow frosting tuft and sprinkle-covered cheeks.',
  { price: 0, currency: 'coins', rainbow: true, magnetised: true, skill: 'Rainbow Bounce', accessory: 'prime', starter: true }
);

import { CANDY_LEVELS, CANDY_WORLDS } from './candyWorlds.js';
import { EXPANSION_LEVEL_TYPES, EXPANSION2_LEVEL_TYPES } from './level-types.js';

export const SPECIALS = [
  SPRINKLEPUFF,
  special('frogadier', 'Frogadier Puffle', 'nature', { a: '#dfffbf', b: '#3fb03a', fluff: '#8fe06a', belly: '#f4ffe0', cheek: '#ffb03c', iris: '#2f7a2a', crystal: '#c6ff7a', aura: '#8fff9a' }, 'legendary', 'Lily-pad landings only.'),
  special('candyskull', 'Candy Skull Puffle', 'candy', { a: '#fff0f8', b: '#ff8fc2', fluff: '#ffc3dd', belly: '#ffffff', cheek: '#ff4f8f', iris: '#c93f78', crystal: '#ffffff', aura: '#ffb3d9' }, 'epic', 'Sweet to the bone.'),
  special('raddragon', 'Radioactive Dragon Puffle', 'radioactive', { a: '#e6ffb0', b: '#63d21a', fluff: '#b6f45c', belly: '#f6ffe0', cheek: '#ffb03c', iris: '#4f8f1a', crystal: '#c6ff4a', aura: '#b6ff6a' }, 'mythic', 'Breathes neon. Judges you.'),
  special('cottoncandy', 'Cotton Candy Puffle', 'candy', { a: '#ffe6f8', b: '#8fd8ff', fluff: '#ffc6ea', belly: '#ffffff', cheek: '#ff9fd4', iris: '#5b9fd6', crystal: '#ffd6ff', aura: '#c6f0ff' }, 'rare', 'Sticky in the best way.'),
  special('marshmallow', 'Marshmallow Puffle', 'candy', { a: '#ffffff', b: '#ffe6d6', fluff: '#fff2e6', belly: '#ffffff', cheek: '#ffb8c4', iris: '#c98a6a', crystal: '#fff3e0', aura: '#fff2e6' }, 'uncommon', 'Toast the edges. Please.'),
  special('ghost', 'Ghost Puffle', 'spirit', { a: '#f2fff8', b: '#c6e8ff', fluff: '#e0f4ff', belly: '#ffffff', cheek: '#c6d8ff', iris: '#6a8fd6', crystal: '#d8f6ff', aura: '#dff4ff' }, 'epic', 'Boos politely.'),
  special('pumpkin', 'Pumpkin Puffle', 'magma', { a: '#ffd9a8', b: '#ff8a2a', fluff: '#ffb36a', belly: '#fff0d6', cheek: '#ff5f3c', iris: '#8a3a1a', crystal: '#ffd36e', aura: '#ffa34a' }, 'rare', 'Smells of cinnamon and chaos.'),
  special('zombie', 'Zombie Puffle', 'radioactive', { a: '#d8e8b0', b: '#7a9a4a', fluff: '#a8c06a', belly: '#e8f0d0', cheek: '#c68a8a', iris: '#4f6a2a', crystal: '#b6d85c', aura: '#a8c06a' }, 'epic', 'Wants your brains. And a hug.'),
  special('galaxyfox', 'Galaxy Fox Puffle', 'galaxy', { a: '#a89aff', b: '#2a1a5f', fluff: '#8f7ae6', belly: '#3a2470', cheek: '#ff8fd6', iris: '#ffd6ff', crystal: '#ffd6ff', aura: '#a89aff' }, 'legendary', 'Curls around constellations.'),
  special('crystaldeer', 'Crystal Deer Puffle', 'crystal', { a: '#eaf6ff', b: '#8fdcff', fluff: '#c6ecff', belly: '#ffffff', cheek: '#c6b0ff', iris: '#4f8fc4', crystal: '#c6a8ff', aura: '#b6e8ff' }, 'epic', 'Antlers of frozen starlight.'),
  special('starbunny', 'Star Bunny Puffle', 'celestial', { a: '#fffbe0', b: '#ffd15c', fluff: '#ffe9a0', belly: '#ffffff', cheek: '#ff9fd4', iris: '#c98a12', crystal: '#fff3a8', aura: '#ffe066' }, 'legendary', 'Hops between stars.'),
  // New special variants for remaining types
  special('shadowstep', 'Shadow Step Puffle', 'shadow', { a: '#4a3a7a', b: '#1a1030', fluff: '#5a4a8a', belly: '#2a1a4a', cheek: '#ff7fb0', iris: '#ffd6a8', crystal: '#9d7bff', aura: '#6a5ad6' }, 'epic', 'Steps between heartbeats.'),
  special('frostbite', 'Frostbite Puffle', 'frost', { a: '#c0f0ff', b: '#40b0e0', fluff: '#90d8f0', belly: '#ffffff', cheek: '#ffb8e4', iris: '#2f7fc4', crystal: '#a8f0ff', aura: '#c0e8ff' }, 'legendary', 'Leaves snowprints on warm afternoons.'),
  special('magmaborn', 'Magma Born Puffle', 'lava', { a: '#ffe0a0', b: '#ff4a1c', fluff: '#ff8040', belly: '#ffe0c0', cheek: '#ff4f7a', iris: '#a82410', crystal: '#ffd36e', aura: '#ff6a2a' }, 'mythic', 'Lava lamps are its lullabies.'),
  special('thunderclap', 'Thunderclap Puffle', 'lightning', { a: '#fff8c0', b: '#e0c010', fluff: '#ffe040', belly: '#fffdf0', cheek: '#ff7fd0', iris: '#985a08', crystal: '#fff3a8', aura: '#ffe040' }, 'epic', 'Static clings to its fluff.'),
  special('tidewalker', 'Tidewalker Puffle', 'ocean', { a: '#a0e8ff', b: '#1a80c0', fluff: '#60c0e0', belly: '#e0f8ff', cheek: '#ffa8c4', iris: '#105f98', crystal: '#c6f6ff', aura: '#80d8ff' }, 'rare', 'Smells of salt and naps on warm rocks.'),
  special('chronos', 'Chronos Puffle', 'time', { a: '#e0d8f0', b: '#5a4a90', fluff: '#a898d0', belly: '#f0ecff', cheek: '#ffb3d9', iris: '#4a3a7a', crystal: '#e0d6ff', aura: '#b0a0d8' }, 'legendary', 'Always early. Always late.'),
  special('stargazer', 'Stargazer Puffle', 'cosmic', { a: '#9080e0', b: '#1a1a50', fluff: '#7060c0', belly: '#202050', cheek: '#ffb3f0', iris: '#c0b0ff', crystal: '#fff0ff', aura: '#8070d0' }, 'mythic', 'Keeps a tiny galaxy in its belly fluff.'),
  special('slumber', 'Slumber Puffle', 'dream', { a: '#e8d8ff', b: '#9060d0', fluff: '#c8a8f0', belly: '#f8f0ff', cheek: '#ffa8da', iris: '#6a42b9', crystal: '#ffd6ff', aura: '#d0b8ff' }, 'epic', 'Half awake, half made of clouds.'),
  special('neonpulse', 'Neon Pulse Puffle', 'neon', { a: '#c0fff0', b: '#10d0a0', fluff: '#60ffe0', belly: '#e8fffc', cheek: '#ff5fb0', iris: '#108f7c', crystal: '#ff6fd8', aura: '#40ffc0' }, 'rare', 'Buzzes at a frequency only parties understand.'),
  special('circuit', 'Circuit Puffle', 'cyber', { a: '#c0e0ff', b: '#3060b0', fluff: '#80b0e0', belly: '#e8f4ff', cheek: '#ff7fd0', iris: '#204fa0', crystal: '#6ff0ff', aura: '#70a8e0' }, 'epic', 'Runs on bubblegum and bandwidth.'),
  special('runekeeper', 'Runekeeper Puffle', 'ancient', { a: '#ffe0b0', b: '#a06030', fluff: '#d09060', belly: '#fff4e0', cheek: '#ff9a8a', iris: '#6a3a1a', crystal: '#5fe6cf', aura: '#e0b080' }, 'legendary', 'Older than the first gate.'),
  special('monarch', 'Monarch Puffle', 'royal', { a: '#fff0c0', b: '#9040c0', fluff: '#d080e0', belly: '#fff4ff', cheek: '#ff7fbf', iris: '#5a2090', crystal: '#ffd36e', aura: '#c090d8' }, 'mythic', 'Expects a red carpet.'),
  // New Puffle special variants
  special('fintastic', 'Fintastic Puffle', 'shark', { a: '#80c8ff', b: '#1a6fa8', fluff: '#50a0d0', belly: '#d8e8ff', cheek: '#ff8fc4', iris: '#105f98', crystal: '#8ff0ff', aura: '#40a0d8' }, 'epic', 'Small but fierce.'),
  special('skydive', 'Skydive Puffle', 'pigeon', { a: '#b0a8a0', b: '#5a5048', fluff: '#908880', belly: '#d8d4d0', cheek: '#ff9fc4', iris: '#3a3028', crystal: '#c8c0b8', aura: '#a09890' }, 'rare', 'Coos at the moon.'),
  special('goodboy', 'Good Boy Puffle', 'dog', { a: '#c09060', b: '#6a4020', fluff: '#a07040', belly: '#e0d0c0', cheek: '#ff8fc4', iris: '#4a2810', crystal: '#ffd36e', aura: '#b08050' }, 'legendary', 'Loyal to the bone.'),
  special('rainbowdash', 'Glitter Dreaming', 'unicorn', { a: '#ffb0d8', b: '#c060e0', fluff: '#e090f0', belly: '#fff0fa', cheek: '#ff9fd4', iris: '#7a3fc4', crystal: '#ffd6ff', aura: '#d880e8' }, 'mythic', 'Half awake, half made of rainbows.'),
  special('boneday', 'Bone Day Puffle', 'skull', { a: '#f0e0f0', b: '#d060a0', fluff: '#e090c0', belly: '#ffffff', cheek: '#ff4f8f', iris: '#b93f68', crystal: '#ffffff', aura: '#e8a0c8' }, 'epic', 'Sweet to the bone.'),
  special('electricalpigeon', 'Electrical Pigeon', 'pigeon', { a: '#fff8a8', b: '#e0c010', fluff: '#ffe860', belly: '#fffdf0', cheek: '#ff7fd0', iris: '#8a6a08', crystal: '#fff3a8', aura: '#ffe040' }, 'epic', 'Static in every feather.'),
  special('plasma', 'Plasma Variant', 'neon', { a: '#ff9ae8', b: '#a02fd0', fluff: '#e070ff', belly: '#ffe8ff', cheek: '#5fffe0', iris: '#7a1fa8', crystal: '#ffd6ff', aura: '#d060ff' }, 'mythic', 'Crackles with borrowed starlight.'),
  special('snowglobe', 'Snow Globe Melton', 'frost', { a: '#eaffff', b: '#8fd8f0', fluff: '#c6f0ff', belly: '#ffffff', cheek: '#ffb3d9', iris: '#3f8fc4', crystal: '#d8f6ff', aura: '#b0ecff' }, 'legendary', 'Shake gently for snowfall.'),
  special('radioactivechicken', 'Radioactive Chicken', 'pigeon', { a: '#e6ffb0', b: '#63d21a', fluff: '#b6f45c', belly: '#f6ffe0', cheek: '#ffb03c', iris: '#4f8f1a', crystal: '#c6ff4a', aura: '#b6ff6a' }, 'mythic', 'Clucks in three colours.'),
  special('neonskull', 'Neon Sugar Skull', 'skull', { a: '#ffe0f8', b: '#ff3fa0', fluff: '#ff90d0', belly: '#ffffff', cheek: '#5fffe0', iris: '#c01f78', crystal: '#5fffe0', aura: '#ff70c8' }, 'legendary', 'Lights up the whole ofrenda.'),
  special('aurorafox', 'Aurora Fox Puffle', 'fox', { a: '#d8fff6', b: '#5a7bdb', fluff: '#91d7e8', belly: '#f7ffff', cheek: '#ff9bd1', iris: '#354a99', crystal: '#fff3a8', aura: '#8fffe5' }, 'mythic', 'A fox whose ears catch the colors of the northern sky.'),
  special('moonbunny', 'Moonbeam Bunny Puffle', 'bunny', { a: '#f6edff', b: '#a27bd7', fluff: '#d0b8f3', belly: '#ffffff', cheek: '#ffb2dc', iris: '#67458f', crystal: '#fff0a8', aura: '#d8c0ff' }, 'legendary', 'Leaves a little moon-glow wherever it hops.'),
  special('honeybee', 'Honeyglow Bee Puffle', 'bee', { a: '#fff4bd', b: '#df8f22', fluff: '#ffcf4f', belly: '#fff9e6', cheek: '#ff997f', iris: '#73431b', crystal: '#fff4a8', aura: '#ffd45c' }, 'epic', 'A cheerful bee with warm golden stripes and bright wings.'),
  special('coralotl', 'Coral Axolotl Puffle', 'axolotl', { a: '#ffe9f4', b: '#eb6d9d', fluff: '#ffb0ca', belly: '#fffaff', cheek: '#ff739f', iris: '#8b3769', crystal: '#8ff0ff', aura: '#ffa8d7' }, 'mythic', 'Its soft coral frills shimmer with lagoon light.'),
  special('starlitowl', 'Starlit Owl Puffle', 'owl', { a: '#fff0ce', b: '#9871b5', fluff: '#c3a0cf', belly: '#fff9e8', cheek: '#ffa7b5', iris: '#574172', crystal: '#fff3a8', aura: '#cfb4ff' }, 'legendary', 'A quiet night flier with tiny constellations in its feathers.'),
  special('banditmask', 'Bandit Raccoon Puffle', 'raccoon', { a: '#e4efff', b: '#59667c', fluff: '#9eabc0', belly: '#ffffff', cheek: '#ff9ec5', iris: '#334057', crystal: '#c8e8ff', aura: '#a8c8f0' }, 'epic', 'A playful masked collector with a ringed tail.'),
  special('shellspark', 'Shellspark Turtle Puffle', 'turtle', { a: '#e3ffc7', b: '#438a62', fluff: '#8ecb92', belly: '#fff8d8', cheek: '#ff9b9b', iris: '#28553c', crystal: '#8ff0d0', aura: '#8de8b0' }, 'legendary', 'A tiny guardian with a glittering, flower-pattern shell.'),
  // The three reference skins: a violet eclipse, a lily-pad sprout and an
  // iridescent butterfly.
  special('eclipse', 'Eclipse Puffle', 'galaxy', { a: '#b07dff', b: '#2a0a4a', fluff: '#6a3fc4', belly: '#16062c', cheek: '#ff6ad5', iris: '#ffe0ff', crystal: '#d6b3ff', aura: '#9a5cff' }, 'celestial', 'A hole in the sky with very good manners.', { accessory: 'ring', skill: 'Galaxy Warp' }),
  special('lilypad', 'Lilypad Puffle', 'nature', { a: '#a8bf62', b: '#41571a', fluff: '#8aa84a', belly: '#c8d88a', cheek: '#ff9ec4', iris: '#2f8f5f', crystal: '#ffd0e0', aura: '#8fc23f' }, 'legendary', 'Grows a fresh lily pad every spring.', { accessory: 'petal', skill: 'Air Glide' }),
  special('flutterwing', 'Flutterwing Puffle', 'fairy', { a: '#fbfaf1', b: '#dcefe6', fluff: '#f4fbf7', belly: '#ffffff', cheek: '#ffb3c8', iris: '#c47a12', crystal: '#a8f0ff', aura: '#bff0e8' }, 'mythic', 'Catches every colour in the light at once.', { accessory: 'mothwings', skill: 'Air Glide' }),
  // Plinko skins: four painted coats that only ever turn up on the Plinko board.
  special('bokeh', 'Bokeh Puffle', 'cosmic', { a: '#1b1530', b: '#0a0813', fluff: '#3b2f5c', belly: '#b9a4ff', cheek: '#ff5fd0', iris: '#dff0ff', crystal: '#a8f0ff', aura: '#8a6bff' }, 'celestial', 'A drifting galaxy of soft, out-of-focus lights.', {
    plinkoOnly: true,
    body: ['#191433', '#07060f'],
    accessory: 'crescent',
    skill: 'Galaxy Warp',
    style: { id: 'bokeh', name: 'Bokeh', pattern: 'bokeh', scale: 1.6, strength: 0.85 },
    patternColors: ['#ff3fa4', '#5fdc4e', '#4aa8ff', '#ffa530', '#b76bff', '#ffffff'],
  }),
  special('prismstreak', 'Prismstreak Puffle', 'crystal', { a: '#241030', b: '#0b0710', fluff: '#5a2a7a', belly: '#ffd9ff', cheek: '#ff7fd0', iris: '#fff0ff', crystal: '#ffd6ff', aura: '#c23aff' }, 'divine', 'Light falls through it in coloured curtains.', {
    plinkoOnly: true,
    body: ['#241030', '#0b0710'],
    accessory: 'halo',
    skill: 'Crystal Vision',
    style: { id: 'prismstreak', name: 'Prism Streak', pattern: 'streaks', scale: 1.5, strength: 0.8 },
    patternColors: ['#ffe14a', '#ff9f2a', '#ff3a5a', '#ff2fb8', '#c23aff', '#6a5bff', '#3fa9ff', '#35e6c8', '#5fdc4e', '#c8ff5a'],
  }),
  special('doodleprint', 'Doodle Puffle', 'neon', { a: '#3fd6cf', b: '#1aa3ad', fluff: '#5ee2da', belly: '#a8f7ef', cheek: '#ff9ec4', iris: '#0e2a2e', crystal: '#9ff7f0', aura: '#35e6c8' }, 'legendary', 'Covered nose to tail in tiny puffle doodles.', {
    plinkoOnly: true,
    body: ['#3fd6cf', '#1aa3ad'],
    accessory: 'leaf',
    skill: 'Double Jump',
    style: { id: 'doodle', name: 'Doodle', pattern: 'doodle', scale: 1.4, strength: 0.75 },
    patternColors: ['#22343a', '#2c4450'],
  }),
  special('goldstar', 'Goldstar Puffle', 'royal', { a: '#3a2510', b: '#1a1108', fluff: '#6a4a1e', belly: '#ffdf9a', cheek: '#ffcf6a', iris: '#fff2c0', crystal: '#ffd34a', aura: '#ffb02a' }, 'divine', 'Flecked with gold stars from nose to feet.', {
    plinkoOnly: true,
    body: ['#3a2510', '#1a1108'],
    accessory: 'star',
    skill: 'Coin Burst',
    style: { id: 'goldstars', name: 'Gold Star', pattern: 'goldstars', scale: 1.5, strength: 0.9 },
    patternColors: ['#ffcf4a', '#fff3b0', '#ff9f2a'],
  }),
  // The candy reference sheet: a bag of gummy bears and a sugared gumdrop.
  special('jellyglow', 'Jellyglow Puffle', 'candy', { a: '#ff9fd8', b: '#5fd8ff', fluff: '#ffc6ec', belly: '#fff2fb', cheek: '#ff6fa8', iris: '#2a5a8a', crystal: '#9ff0ff', aura: '#ff9fdc' }, 'mythic', 'A whole bag of gummy bears in one wobbly coat.', {
    body: ['#ff8fce', '#59d2f5'],
    accessory: 'halo',
    skill: 'Rainbow Bounce',
    style: { id: 'gummy', name: 'Gummy Glass', pattern: 'gummy', scale: 1.5, strength: 0.9 },
    patternColors: ['#ff3b5a', '#ffb02f', '#ffe84a', '#5fdc4e', '#4aa8ff', '#b76bff', '#3fe0d0'],
  }),
  special('sugarcrust', 'Sugarcrust Puffle', 'candy', { a: '#fff6fb', b: '#ffb9d4', fluff: '#ffe3f0', belly: '#ffffff', cheek: '#ff8fbc', iris: '#a05a7a', crystal: '#ffe6f2', aura: '#ffd6ea' }, 'legendary', 'Rolled in sugar while it was still warm.', {
    body: ['#fff4fa', '#ffa8c9'],
    accessory: 'star',
    skill: 'Coin Burst',
    style: { id: 'sugared', name: 'Sugared', pattern: 'sugared', scale: 2, strength: 0.8 },
    patternColors: ['#ffffff', '#fff4fb', '#ffe6f2'],
  }),
  // The cosmic sheet: concentric rainbow bands and an oil-slick marble.
  special('prismswirl', 'Prismswirl Puffle', 'crystal', { a: '#ff2fd0', b: '#2fe8ff', fluff: '#ff9ae8', belly: '#fff0ff', cheek: '#ff5fa8', iris: '#2a3a8a', crystal: '#7ff0ff', aura: '#c46bff' }, 'divine', 'Wears every colour in one long lick of fur.', {
    body: ['#ff2fd0', '#2fe8ff'],
    accessory: 'halo',
    skill: 'Rainbow Bounce',
    style: { id: 'prismswirl', name: 'Prism Swirl', pattern: 'prismswirl', scale: 1.4, strength: 0.95 },
    patternColors: ['#ff2f5a', '#ff9f2a', '#ffe84a', '#5fdc4e', '#2fe8ff', '#4a7bff', '#b76bff'],
  }),
  special('oilslick', 'Oilslick Puffle', 'shadow', { a: '#241640', b: '#0b0718', fluff: '#3a2460', belly: '#2a1848', cheek: '#ff5fa8', iris: '#bfffe8', crystal: '#7ff0d0', aura: '#8f4bff' }, 'mythic', 'Rainbows slide over it like petrol on water.', {
    body: ['#1a1030', '#2b1b4a'],
    accessory: 'crescent',
    skill: 'Speed Dash',
    style: { id: 'oilslick', name: 'Oil Slick', pattern: 'oilslick', scale: 1.3, strength: 0.9 },
    patternColors: ['#ff2fa8', '#ffd24a', '#5fffc0', '#3fa9ff', '#b26bff'],
  }),
  // The op-art and ember references: hard neon wedges and molten veins.
  special('sunburst', 'Sunburst Puffle', 'neon', { a: '#ff2f8f', b: '#2fe8ff', fluff: '#ff9ae8', belly: '#fff2ff', cheek: '#ff4f9f', iris: '#2a1a6a', crystal: '#5fffd0', aura: '#ff4fc8' }, 'divine', 'All the colours, all at once, all the time.', {
    body: ['#ff2f8f', '#2fe8ff'],
    accessory: 'star',
    skill: 'Lightning Warp',
    style: { id: 'sunburst', name: 'Sunburst', pattern: 'sunburst', scale: 1.3, strength: 0.95 },
    patternColors: ['#ff2f8f', '#7a2fff', '#2f6bff', '#2fe8ff', '#5fdc4e', '#c8ff4a'],
  }),
  special('embervein', 'Embervein Puffle', 'lava', { a: '#ff8a3a', b: '#1a0604', fluff: '#3a1208', belly: '#2a0c06', cheek: '#ff6a3a', iris: '#ffd24a', crystal: '#ff9a4a', aura: '#ff5a1a' }, 'mythic', 'A coal that never finished cooling.', {
    body: ['#3a1208', '#120406'],
    accessory: 'crescent',
    skill: 'Magma Dash',
    style: { id: 'embervein', name: 'Ember Vein', pattern: 'embervein', scale: 1.5, strength: 0.9 },
    patternColors: ['#ff3a1a', '#ff8f1a', '#ffd24a', '#8fe8ff'],
  }),
  // The light-rain references: cold cyan shafts, and the same rain in rose.
  special('lightfall', 'Lightfall Puffle', 'crystal', { a: '#7ff7ff', b: '#06182a', fluff: '#2fe8ff', belly: '#0a2a40', cheek: '#6ff2ff', iris: '#bff7ff', crystal: '#9ff7ff', aura: '#2fe8ff' }, 'divine', 'Walks under a private rain of light.', {
    body: ['#04121e', '#0a2f44'],
    accessory: 'halo',
    skill: 'Crystal Vision',
    style: { id: 'lightfall', name: 'Lightfall', pattern: 'lightfall', scale: 1.4, strength: 0.95 },
    patternColors: ['#2fe8ff', '#7ff7ff', '#1f9fff'],
  }),
  special('rosebeam', 'Rosebeam Puffle', 'dream', { a: '#ff7fc8', b: '#160310', fluff: '#ff2f9f', belly: '#2a0720', cheek: '#ffb3e0', iris: '#ffd0ea', crystal: '#ff8fdc', aura: '#ff2f9f' }, 'mythic', 'Carries its own rose-coloured downpour.', {
    body: ['#160310', '#2a0720'],
    accessory: 'crescent',
    skill: 'Star Storm',
    style: { id: 'rosebeam', name: 'Rose Beam', pattern: 'rosebeam', scale: 1.3, strength: 0.95 },
    patternColors: ['#ff2f9f', '#ff7fc8', '#ffd0ea', '#ffb3e0'],
  }),
  // The fur references: long rainbow fleece, pastel marble, a comet band and
  // layered translucent petals.
  special('rainbowfleece', 'Rainbowfleece Puffle', 'dream', { a: '#ffb3e6', b: '#3a1e4a', fluff: '#ffe0f2', belly: '#fff4fb', cheek: '#ff9ecf', iris: '#ffd0ea', crystal: '#8ff0ff', aura: '#ffd6f0' }, 'mythic', 'Every strand of its coat is a different colour.', {
    body: ['#3a1e4a', '#ffd6f0'],
    accessory: 'star',
    skill: 'Star Storm',
    style: { id: 'rainbowfleece', name: 'Rainbow Fleece', pattern: 'rainbowfleece', scale: 1.2, strength: 0.9 },
    puffleModel: 'confetti',
    modelSkin: 'rainbowfleece',
    eyeColor: '#ffd0ea',
    furSkin: true,
    model3d: true,
    patternColors: ['#ff6fae', '#ffb24a', '#ffe84a', '#7ef0a0', '#6fd0ff', '#c6a8ff'],
  }),
  // The dense rainbow pelt reference: long strands, colour over colour.
  special('prismpelt', 'Prismpelt Puffle', 'dream', { a: '#ff4fa8', b: '#4a1a6a', fluff: '#ff9ad8', belly: '#ffe6f6', cheek: '#ff5fb0', iris: '#fff0ff', crystal: '#9ff0ff', aura: '#ff7fd0' }, 'celestial', 'A thick rainbow pelt, one long strand over another.', {
    body: ['#ff3f9f', '#5a1a7a'],
    accessory: 'halo',
    skill: 'Rainbow Bounce',
    style: { id: 'prismpelt', name: 'Prism Pelt', pattern: 'prismpelt', scale: 1.6, strength: 0.95 },
    patternColors: ['#ff2f6f', '#ff6a3a', '#ffb02f', '#ffe84a', '#7ef08a', '#3fe0d0', '#4aa8ff', '#a06bff'],
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'rainbow',
    eyeColor: '#fff0ff',
    furSkin: true,
    model3d: true,
  }),
  // Three more long-fur coats, sold for gems in the shop.
  special('aurorafur', 'Aurorafur Puffle', 'dream', { a: '#7cf0c8', b: '#2a1a5a', fluff: '#bfffe8', belly: '#e8fff8', cheek: '#7cf0c8', iris: '#d8fff0', crystal: '#8fffe0', aura: '#7cf0c8' }, 'divine', 'Long fur that hangs like a green and violet aurora.', {
    body: ['#3ae0b0', '#3a2a8a'],
    accessory: 'halo',
    skill: 'Air Glide',
    style: { id: 'aurorafur', name: 'Aurora Fur', pattern: 'aurorafur', scale: 1.4, strength: 0.92 },
    patternColors: ['#5fffc8', '#8fffe0', '#b8a8ff', '#7c8cff', '#c6a8ff', '#5fe0ff'],
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'aurora',
    eyeColor: '#d8fff0',
    furSkin: true,
    model3d: true,
  }),
  special('sunsetfur', 'Sunsetfur Puffle', 'dream', { a: '#ff9a5a', b: '#5a1a3a', fluff: '#ffc6a0', belly: '#fff0e0', cheek: '#ff8f6a', iris: '#ffe0c0', crystal: '#ffd166', aura: '#ff9a5a' }, 'mythic', 'Long fur banded in coral, gold and rose.', {
    body: ['#ff8a4a', '#7a2a5a'],
    accessory: 'star',
    skill: 'Star Storm',
    style: { id: 'sunsetfur', name: 'Sunset Fur', pattern: 'sunsetfur', scale: 1.5, strength: 0.92 },
    patternColors: ['#ff5f6f', '#ff8f4a', '#ffc04a', '#ffe08a', '#ff9ec0', '#c06aff'],
    puffleModel: '',
    modelSkin: 'sunset',
    eyeColor: '#ffe0c0',
    furSkin: true,
    model3d: true,
  }),
  special('candyfur', 'Candyfur Puffle', 'dream', { a: '#ffb8e8', b: '#3a2a6a', fluff: '#ffe0f6', belly: '#fff4fc', cheek: '#ff9ed8', iris: '#ffe8ff', crystal: '#9ff0ff', aura: '#ffb8e8' }, 'celestial', 'Long fur in soft candy floss pink and blue.', {
    body: ['#ff9ed8', '#6a8aff'],
    accessory: 'halo',
    skill: 'Rainbow Bounce',
    style: { id: 'candyfur', name: 'Candy Fur', pattern: 'candyfur', scale: 1.5, strength: 0.9 },
    patternColors: ['#ff9ed8', '#ffc6ec', '#c6b8ff', '#9fd8ff', '#bfffe8', '#ffffff'],
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'candyfur',
    eyeColor: '#ffe8ff',
    furSkin: true,
    model3d: true,
  }),
  // Painted coats: the fur is a real picture, wrapped right round the body.
  special('spectrumfur', 'Spectrum Puffle', 'dream', { a: '#ff4f8f', b: '#3a1050', fluff: '#ffc6dc', belly: '#fff0f6', cheek: '#ff6f9f', iris: '#fff0ff', crystal: '#8ff0ff', aura: '#ff6f9f' }, 'mythic', 'A full-rainbow pelt, bright strand over bright strand.', {
    body: ['#ff4f8f', '#5a2a8a'],
    accessory: 'halo',
    skill: 'Rainbow Bounce',
    style: { id: 'spectrumfur', name: 'Spectrum Coat', pattern: 'prismpelt', scale: 1.5, strength: 0.9 },
    furImage: 'spectrum',
    price: 180,
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'spectrum',
    eyeColor: '#ffe6f6',
    furSkin: true,
    model3d: true,
  }),
  special('babyrainbowfur', 'Baby Rainbow Puffle', 'dream', { a: '#ffd6f0', b: '#c6b8ff', fluff: '#ffe8f8', belly: '#fff8ff', cheek: '#ffc6e8', iris: '#fff0ff', crystal: '#bfffe8', aura: '#ffd6f0' }, 'celestial', 'Soft pastel rainbow fur, like a cloud of cotton candy.', {
    body: ['#ffd6f0', '#b8ccff'],
    accessory: 'halo',
    skill: 'Air Glide',
    style: { id: 'babyrainbowfur', name: 'Baby Rainbow Coat', pattern: 'candyfur', scale: 1.4, strength: 0.85 },
    furImage: 'babyrainbow',
    price: 150,
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'babyrainbow',
    eyeColor: '#fff0ff',
    furSkin: true,
    model3d: true,
  }),
  special('holofur', 'Holo Puffle', 'crystal', { a: '#9ff7ff', b: '#3a2a8a', fluff: '#d8fbff', belly: '#f0feff', cheek: '#b8f0ff', iris: '#e8ffff', crystal: '#c6f6ff', aura: '#9ff7ff' }, 'divine', 'Iridescent fur with light bands and glitter.', {
    body: ['#9ff7ff', '#7a5aff'],
    accessory: 'star',
    skill: 'Crystal Vision',
    style: { id: 'holofur', name: 'Holo Coat', pattern: 'prismpelt', scale: 1.4, strength: 0.92 },
    furImage: 'holo',
    price: 200,
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'holo',
    eyeColor: '#e8ffff',
    furSkin: true,
    model3d: true,
  }),
  special('glitterswirlfur', 'Glitter Swirl Puffle', 'dream', { a: '#ffd34a', b: '#5a1a6a', fluff: '#ffeaa8', belly: '#fff8e0', cheek: '#ffc6a0', iris: '#fff0d0', crystal: '#ffd34a', aura: '#ffd34a' }, 'eternal', 'Rainbow fur shot through with gold glitter.', {
    body: ['#ffd34a', '#8a3ab0'],
    accessory: 'star',
    skill: 'Star Storm',
    style: { id: 'glitterswirlfur', name: 'Glitter Swirl Coat', pattern: 'prismpelt', scale: 1.4, strength: 0.94 },
    furImage: 'glitterswirl',
    price: 220,
    rainbowDetails: true,
    puffleModel: 'confetti',
    modelSkin: 'glitterswirl',
    eyeColor: '#fff0d0',
    furSkin: true,
    model3d: true,
  }),
  // Four skins from the new sheets. All of them wear the white character
  // model, and their coat colour goes on it.
  special('galaxyfur', 'Galaxy Puffle', 'galaxy', { a: '#c6a8ff', b: '#2a1050', fluff: '#d8c0ff', belly: '#1a0838', cheek: '#ff9ee8', iris: '#f0e0ff', crystal: '#ffffff', aura: '#a87aff' }, 'divine', 'A violet night sky full of stars, worn like a coat.', {
    body: ['#8a5ae0', '#2a1050'],
    accessory: 'crescent',
    style: { id: 'galaxyfur', name: 'Galaxy Coat', pattern: 'prismpelt', scale: 1.4, strength: 0.92 },
    puffleModel: 'white',
    modelSkin: 'galaxy',
    furImage: 'galaxy',
    eyeColor: '#f0e0ff',
    rainbowDetails: true,
    furSkin: true,
    model3d: true,
    price: 160,
  }),
  special('lavafur', 'Lava Puffle', 'lava', { a: '#ffd08a', b: '#3a1008', fluff: '#ffb070', belly: '#2a0a04', cheek: '#ff6a3a', iris: '#fff2c0', crystal: '#ffd24a', aura: '#ff8a3a' }, 'mythic', 'Cracked stone with lava veins, still warm.', {
    body: ['#ff8a3a', '#3a1008'],
    accessory: 'star',
    style: { id: 'lavafur', name: 'Lava Coat', pattern: 'embervein', scale: 1.3, strength: 0.92 },
    puffleModel: 'white',
    modelSkin: 'lava',
    eyeColor: '#fff2c0',
    rainbowDetails: true,
    furSkin: true,
    model3d: true,
    price: 180,
  }),
  // Six more coats, each painted with one of the pictures the player sent.
  special('candycane', 'Candy Cane Puffle', 'candy', { a: '#ff4f5e', b: '#fff4f2', fluff: '#ff8f98', belly: '#fffafa', cheek: '#ff7f8f', iris: '#e8e8f0', crystal: '#ffd6dc', aura: '#ff6f7f' }, 'mythic', 'Striped in red and white sugar cane from head to toe.', {
    body: ['#ff4f5e', '#fff4f2'],
    accessory: 'star',
    skill: 'Speed Dash',
    style: { id: 'candycane', name: 'Candy Cane Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 120,
  }),
  special('mosscoatur', 'Mossy Bark Puffle', 'nature', { a: '#8a9a3a', b: '#4a3020', fluff: '#a8b86a', belly: '#d8d0b8', cheek: '#c0d080', iris: '#f0ffe0', crystal: '#b8e08a', aura: '#7aa858' }, 'celestial', 'Rough bark with green moss, soft as a log that naps.', {
    body: ['#8a9a3a', '#4a3020'],
    accessory: 'leaf',
    skill: 'Air Glide',
    style: { id: 'mosscoatur', name: 'Mossy Bark Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 140,
  }),
  special('chromefur', 'Iridescent Chrome Puffle', 'crystal', { a: '#bfe8ff', b: '#8a6fd0', fluff: '#e8f6ff', belly: '#f6fbff', cheek: '#c6e0ff', iris: '#e8ffff', crystal: '#dff4ff', aura: '#9fd8ff' }, 'eternal', 'Polished chrome that shifts through the whole rainbow.', {
    body: ['#bfe8ff', '#8a6fd0'],
    accessory: 'halo',
    skill: 'Crystal Vision',
    style: { id: 'chromefur', name: 'Chrome Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 200,
  }),
  special('steamgear', 'Steamgear Puffle', 'royal', { a: '#d8b46a', b: '#5a4428', fluff: '#e8c88a', belly: '#f6e8c8', cheek: '#c6a070', iris: '#f6ead0', crystal: '#ffd97a', aura: '#c6a05a' }, 'divine', 'Riveted brass plates, pipes and turning gears.', {
    body: ['#d8b46a', '#5a4428'],
    accessory: 'crown',
    skill: 'Coin Burst',
    style: { id: 'steamgear', name: 'Steamgear Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 220,
  }),
  special('coinpelt', 'Coin Pelt Puffle', 'royal', { a: '#f0d480', b: '#8a6a24', fluff: '#ffe8a8', belly: '#fff6d8', cheek: '#e8c070', iris: '#7a5a14', crystal: '#ffe89a', aura: '#e8c05a' }, 'mythic', 'Its coat is a heap of bright gold coins.', {
    body: ['#f0d480', '#8a6a24'],
    accessory: 'crown',
    skill: 'Sweet Attraction',
    style: { id: 'coinpelt', name: 'Coin Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 160,
  }),
  special('cloudfur', 'Cloud Puffle', 'dream', { a: '#e8f4ff', b: '#b8d4f0', fluff: '#fbfeff', belly: '#ffffff', cheek: '#d8ecff', iris: '#4aa8e8', crystal: '#e8f8ff', aura: '#cfe8ff' }, 'divine', 'A nap in the sky, rolled into one soft cloud.', {
    body: ['#ffffff', '#c6e0f8'],
    accessory: 'halo',
    skill: 'Air Glide',
    style: { id: 'cloudfur', name: 'Cloud Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 170,
  }),
  special('glowvein', 'Glow Vein Puffle', 'neon', { a: '#7cff6a', b: '#0c1a10', fluff: '#b8ffa0', belly: '#16241a', cheek: '#5cff4a', iris: '#a8ff8a', crystal: '#7cff6a', aura: '#5cff4a' }, 'eternal', 'Glowing green veins that light up the dark.', {
    body: ['#7cff6a', '#0c1a10'],
    accessory: 'star',
    skill: 'Crystal Vision',
    style: { id: 'glowvein', name: 'Glow Vein Coat', pattern: 'plain', scale: 1, strength: 0.1 },
    furSkin: true,
    model3d: true,
    price: 200,
  }),
  special('goldfur', 'Gold Puffle', 'royal', { a: '#ffe8a8', b: '#8a5a18', fluff: '#ffd88a', belly: '#fff6dc', cheek: '#ffc0a0', iris: '#5a3810', crystal: '#fff3a8', aura: '#ffd45c' }, 'legendary', 'Honey gold fur and a little crown, ready for a parade.', {
    body: ['#ffd45c', '#8a5a18'],
    accessory: 'crown',
    style: { id: 'goldfur', name: 'Gold Coat', pattern: 'goldstars', scale: 1.4, strength: 0.9 },
    patternColors: ['#8a5a18', '#e8bc6a', '#fff3c0'],
    puffleModel: 'white',
    modelSkin: 'gold',
    eyeColor: '#9a5e1a',
    rainbowDetails: true,
    furSkin: true,
    model3d: true,
    price: 200,
  }),
  special('neonpelt', 'Neon Pelt Puffle', 'neon', { a: '#7cf0ff', b: '#101020', fluff: '#a8f8ff', belly: '#1a1a2a', cheek: '#7cf0ff', iris: '#7cf0ff', crystal: '#7cf0ff', aura: '#40e0ff' }, 'eternal', 'Black fur with glowing cyan lines.', {
    body: ['#3a3a5a', '#101020'],
    accessory: 'halo',
    style: { id: 'neonpelt', name: 'Neon Pelt Coat', pattern: 'oilslick', scale: 1.4, strength: 0.94 },
    puffleModel: 'white',
    modelSkin: 'neon',
    eyeColor: '#7cf0ff',
    rainbowDetails: true,
    furSkin: true,
    model3d: true,
    price: 240,
  }),
  special('pastelwisp', 'Pastelwisp Puffle', 'dream', { a: '#d8c6ff', b: '#1c1430', fluff: '#e8e0ff', belly: '#f6f2ff', cheek: '#ffc6ea', iris: '#c6b8ff', crystal: '#c6f6ff', aura: '#d8c6ff' }, 'divine', 'A cloud that learned how to nap.', {
    body: ['#1c1430', '#4a3a70'],
    accessory: 'crescent',
    skill: 'Crystal Vision',
    style: { id: 'pastelwisp', name: 'Pastel Wisp', pattern: 'pastelwisp', scale: 1.1, strength: 0.85 },
    patternColors: ['#ffd0ea', '#ffb3d9', '#d8c6ff', '#bfe4ff', '#d6f2e6'],
  }),
  special('comettail', 'Comettail Puffle', 'divine', { a: '#8fb8ff', b: '#08122e', fluff: '#c6d8ff', belly: '#e0eaff', cheek: '#ffb3e6', iris: '#8fd8ff', crystal: '#c6d8ff', aura: '#6fa8ff' }, 'mythic', 'It drags a small galaxy wherever it goes.', {
    body: ['#08122e', '#1c3a7a'],
    accessory: 'star',
    skill: 'Star Storm',
    style: { id: 'comettail', name: 'Comet Tail', pattern: 'comettail', scale: 1.3, strength: 0.95 },
    patternColors: ['#ffffff', '#bfe0ff', '#8fa8ff', '#ffd6ff'],
  }),
  special('petalglow', 'Petalglow Puffle', 'crystal', { a: '#ffe0f0', b: '#2a1a3a', fluff: '#fff0f8', belly: '#fff8fc', cheek: '#ffb3d9', iris: '#ffd0ea', crystal: '#a8f0d0', aura: '#ffd6ea' }, 'divine', 'Petals of light, layered like a flower.', {
    body: ['#2a1a3a', '#5a3a6a'],
    accessory: 'blossom',
    skill: 'Coin Burst',
    style: { id: 'petalglow', name: 'Petal Glow', pattern: 'petalglow', scale: 1.2, strength: 0.9 },
    patternColors: ['#ffb3d9', '#ffd6a8', '#d6f2e6', '#bfe4ff', '#e0c6ff'],
  }),
  // The Out of Time set: three puffles that fell in from outside the run.
  // They never drop from Plinko; the collection sells them for crystals. A
  // run mints one crystal per 600 m, so 25 crystals is about five long runs.
  special('voidoftime', 'Void of Time Puffle', 'galaxy', { a: '#e6c8ff', b: '#0d0620', fluff: '#8f5cff', belly: '#2a1a4a', cheek: '#ff8fe0', iris: '#bfffe8', crystal: '#e6d0ff', aura: '#9a5cff' }, 'celestial', 'A ring of starlight around a hole where the hour used to be.', {
    outOfTime: true,
    price: 25,
    currency: 'crystals',
    body: ['#1a0a33', '#050208'],
    accessory: 'ring',
    skill: 'Galaxy Warp',
    style: { id: 'voidswirl', name: 'Void Swirl', pattern: 'prismswirl', scale: 1.1, strength: 0.95 },
    patternColors: ['#f0e0ff', '#b47cff', '#7a5cff', '#5fb0ff', '#ff9ae8'],
  }),
  special('bloomoftime', 'Bloom of Time Puffle', 'nature', { a: '#b6ff8a', b: '#ff8fd0', fluff: '#c6ff9a', belly: '#fff6d6', cheek: '#ff9ec4', iris: '#3fb06a', crystal: '#ffe27a', aura: '#9fff8a' }, 'mythic', 'A whole garden grew on it while the clock stood still.', {
    outOfTime: true,
    price: 25,
    currency: 'crystals',
    rainbow: true,
    accessory: 'leaf',
    skill: 'Rainbow Bounce',
    style: { id: 'mossswirl', name: 'Moss Rainbow', pattern: 'rainbowfleece', scale: 1.5, strength: 0.95 },
    patternColors: ['#ff6fae', '#ffb24a', '#ffe84a', '#7ef0a0', '#5fd0ff', '#b08fff'],
  }),
  // Twelve coat skins from the character sheet: chrome, candy cane, a starry
  // night, gold coins, mossy wood, a glow, a cloud, gears, bubblegum, sea
  // glass, obsidian and diamond. All of them are free to wear.
  special('chrome', 'Iridescent Chrome Puffle', 'crystal', { a: '#c8e8ff', b: '#b8a8ff', fluff: '#e0f4ff', belly: '#f4faff', cheek: '#ffb3ec', iris: '#8f7aff', crystal: '#8fe8ff', aura: '#c8e8ff' }, 'divine', 'A mirror ball of a coat, rolling rainbows as it hops.', {
    price: 0,
    currency: 'coins',
    body: ['#c8e8ff', '#b8a8ff'],
    // The game's own Puffle mesh, so the coat colours and pattern show in play.
    puffleModel: '',
    accessory: 'halo',
    skill: 'Crystal Vision',
    glass: true,
    style: { id: 'chrome', name: 'Chrome Coat', pattern: 'prismswirl', scale: 1.3, strength: 0.95 },
    patternColors: ['#ffb3ec', '#b8a8ff', '#8fe8ff', '#b8ffd0', '#ffe8a8'],
    rainbowDetails: true,
    furSkin: true,
  }),
  special('candycane-classic', 'Classic Candy Cane Puffle', 'candy', { a: '#ffffff', b: '#ff2f4f', fluff: '#fff0f2', belly: '#ffffff', cheek: '#ff8fa0', iris: '#d02040', crystal: '#ffffff', aura: '#ff8fa0' }, 'mythic', 'Red and white stripes, spiralled from nose to tail.', {
    price: 0,
    currency: 'coins',
    body: ['#ffffff', '#ff2f4f'],
    puffleModel: '',
    accessory: 'crown',
    skill: 'Sweet Attraction',
    style: { id: 'candycane-classic', name: 'Classic Candy Cane Coat', pattern: 'sunsetfur', scale: 1.4, strength: 0.95 },
    patternColors: ['#ffffff', '#ff2f4f'],
    furSkin: true,
  }),
  special('starrynight', 'Starry Night Puffle', 'galaxy', { a: '#4a3ab8', b: '#1a1a5a', fluff: '#b8b0ff', belly: '#2a2a78', cheek: '#8fb8ff', iris: '#ffe8ff', crystal: '#ffffff', aura: '#6a5ae0' }, 'celestial', 'Deep blue fur with a whole sky of stars in it.', {
    price: 0,
    currency: 'coins',
    body: ['#4a3ab8', '#1a1a5a'],
    puffleModel: '',
    accessory: 'crescent',
    skill: 'Star Storm',
    glass: true,
    style: { id: 'starrynight', name: 'Starry Night Coat', pattern: 'prismpelt', scale: 1.3, strength: 0.95 },
    patternColors: ['#1a1a5a', '#3a3aa8', '#6a5ae0', '#ffffff'],
    rainbowDetails: true,
    furSkin: true,
  }),
  special('goldcoins', 'Gold Coin Puffle', 'royal', { a: '#ffd45c', b: '#b07818', fluff: '#ffe8a8', belly: '#fff3c4', cheek: '#ffc0a0', iris: '#8a5a18', crystal: '#ffe08a', aura: '#ffd45c' }, 'divine', 'Every inch of its coat is a little gold coin.', {
    price: 0,
    currency: 'coins',
    body: ['#ffd45c', '#b07818'],
    puffleModel: '',
    accessory: 'crown',
    skill: 'Coin Burst',
    style: { id: 'goldcoins', name: 'Gold Coin Coat', pattern: 'bokeh', scale: 1.2, strength: 0.95 },
    patternColors: ['#ffe08a', '#ffc23c', '#c8922a', '#fff3b0'],
    furSkin: true,
  }),
  special('mossywood', 'Mossy Wood Puffle', 'nature', { a: '#7ab84a', b: '#6a4a2e', fluff: '#9fd86a', belly: '#c8e8a8', cheek: '#c8926a', iris: '#3f7a2a', crystal: '#c6ff8a', aura: '#9fd86a' }, 'ancient', 'Bark and moss and a cap of little mushrooms.', {
    price: 0,
    currency: 'coins',
    body: ['#6a4a2e', '#3f5a24'],
    puffleModel: '',
    accessory: 'leaf',
    skill: 'Coin Burst',
    style: { id: 'mossywood', name: 'Mossy Wood Coat', pattern: 'patches', scale: 1.3, strength: 0.9 },
    patternColors: ['#5a3a22', '#3f6b2a', '#7ab84a', '#82502e'],
    furSkin: true,
  }),
  special('biolume', 'Bioluminescent Puffle', 'neon', { a: '#2fe8ff', b: '#0a1418', fluff: '#8ff7ff', belly: '#0a2a3a', cheek: '#2fe8ff', iris: '#8ff7ff', crystal: '#2fe8ff', aura: '#2fe8ff' }, 'mythic', 'Dark water fur, lit by slow glowing veins.', {
    price: 0,
    currency: 'coins',
    body: ['#0a2a3a', '#0a1418'],
    puffleModel: '',
    accessory: 'halo',
    skill: 'Crystal Vision',
    glass: true,
    style: { id: 'biolume', name: 'Biolume Coat', pattern: 'embervein', scale: 1.3, strength: 0.95 },
    patternColors: ['#2fe8ff', '#8ff7ff', '#1f9fff'],
    rainbowDetails: true,
    furSkin: true,
  }),
  special('fluffycloud', 'Fluffy Cloud Puffle', 'sky', { a: '#ffffff', b: '#e8f4ff', fluff: '#ffffff', belly: '#ffffff', cheek: '#ffc6e0', iris: '#7aa8d8', crystal: '#ffffff', aura: '#f0f8ff' }, 'rare', 'A puff of cloud with a face in the middle.', {
    price: 0,
    currency: 'coins',
    body: ['#ffffff', '#e8f4ff'],
    puffleModel: '',
    accessory: 'halo',
    skill: 'Air Glide',
    style: { id: 'fluffycloud', name: 'Cloud Coat', pattern: 'plain', scale: 1.2, strength: 0.05 },
    furSkin: true,
  }),
  special('steampunk', 'Steampunk Puffle', 'royal', { a: '#a06a34', b: '#5a3a1a', fluff: '#c8924a', belly: '#8a5a2a', cheek: '#c8924a', iris: '#ffd88a', crystal: '#ffd88a', aura: '#c8924a' }, 'ancient', 'Brass plates, small gears and a glass eye.', {
    price: 0,
    currency: 'coins',
    body: ['#a06a34', '#5a3a1a'],
    puffleModel: '',
    accessory: 'ring',
    skill: 'Speed Dash',
    style: { id: 'steampunk', name: 'Brass Coat', pattern: 'rings', scale: 1.3, strength: 0.9 },
    patternColors: ['#8a5a2a', '#c8924a', '#ffd88a'],
    furSkin: true,
  }),
  special('bubblegumpink', 'Bubblegum Puffle', 'candy', { a: '#ffc0e0', b: '#ff8fc0', fluff: '#ffe0f0', belly: '#fff0f8', cheek: '#ff6fae', iris: '#c04a8a', crystal: '#ffd6ec', aura: '#ffb3d9' }, 'uncommon', 'Soft pink fluff, warm as a fresh bubble.', {
    price: 0,
    currency: 'coins',
    body: ['#ffc0e0', '#ff8fc0'],
    puffleModel: '',
    accessory: 'star',
    skill: 'Rainbow Bounce',
    style: { id: 'bubblegumpink', name: 'Bubblegum Coat', pattern: 'plain', scale: 1.2, strength: 0.05 },
    furSkin: true,
  }),
  special('seaglass', 'Sea Glass Puffle', 'crystal', { a: '#bfffe8', b: '#7ac8d8', fluff: '#d8fff4', belly: '#f0ffff', cheek: '#9fe0ff', iris: '#4a9aa8', crystal: '#bfffe8', aura: '#8fe8e0' }, 'divine', 'Frosted green glass, shaped by the tide.', {
    price: 0,
    currency: 'coins',
    body: ['#bfffe8', '#7ac8d8'],
    puffleModel: '',
    accessory: 'star',
    skill: 'Crystal Vision',
    glass: true,
    style: { id: 'seaglass', name: 'Sea Glass Coat', pattern: 'petalglow', scale: 1.2, strength: 0.9 },
    patternColors: ['#a8f0e8', '#7ad8e0', '#bfffe8', '#8fc8f0'],
    furSkin: true,
  }),
  special('obsidiancore', 'Obsidian Core Puffle', 'shadow', { a: '#2a1a20', b: '#0a0608', fluff: '#5a3a3a', belly: '#1a1014', cheek: '#ff5a1a', iris: '#ff9a3a', crystal: '#ffd24a', aura: '#ff5a1a' }, 'mythic', 'Black glass skin, cracked with warm orange light.', {
    price: 0,
    currency: 'coins',
    body: ['#1a1014', '#0a0608'],
    puffleModel: '',
    accessory: 'crescent',
    skill: 'Magma Dash',
    style: { id: 'obsidiancore', name: 'Obsidian Coat', pattern: 'embervein', scale: 1.3, strength: 0.95 },
    patternColors: ['#ff5a1a', '#ff9a3a', '#ffd24a'],
    rainbowDetails: true,
    furSkin: true,
  }),
  special('diamondfacet', 'Diamond Facet Puffle', 'crystal', { a: '#ffffff', b: '#e8f8ff', fluff: '#ffffff', belly: '#ffffff', cheek: '#d8f0ff', iris: '#8fb8ff', crystal: '#ffffff', aura: '#e8f8ff' }, 'celestial', 'Cut clear as ice, with a rainbow in every facet.', {
    price: 0,
    currency: 'coins',
    body: ['#ffffff', '#e8f8ff'],
    puffleModel: '',
    accessory: 'halo',
    skill: 'Crystal Vision',
    glass: true,
    style: { id: 'diamondfacet', name: 'Diamond Coat', pattern: 'sparkle', scale: 1.4, strength: 0.9 },
    patternColors: ['#ffffff', '#d8f0ff', '#bfffe8'],
    rainbowDetails: true,
    furSkin: true,
  }),
  // Eight plush coats from the second character sheet: violet, flame, ice,
  // lightning, blossom, midnight, pastel rainbow and blue crystal. All free.
  special('amethystcurl', 'Amethyst Curl Puffle', 'dream', { a: '#b98cff', b: '#7a3fe0', fluff: '#cfa8ff', belly: '#e8d6ff', cheek: '#ff9ee8', iris: '#3a1a6a', crystal: '#e0ccff', aura: '#b98cff' }, 'legendary', 'A soft violet curl sits on top like a crown.', {
    price: 0,
    currency: 'coins',
    body: ['#a86aff', '#7a3fe0'],
    puffleModel: '',
    accessory: 'star',
    skill: 'Star Storm',
    style: { id: 'amethystcurl', name: 'Amethyst Coat', pattern: 'rings', scale: 1.3, strength: 0.7 },
    patternColors: ['#b98cff', '#8f5aec', '#d8c0ff'],
    furSkin: true,
  }),
  special('blazemane', 'Blazemane Puffle', 'lava', { a: '#ff9a4a', b: '#b82a10', fluff: '#ff7a3a', belly: '#ffd6a8', cheek: '#ff5a3a', iris: '#ffd24a', crystal: '#ffb04a', aura: '#ff7a2a' }, 'mythic', 'Wears a small flame on its head and never feels cold.', {
    price: 0,
    currency: 'coins',
    body: ['#ff8a3a', '#b82a10'],
    puffleModel: '',
    accessory: 'crown',
    skill: 'Magma Dash',
    style: { id: 'blazemane', name: 'Blaze Coat', pattern: 'embervein', scale: 1.4, strength: 0.92 },
    patternColors: ['#ff3a1a', '#ff8f1a', '#ffd24a'],
    furSkin: true,
  }),
  special('icecrown', 'Icecrown Puffle', 'frost', { a: '#c6ecff', b: '#8fc8ee', fluff: '#dcf4ff', belly: '#f0fbff', cheek: '#b8dcff', iris: '#2f6aa8', crystal: '#bfeaff', aura: '#c6ecff' }, 'legendary', 'A crown of clear ice grows from its head.', {
    price: 0,
    currency: 'coins',
    body: ['#c6ecff', '#8fc8ee'],
    puffleModel: '',
    accessory: 'star',
    skill: 'Frost Shield',
    style: { id: 'icecrown', name: 'Ice Crown Coat', pattern: 'sparkle', scale: 1.3, strength: 0.85 },
    patternColors: ['#ffffff', '#c6f0ff', '#8fd8ff'],
    furSkin: true,
  }),
  special('voltmane', 'Voltmane Puffle', 'lightning', { a: '#ffe27a', b: '#f0b020', fluff: '#ffe89a', belly: '#fff8d8', cheek: '#ffc04a', iris: '#8a5a10', crystal: '#fff3a8', aura: '#ffe066' }, 'epic', 'A lightning bolt sits in its fur and hums.', {
    price: 0,
    currency: 'coins',
    body: ['#ffd84a', '#f0b020'],
    puffleModel: '',
    accessory: 'star',
    skill: 'Speed Dash',
    style: { id: 'voltmane', name: 'Volt Coat', pattern: 'sparkle', scale: 1.3, strength: 0.85 },
    patternColors: ['#fff6c0', '#ffe27a', '#ffb02a'],
    furSkin: true,
  }),
  special('bloomleaf', 'Bloomleaf Puffle', 'nature', { a: '#a8d86a', b: '#5f9a34', fluff: '#c0e888', belly: '#e8f8c0', cheek: '#ffa8c8', iris: '#2f6a2a', crystal: '#d6ff9a', aura: '#a8d86a' }, 'legendary', 'A green leaf and one pink flower grow on its head.', {
    price: 0,
    currency: 'coins',
    body: ['#9fd05a', '#5f9a34'],
    puffleModel: '',
    accessory: 'leaf',
    skill: 'Coin Burst',
    style: { id: 'bloomleaf', name: 'Bloom Coat', pattern: 'petalglow', scale: 1.2, strength: 0.8 },
    patternColors: ['#c6f08a', '#8fd86a', '#ffb3d9', '#e8f8c0'],
    furSkin: true,
  }),
  special('nightcurl', 'Night Curl Puffle', 'shadow', { a: '#4a3a52', b: '#1a121e', fluff: '#5f4a68', belly: '#2a1e30', cheek: '#b07aff', iris: '#c6a0ff', crystal: '#b07aff', aura: '#5a3a8a' }, 'mythic', 'Soft black fur, one dark curl, and bright violet eyes.', {
    price: 0,
    currency: 'coins',
    body: ['#332438', '#140c18'],
    puffleModel: '',
    accessory: 'crescent',
    skill: 'Star Storm',
    style: { id: 'nightcurl', name: 'Night Coat', pattern: 'plain', scale: 1.2, strength: 0.05 },
    furSkin: true,
  }),
  special('pastelprism', 'Pastel Prism Puffle', 'dream', { a: '#ffd0e8', b: '#a8e0ff', fluff: '#ffe6f4', belly: '#fff8fc', cheek: '#ffb3dc', iris: '#8a5ac0', crystal: '#d8f6ff', aura: '#ffd0e8' }, 'divine', 'Pastel rainbow fur with a soft curl on top.', {
    price: 0,
    currency: 'coins',
    body: ['#ffc0e0', '#a8e0ff'],
    puffleModel: '',
    accessory: 'halo',
    skill: 'Rainbow Bounce',
    style: { id: 'pastelprism', name: 'Pastel Prism Coat', pattern: 'prismswirl', scale: 1.3, strength: 0.9 },
    patternColors: ['#ffb3d9', '#ffe0a8', '#d6f2b8', '#a8e0ff', '#d0c0ff'],
    rainbowDetails: true,
    furSkin: true,
  }),
  special('gemcrown', 'Gemcrown Puffle', 'crystal', { a: '#9fe8ff', b: '#4aa8e8', fluff: '#c6f4ff', belly: '#eafcff', cheek: '#bff0ff', iris: '#1f6aa8', crystal: '#bff4ff', aura: '#8fe0ff' }, 'celestial', 'A clear blue gem, cut into hundreds of flat faces.', {
    price: 0,
    currency: 'coins',
    body: ['#9fe8ff', '#4aa8e8'],
    puffleModel: '',
    accessory: 'star',
    skill: 'Crystal Vision',
    glass: true,
    style: { id: 'gemcrown', name: 'Gem Coat', pattern: 'sparkle', scale: 1.5, strength: 0.95 },
    patternColors: ['#ffffff', '#bff4ff', '#5fc0ff'],
    rainbowDetails: true,
    furSkin: true,
  }),
  special('flutteroftime', 'Flutter of Time Puffle', 'fairy', { a: '#ffe6d0', b: '#ffa8d4', fluff: '#fff0e0', belly: '#fffaf6', cheek: '#ffb3c8', iris: '#c47a12', crystal: '#bff0ff', aura: '#bff0e8' }, 'mythic', 'Its wings still beat, one second after the moment ends.', {
    outOfTime: true,
    price: 25,
    currency: 'crystals',
    body: ['#ffd6c0', '#ffa8d4'],
    accessory: 'mothwings',
    skill: 'Air Glide',
    style: { id: 'wingswisp', name: 'Wing Wisp', pattern: 'pastelwisp', scale: 1.3, strength: 0.75 },
    patternColors: ['#ffc6e0', '#c6f0ff', '#fff0c6', '#e0c6ff'],
  }),
];

/* ── procedural puffle generation ─────────────────────────────── */

const hashString = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const RARITY_PREFIX = {
  common: '', uncommon: '', rare: '', epic: '', legendary: 'Grand',
  mythic: 'Mythic', ancient: 'Ancient', divine: 'Divine', cosmic: 'Cosmic',
  celestial: 'Celestial', transcendent: 'Transcendent', hollowborn: 'Hollowborn',
  eternal: 'Eternal', creator: 'Prime',
};

/** Every type × rarity × shiny is a distinct puffle. */
export function puffleId(typeId, rarity, shiny = '') {
  return shiny ? `${typeId}.${rarity}.${shiny}` : `${typeId}.${rarity}`;
}

// The four sheet skins. Only these are sold with a 3D model in the shop.
import { isSheetSkin, registerUserSkin } from './model-skins.js';

const cache = new Map();
const customPuffles = new Map();

/** Register a player-made Puffle restored from the local save. */
export function registerCustomPuffle(data) {
  if (!data || typeof data.id !== 'string' || !data.id.startsWith('custom.') || typeof data.image !== 'string') return null;
  const base = getPuffle('nature.common');
  const puffle = {
    ...base,
    id: data.id,
    name: String(data.name || 'My Puffle').slice(0, 24),
    blurb: 'A Puffle made from your picture.',
    body: ['#ffffff', '#ffffff'],
    coatPicture: data.image,
    modelSkin: data.id,
    model3d: true,
    puffleModel: '',
    furImage: '',
    price: 0,
    currency: 'coins',
    custom: true,
  };
  registerUserSkin(data.id, data.image);
  customPuffles.set(puffle.id, puffle);
  cache.set(puffle.id, puffle);
  return puffle;
}

export function getPuffle(id) {
  if (cache.has(id)) return cache.get(id);
  if (customPuffles.has(id)) return customPuffles.get(id);
  const special = SPECIALS.find((s) => s.id === id);
  if (special) {
    const built = finish(special.pal, {
      id: special.id,
      name: special.name,
      rarity: special.rarity,
      special: true,
      type: special.type,
      shiny: '',
      skill: special.skill,
      ability: special.ability || abilityNamed(special.type),
      accessory: special.accessory,
      blurb: special.blurb,
      price: special.price,
      currency: special.currency,
      rainbow: !!special.rainbow,
      rainbowDetails: !!special.rainbowDetails,
      furSkin: !!special.furSkin,
      furImage: special.furImage || '',
      // A special gets the Confetti file unless it names its own model. An
      // empty name means the game's own 3D Puffle, so its coat shows.
      // Every Puffle wears the game's own furry model in the picture style.
      puffleModel: special.puffleModel !== undefined ? special.puffleModel : '',
      modelSkin: special.modelSkin || '',
      // The character's own GLB file in public/assets/characters.
      model: special.model || '',
      // Draw the game's own eyes over a textured model that has no painted face.
      gameEyes: !!special.gameEyes,
      // The eye colour the skin wears on the 3D model. Empty keeps the model's own eyes.
      eyeColor: special.eyeColor || '',
      // True only for the four sheet skins: the ones the shop sells in 3D.
      model3d: !!special.model3d || !!(special.modelSkin && isSheetSkin(special.modelSkin)),
      magnetised: !!special.magnetised,
      crystalToon: special.crystalToon || '',
      personality: special.personality || '',
      glass: !!special.glass,
      starter: !!special.starter,
      outOfTime: !!special.outOfTime,
      design: special.design || '',
      element: elementOfType(special.type),
      // A skinned Puffle brings its own coat; everything else wears a fur style.
      body: special.body,
      patternColors: special.patternColors,
      eyeColor: special.eyeColor || '',
      style: special.pattern
        ? { id: `model-${special.id}`, name: `${special.name} Coat`, pattern: special.pattern, scale: special.patternScale || 1, strength: special.patternStrength || 0.3 }
        : special.style || STYLES[Math.max(0, SPECIALS.indexOf(special)) % STYLES.length],
    });
    cache.set(id, built);
    return built;
  }

  const [typeId, rarityKeyRaw, shinyRaw] = id.split('.');
  const type = TYPE_BY_ID[typeId] || TYPES[0];
  const rarityKey = RARITIES[rarityKeyRaw] ? rarityKeyRaw : 'common';
  const rarity = RARITIES[rarityKey];
  const shiny = shinyRaw ? SHINY_BY_ID[shinyRaw] : null;
  const seed = hashString(id);

  const pal = { ...type.pal };
  // each rarity nudges the palette so the tiers read at a glance
  const tierShift = rarity.tier * 0.006;
  pal.a = hslHex(pal.a, 0, Math.min(0.2, tierShift * 3), Math.min(0.12, 0));
  pal.b = hslHex(pal.b, 0, Math.min(0.3, tierShift * 5), -Math.min(0.1, tierShift * 2));
  if (shiny?.tint) {
    const t = shiny.tint;
    pal.a = hslHex(pal.a, t.h || 0, t.s * 0.6, t.l * 0.5);
    pal.b = hslHex(pal.b, t.h || 0, t.s, t.l);
    pal.fluff = hslHex(pal.fluff, t.h || 0, t.s, t.l * 0.7);
  }

  const prefix = RARITY_PREFIX[rarityKey];
  const name = `${shiny ? shiny.name.replace(' Shiny', '') + ' ' : ''}${prefix ? prefix + ' ' : ''}${type.name}`;

  const built = finish(pal, {
    id,
    name,
    rarity: rarityKey,
    type: type.id,
    element: elementOfType(type.id),
    shiny: shiny?.id || '',
    skill: type.skill,
    ability: type.ability || abilityNamed(type.id),
    accessory: type.accessory,
    // Pet fields ride along so buildPuffle can pick the 3D pet model
    // and the collection can show personality/unlock for pets.
    pet: !!type.pet,
    pet3d: type.pet3d || '',
    personality: type.personality || '',
    holiday: type.holiday || '',
    unlock: type.unlock || null,
    design: type.design || '',
    bookPuffle: !!type.bookPuffle,
    bookName: type.bookName || '',
    bookFamily: type.bookFamily || '',
    bookFamilyName: type.bookFamilyName || '',
    bookTier: type.bookTier || '',
    bookStars: type.bookStars || 0,
    wildPuffle: !!type.wildPuffle,
    wildSet: type.wildSet || '',
    wildTier: type.wildTier || '',
    companion: !!type.companion,
    companionKey: type.companionKey || '',
    finish: type.finish || '',
    blurb: shiny ? shiny.blurb : type.blurb,
    price: shiny?.price ?? Math.round((30 + rarity.tier * 45) * rarity.mul * (shiny ? shiny.mul : 1)),
    currency: shiny?.currency || (rarity.tier >= 4 ? 'blossoms' : 'coins'),
    rainbow: !!shiny?.rainbow || (seed % 977 === 0 && rarity.tier > 9),
    // A type can bring its own coat, so its material shows on the 3D body.
    style: type.style || STYLES[Math.max(0, TYPES.indexOf(type)) % STYLES.length],
    patternColors: type.patternColors,
    glass: !!type.glass,
    // Every type wears the game's own furry Puffle, so its coat, its curl and
    // its crown mark show.
    puffleModel: type.puffleModel ?? '',
  });
  cache.set(id, built);
  return built;
}

/* Six coats made from the pictures the player sent: mossy bark, a violet
   galaxy, candy cane, iridescent chrome, steampunk brass and gold coins. */
const COAT_BY_ID = {
  mosscoatur: 'moss',
  galaxyfur: 'galaxy',
  candycane: 'candycane',
  chromefur: 'chrome',
  steamgear: 'steam',
  coinpelt: 'coins',
  cloudfur: 'cloud',
  glowvein: 'biolum',
};

function finish(pal, meta) {
  const style = meta.style || STYLES[0];
  // The coat pictures the player sent. These Puffles wear one of them right
  // round the 3D model, and on the round Puffle too.
  const coatPicture = COAT_BY_ID[meta.id] || '';
  return {
    ...meta,
    coatPicture,
    // Every Puffle is drawn with one of the 100 fur styles: a pattern, its
    // scale and how strongly it pushes the body colour.
    style: style.id,
    styleName: style.name,
    pattern: style.pattern,
    patternScale: style.scale,
    patternStrength: style.strength,
    // Skinned Puffles can pin exact body colours instead of the tuned palette.
    body: meta.body || [vivid(pal.a), vivid(pal.b)],
    fluff: vivid(pal.fluff, { sat: 0.22, dark: 0.015 }),
    belly: pal.belly,
    cheek: pal.cheek,
    iris: pal.iris,
    crystal: pal.crystal,
    aura: pal.aura,
    stats: {
      speed: 1 + RARITIES[meta.rarity].mul * 0.02,
      luck: 1 + RARITIES[meta.rarity].tier * 0.03,
      charm: 1 + RARITIES[meta.rarity].tier * 0.05,
    },
  };
}

/* ── the hundred sets: 100 puffles, 100 specials, 100 colourways,
   100 styles and 100 eggs ───────────────────────────────────────────────
   The extras are keyed to the 100 realms and take their colours straight from
   the realm palette, so every one of them belongs to a place you can run. */

const realmPal = (b) => ({
  a: b.blossom, b: b.leafDark, fluff: b.leaf, belly: b.grass,
  cheek: b.crystal, iris: b.rockDark, crystal: b.crystal, aura: b.fog,
});

const firstWord = (text, fallback = 'Hollow') => {
  const word = String(text || '').split(/[\s·—\-]+/).filter(Boolean)[0] || '';
  const clean = word.replace(/[^A-Za-z]/g, '');
  return clean || fallback;
};

const usedNames = new Set([...TYPES.map((t) => t.name), ...SPECIALS.map((s) => s.name)]);
const nameOnce = (base) => {
  let name = base;
  let n = 2;
  while (usedNames.has(name)) {
    name = `${base} ${n}`;
    n += 1;
  }
  usedNames.add(name);
  return name;
};

/* 35 more base Puffles, one for each food realm that had no native Puffle.
   Named by hand like the rest of the roster: a species name first and
   "Puffle" second, never the realm name with the word stuck on the end. */
const PUFFLE_ACCENTS = [
  'petal', 'leaf', 'crown', 'crescent', 'halo', 'star', 'ice', 'prime', 'antler',
  'fin', 'wing', 'collar', 'horn', 'bee', 'gills', 'owl', 'raccoon', 'shell', 'fox', 'bunny',
];
const PUFFLE_SKILLS = [
  'Coin Burst', 'Sweet Attraction', 'Magnet Aura', 'Air Glide', 'Speed Dash',
  'Crystal Vision', 'Star Storm', 'Rainbow Bounce', 'Double Jump', 'Frost Shield',
];

/* name, element, one-line character note, keyed by the realm each lives in. */
const NEW_PUFFLES = {
  marshmallow: ['Mallowfluff Puffle', 'Marsh', 'Sleeps in a hammock of its own fluff and wakes up fluffier.'],
  smore: ["S'moreling Puffle", 'Graham', 'Warm, sticky, and always toasted on one side.'],
  icecream: ['Scoopling Puffle', 'Cream', 'Rolls downhill in perfect, cold little balls.'],
  gelato: ['Gelatino Puffle', 'Frozen', 'Silky, and very serious about staying cold.'],
  sorbet: ['Sorbetto Puffle', 'Ice', 'Bright, sharp, and melts into a puddle of fruit.'],
  milkshake: ['Creamwhirl Puffle', 'Churn', 'Everything it says sounds like a straw in a tall glass.'],
  soda: ['Fizzling Puffle', 'Carbonation', 'Bubbles in three flavours and giggles at all of them.'],
  bubblegum: ['Bubbletuff Puffle', 'Chew', 'Blows a bubble its own size, then hides inside it.'],
  cottoncandy: ['Spunsugar Puffle', 'Spun Sugar', 'Light enough to drift, sweet enough to leave a mark.'],
  popcorn: ['Kernelpop Puffle', 'Kernel', 'Sits perfectly still until something exciting happens.'],
  cereal: ['Spoonling Puffle', 'Milk', 'Never swims alone; brings a small hard friend everywhere.'],
  toast: ['Butterslice Puffle', 'Butter', 'Warm, square, and faintly crisp around the edges.'],
  jam: ['Jamberry Puffle', 'Preserve', 'Keeps a whole summer in one cheek pouch.'],
  peanutbutter: ['Nutbutter Puffle', 'Nutty', 'Sticks to anyone it likes and refuses to let go.'],
  jelly: ['Jigglepop Puffle', 'Wobble', 'Wobbles a full step behind every hop, and loves it.'],
  pudding: ['Custardpuff Puffle', 'Custard', 'Sets slowly and forgives easily.'],
  cheesecake: ['Crumbcake Puffle', 'Crumb', 'A tiny crumb trail marks where it has been.'],
  tiramisu: ['Mascarpone Puffle', 'Coffee', 'Wide awake, and faintly dusted with cocoa.'],
  cannoli: ['Cannolino Puffle', 'Shell', 'Crisp outside, absurdly soft in the middle.'],
  churro: ['Cinnatwist Puffle', 'Cinnamon', 'Turns up warm and already friends with cocoa.'],
  baklava: ['Phyllo Puffle', 'Honey', 'Paper-thin layers, dripping gold at the seams.'],
  gingerbread: ['Gingersnap Puffle', 'Spice', 'Snaps cleanly in half when startled.'],
  marzipan: ['Almondine Puffle', 'Almond', 'Sculpted first, then politely brought to life.'],
  licorice: ['Blacktwist Puffle', 'Liquorice', 'A tight dark spiral with strong opinions.'],
  jawbreaker: ['Sugarstone Puffle', 'Rock Candy', 'Layers of colour all the way down to the middle.'],
  banana: ['Bananascoop Puffle', 'Sundae', 'Slips on nothing, and apologises anyway.'],
  cherry: ['Cherrystone Puffle', 'Stone Fruit', 'Always keeps a hard little secret at its centre.'],
  grape: ['Muscat Puffle', 'Vineyard', 'Smells of sun on the vine.'],
  watermelon: ['Melonpuff Puffle', 'Rind', 'Green all over, pink all the way through.'],
  pineapple: ['Spikefruit Puffle', 'Spike', 'Wears its own crown and is not sorry.'],
  coconut: ['Cocomilk Puffle', 'Milk', 'Hollow, sweet, and rattles when it runs.'],
  kiwi: ['Fuzzkiwi Puffle', 'Fuzz', 'Rough little coat, bright green heart.'],
  peach: ['Peachfuzz Puffle', 'Fuzz', 'Warm to the touch and softer than it looks.'],
  ramen: ['Noodlefluff Puffle', 'Broth', 'Coils up in a warm bowl and steams contentedly.'],
  sushi: ['Onigiri Puffle', 'Rice', 'A neat little rice ball wrapped in seaweed.'],
};

const nativePuffle = new Set(TYPES.map((t) => t.id));
for (const [i, b] of BIOMES.filter((r) => !nativePuffle.has(r.id)).slice(-35).entries()) {
  const [name, element, blurb] = NEW_PUFFLES[b.id]
    || [`${firstWord(b.name)} Puffle`, firstWord(b.biome, 'Sugar'), 'A quiet spirit of the hollow.'];
  const type = {
    id: b.id,
    name: nameOnce(name),
    element,
    accessory: PUFFLE_ACCENTS[i % PUFFLE_ACCENTS.length],
    skill: PUFFLE_SKILLS[i % PUFFLE_SKILLS.length],
    blurb,
    ability: abilityNamed(b.id),
    pal: realmPal(b),
  };
  TYPES.push(type);
  TYPE_BY_ID[type.id] = type;
}

/* 44 more special Puffles, spread across the realms and rarities. Each has its
   own species name, so no two read like the same creature in a new colour. */
const SPECIAL_RARITY = ['rare', 'epic', 'legendary', 'mythic', 'ancient', 'divine', 'cosmic', 'celestial'];
const REALM_SPECIALS = {
  frost: ['Rimefrost Puffle', 'Breathes a little cloud of cold.'],
  desert: ['Mirage Puffle', 'Shimmers just out of reach.'],
  donut: ['Glazehoop Puffle', 'Iced all the way round and proud of the hole.'],
  luckygalaxy: ['Cloverstar Puffle', 'Keeps four-leaf constellations in its pocket.'],
  sakura: ['Petalbloom Puffle', 'Loses a petal every time it sneezes.'],
  biolum: ['Glowtide Puffle', 'Lights the shallows with a slow blue pulse.'],
  mesa: ['Clayband Puffle', 'Wears a hundred years of sunset in stripes.'],
  cupcake: ['Buttercream Puffle', 'A neat swirl of frosting and opinion.'],
  brownie: ['Fudgyedge Puffle', 'The best bit of the tray, and it knows it.'],
  gelato: ['Stracciatella Puffle', 'Speckled with exactly enough chocolate.'],
  cereal: ['Crunchmilk Puffle', 'Soggy at the edges, cheerful to the end.'],
  tiramisu: ['Cocoadust Puffle', 'Dusted with cocoa and very wide awake.'],
  jawbreaker: ['Gobstopper Puffle', 'Each layer a different flavour and mood.'],
  kiwi: ['Cliffvine Puffle', 'Grows where the rock splits and the sun gets in.'],
  radioactive: ['Isotope Puffle', 'Wears a gentle, humming green halo.'],
  sky: ['Skydrift Puffle', 'Falls upwards when nobody is looking.'],
  creator: ['Starweaver Puffle', 'Braids new constellations when the hollow sleeps.'],
  caneforest: ['Peppermint Puffle', 'Stripes that smell of the first frost.'],
  bamboo: ['Whisperleaf Puffle', 'Speaks in rustles only the bamboo understands.'],
  cloudforest: ['Mistveil Puffle', 'Drags a soft grey veil wherever it wanders.'],
  stormpeak: ['Galecrest Puffle', 'Rides the ridge wind between lightning strikes.'],
  waffle: ['Buttergrid Puffle', 'Every square holds a little maple.'],
  pie: ['Latticecrust Puffle', 'Folded from warm pastry and patience.'],
  smore: ['Toastmallow Puffle', 'Sticky, warm, and always a little burnt.'],
  cottoncandy: ['Spunfloss Puffle', 'Dissolves into pink mist at the first rain.'],
  pudding: ['Custardskip Puffle', 'Wobbles a full step behind its own hop.'],
  marzipan: ['Sugarpaste Puffle', 'Sculpted, then brought politely to life.'],
  pineapple: ['Crownfruit Puffle', 'Wears its own crown of green spikes.'],
  cake: ['Layerling Puffle', 'Seven soft layers and one very proud face.'],
  dream: ['Nightcap Puffle', 'Naps in the space between two blinks.'],
  galaxy: ['Cometswirl Puffle', 'Trails a slow handful of stars.'],
  gummy: ['Jellybean Puffle', 'Bounces higher than it should, joyfully.'],
  tropical: ['Mangobloom Puffle', 'Smells of ripe fruit and warm rain.'],
  coral: ['Reefbell Puffle', 'Rings softly when the tide turns.'],
  lavender: ['Hushbloom Puffle', 'Bees follow it home every evening.'],
  geode: ['Geodeheart Puffle', 'Plain outside, a cave of light inside.'],
  macaron: ['Pastelshell Puffle', 'Cracks neatly in half when startled.'],
  taffy: ['Taffystretch Puffle', 'Gets longer whenever it is happy.'],
  soda: ['Sodabubble Puffle', 'Bubbles in three flavours at once.'],
  peanutbutter: ['Nutcrunch Puffle', 'Sticks to everything it likes.'],
  baklava: ['Honeyflake Puffle', 'Paper-thin layers, dripping gold.'],
  grape: ['Grapevine Puffle', 'Follows trellises to the end of the world.'],
  sushi: ['Wasabi Puffle', 'A tiny green warning.'],
  shadow: ['Umbratail Puffle', 'Only ever its tail in the light.'],
  volcano: ['Ashplume Puffle', 'Sneezes steam, then apologises.'],
  chocolate: ['Moltenbar Puffle', 'Never quite sets.'],
  berry: ['Bramblethorn Puffle', 'Sweet, but keeps a few thorns.'],
  tundra: ['Permafrost Puffle', 'Sleeps under the snow and wakes in spring.'],
  obsidian: ['Glasscrag Puffle', 'Smooth as a black mirror.'],
  starlit: ['Stardust Puffle', 'Shakes glitter when it giggles.'],
  cookie: ['Chocochip Puffle', 'Always has one more chip hidden.'],
  fudge: ['Toffeebean Puffle', 'Sticky, slow, and extremely content.'],
  sorbet: ['Snowcone Puffle', 'Melts only when no one is looking.'],
  toast: ['Crispcrust Puffle', 'Leaves crumbs of warm light.'],
  cannoli: ['Ricotta Puffle', 'Crunchy, creamy, faintly smug.'],
  banana: ['Peelaway Puffle', 'A bright, slippery optimist.'],
  peach: ['Blushstone Puffle', 'Warm to the touch, softer than it looks.'],
  crystal: ['Prismshard Puffle', 'Throws little rainbows on the snow.'],
  ocean: ['Tidecall Puffle', 'Sings the tide in and back out.'],
};
// The Candy Rush characters from the GitHub repo, playable as Puffle species.
const CANDY_CREW_PRICES = { common: 20, uncommon: 32, rare: 48, epic: 65, legendary: 90 };
for (const c of CANDY_CHARACTERS) {
  SPECIALS.push(special(c.id.replace('candychar.', ''), c.name, c.type, { ...c.pal, iris: CANDY_MODEL_COATS[c.model]?.iris || c.pal.iris }, c.rarity, c.blurb, {
    model: c.model,
    ...(CANDY_MODEL_COATS[c.model] || {}),
    eyeColor: CANDY_MODEL_COATS[c.model]?.iris || c.pal.iris,
    gameEyes: !!c.gameEyes,
    price: c.price ?? CANDY_CREW_PRICES[c.rarity] ?? 45,
    currency: 'blossoms',
  }));
}
// Crystal toon characters: original 1930s rubber-hose-inspired crystal
// puffles (src/crystal-character.js). Shop specials like the Candy crew:
// priced in gems, bought once (save.buy refuses a second charge), and
// their sparkle magnet draws pickups in while they run.
SPECIALS.push(
  special('prismpip', 'Prism Pip', 'crystal',
    { a: '#eaf6ff', b: '#7a5ae8', fluff: '#b8a8ff', belly: '#fff6e3', cheek: '#ff9fb8', iris: '#4a2a8a', crystal: '#c6a8ff', aura: '#a8dcff' },
    'epic', 'A cheerful crystal puffle in white gloves and oversized shoes, tap-dancing through every gate.',
    { crystalToon: 'pip', personality: 'cheerful show-off', price: 90, currency: 'blossoms', magnetised: true, skill: 'Crystal Vision', ability: 'rainbow', accessory: 'glasscrown' }),
  special('luluquartz', 'Lulu Quartz', 'crystal',
    { a: '#fff0f6', b: '#d95a9a', fluff: '#ffb3d9', belly: '#fff6e3', cheek: '#ff7ab8', iris: '#8a2a5f', crystal: '#ff9fd4', aura: '#ffd6ec' },
    'epic', 'A rose-quartz puffle with petal-gem crest and a curtsy for every finish line.',
    { crystalToon: 'lulu', personality: 'graceful daydreamer', price: 110, currency: 'blossoms', magnetised: true, skill: 'Sweet Attraction', ability: 'rainbow', accessory: 'glasscrown' }),
  special('bixbyberyl', 'Bixby Beryl', 'crystal',
    { a: '#e0fbff', b: '#2a8ab8', fluff: '#8fe8f4', belly: '#fff6e3', cheek: '#ffb37a', iris: '#1a5a7a', crystal: '#6ee7ff', aura: '#a8f0ff' },
    'legendary', 'An aqua beryl puffle with a droplet-fin crest, forever sliding in sideways with a grin.',
    { crystalToon: 'bixby', personality: 'mischievous slider', price: 130, currency: 'blossoms', magnetised: true, skill: 'Tidal Float', ability: 'ice', accessory: 'glasscrown' }),
);
// One realm special for every realm in the table above; the hand-placed
// specials in SPECIALS sit alongside them.
const specialsNeeded = Object.keys(REALM_SPECIALS).length;
for (let i = 0; i < specialsNeeded; i += 1) {
  const b = BIOMES[(i * 7 + 5) % BIOMES.length];
  const typeId = TYPE_BY_ID[b.id] ? b.id : TYPES[i % TYPES.length].id;
  const [name, blurb] = REALM_SPECIALS[b.id] || ['Hollow Wanderer Puffle', 'Turns up wherever the realm needs one.'];
  SPECIALS.push(special(
    `realm-${b.id}-${i}`,
    nameOnce(name),
    typeId,
    realmPal(b),
    SPECIAL_RARITY[i % SPECIAL_RARITY.length],
    blurb,
  ));
}

// The 26 Candy Rush worlds, added as realms after the existing ones so every
// saved realm index stays the same. Each world keeps its own colours.
/** One Candy Rush level as a realm, painted in its theme's world colours. */
const candyRealm = (w, { id, name, blurb }) => {
  const sprinkles = w.sprinkles.length ? w.sprinkles : [w.rail];
  const pick = (i) => sprinkles[i % sprinkles.length];
  return realm(
    id,
    name,
    'Candy Rush Level',
    {
      grass: w.grass, grassAlt: pick(1), dirt: w.sponge, rock: w.rail, rockDark: w.hurdle,
      leaf: pick(2), leafDark: w.hurdle, blossom: pick(0), crystal: pick(3), sky: w.sky, fog: w.fog,
    },
    ['Candy Rain', 'Sprinkle Squall'],
    blurb,
  );
};
for (const level of CANDY_LEVELS) {
  const world = CANDY_WORLDS[level.theme] || CANDY_WORLDS[0];
  BIOMES.push(candyRealm(world, {
    id: `cl-${level.index}`,
    name: level.name,
    blurb: `Candy Rush level ${level.index + 1}, painted in the ${world.name} world.`,
  }));
}

// The Finishing Touches: the last six stages of the plan. They go after every
// other realm, so saved realm numbers never move.
BIOMES.push(
  realm('crystalcavernglaze', 'Crystal Cavern Glaze', 'Crystal Cavern',
    { grass: '#8f6bff', grassAlt: '#5ad8ff', dirt: '#3a2470', rock: '#4a2f9e', rockDark: '#241448', leaf: '#6fe8ff', leafDark: '#a678ff', blossom: '#ff9ee8', crystal: '#c8b4ff', sky: '#4a2a9a', fog: '#b59cff' },
    ['Crystal Glitter', 'Cave Sparkle'],
    'A glowing cavern of sugar crystals, glass tiles and twinkling lights.'),
  realm('bubblegumsodavolcano', 'Bubblegum Soda Volcano', 'Soda Volcano',
    { grass: '#ff9ecb', grassAlt: '#e6c38b', dirt: '#7a4527', rock: '#6b3b24', rockDark: '#3d2114', leaf: '#ffb4d8', leafDark: '#ff6fa8', blossom: '#fff0d8', crystal: '#ffd84a', sky: '#ff8f9f', fog: '#ffc8d8' },
    ['Soda Bubble', 'Fizzy Mist'],
    'A brown-cookie volcano with pink soda falls, gumdrop rocks and marshmallow clouds.'),
  realm('midnightbobabazaar', 'Midnight Boba Bazaar', 'Boba Bazaar',
    { grass: '#5a3a7a', grassAlt: '#2c2166', dirt: '#3a2014', rock: '#2a1710', rockDark: '#140b08', leaf: '#ffb85c', leafDark: '#e86a3c', blossom: '#ff7f9a', crystal: '#ffd9a0', sky: '#241a5a', fog: '#3a2a5e' },
    ['Lantern Glow', 'Pearl Shower'],
    'A night market of glowing lanterns, giant boba cups and caramel-swirl tiles.'),
  realm('waffleconeskyway', 'Waffle Cone Skyway', 'Waffle Skyway',
    { grass: '#ffd0e0', grassAlt: '#e7b26f', dirt: '#c98a50', rock: '#d99a5e', rockDark: '#9c6435', leaf: '#ff9ecb', leafDark: '#f0789e', blossom: '#fff2dc', crystal: '#8fe6ff', sky: '#8fc8ff', fog: '#ffe4ec' },
    ['Sprinkle Breeze', 'Balloon Drift'],
    'A pastel skyway of waffle tiles, ice-cream cone towers, cherries and balloons.'),
  realm('neonarcadetaffy', 'Neon Arcade Taffy', 'Neon Arcade',
    { grass: '#3a1a6e', grassAlt: '#1a4a7a', dirt: '#23144e', rock: '#1a1048', rockDark: '#0d0828', leaf: '#45f4ff', leafDark: '#ff5fd8', blossom: '#ffe066', crystal: '#9b6bff', sky: '#2a1460', fog: '#23144e' },
    ['Neon Spark', 'Synthwave Glow'],
    'A neon arcade lane of taffy tiles, glowing arches, cabinets and laser stars.'),
  realm('winterfestivalfrosting', 'Winter Festival Frosting', 'Winter Festival',
    { grass: '#dff4ff', grassAlt: '#aee8ff', dirt: '#8fa8d8', rock: '#6a7ac8', rockDark: '#3a4680', leaf: '#3dae6a', leafDark: '#257a48', blossom: '#ff9cc0', crystal: '#ffffff', sky: '#3a4a9a', fog: '#e4e8ff' },
    ['Snow Flurry', 'Frost Lights'],
    'A holiday village of frosted gingerbread castles, candy canes, string lights and snow.'),
);
// Painted levels added after the existing list, so every earlier realm index is unchanged.
BIOMES.push(
  realm('chocolatefactory', 'Chocolate Factory', 'Copper Cocoa Works',
    { grass: '#8a4b2a', grassAlt: '#6b3a20', dirt: '#b5652e', rock: '#4a2412', rockDark: '#5a3018', leaf: '#ffd6a0', leafDark: '#ffb347', blossom: '#fff5fb', crystal: '#ffd6a0', sky: '#ffb347', fog: '#ffb347' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A copper cocoa factory with bubbling chocolate pots, steam pipes and conveyor belts.'),
  realm('lavavolcano', 'Lava Crystal Caverns', 'Molten Ember Depths',
    { grass: '#3a1a14', grassAlt: '#5c2412', dirt: '#ff5a1f', rock: '#2a0e08', rockDark: '#8a2a10', leaf: '#ffb703', leafDark: '#ff7b00', blossom: '#fff5fb', crystal: '#ffb703', sky: '#ff7b00', fog: '#ff7b00' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A volcano cave of lava waterfalls and glowing crystal ruins over a molten bridge.'),
  realm('underwateratlantis', 'Underwater Atlantis', 'Coral Pearl Reef',
    { grass: '#4fd8f0', grassAlt: '#2fb6d8', dirt: '#f2c6e8', rock: '#1a6f9c', rockDark: '#48b6e0', leaf: '#ffd6f5', leafDark: '#f7e8ff', blossom: '#fff5fb', crystal: '#ffd6f5', sky: '#f7e8ff', fog: '#f7e8ff' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'An underwater Atlantis of coral, clam shells, glowing pearls and jellyfish.'),
  realm('gingerbreadcosmos', 'Gingerbread Cosmos', 'Starlight Crochet Sky',
    { grass: '#c98a4b', grassAlt: '#a86a34', dirt: '#e7b77a', rock: '#7a4a22', rockDark: '#6b3e1c', leaf: '#8fe9ff', leafDark: '#2a1b4a', blossom: '#fff5fb', crystal: '#8fe9ff', sky: '#2a1b4a', fog: '#2a1b4a' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A gingerbread road through a starry cosmos, with constellation tiles and candy planets.'),
  realm('goldendragonpalace', 'Golden Dragon Palace', 'Dragon Treasure Peaks',
    { grass: '#ffd23f', grassAlt: '#f4b400', dirt: '#d6302b', rock: '#9b6b10', rockDark: '#c48a10', leaf: '#ffe27a', leafDark: '#ffb3c1', blossom: '#fff5fb', crystal: '#ffe27a', sky: '#ffb3c1', fog: '#ffb3c1' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A golden palace with dragon guardians, treasure chests and waterfalls.'),
  realm('candyrainbowroad', 'Candy Rainbow Road', 'Rainbow Gummy Lanes',
    { grass: '#ffb3e0', grassAlt: '#ffd1f0', dirt: '#ff7ac0', rock: '#ff5fa8', rockDark: '#ffe066', leaf: '#7fe8ff', leafDark: '#fff0fb', blossom: '#fff5fb', crystal: '#7fe8ff', sky: '#fff0fb', fog: '#fff0fb' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A rainbow road of gummy bears, lollipops and chocolate waterfalls.'),
  realm('crystalpalacecloud', 'Crystal Palace in the Clouds', 'Crystal Cloud Kingdom',
    { grass: '#bfe9ff', grassAlt: '#e6d6ff', dirt: '#ffb6e8', rock: '#9fd8ff', rockDark: '#c9b8ff', leaf: '#fff3ff', leafDark: '#ffe8fb', blossom: '#fff5fb', crystal: '#fff3ff', sky: '#ffe8fb', fog: '#ffe8fb' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A crystal palace on floating clouds, with gold railings and glowing gems.'),
  realm('neonstarlane', 'Neon Star Lane', 'Starry Arcade Lane',
    { grass: '#3b1d6b', grassAlt: '#5a2c9c', dirt: '#8af0ff', rock: '#2a1450', rockDark: '#ff77d0', leaf: '#c3f7ff', leafDark: '#ffffff', blossom: '#fff5fb', crystal: '#c3f7ff', sky: '#ffffff', fog: '#ffffff' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A neon arcade lane under a sky of glowing candy stars and planets.'),
  realm('icecreamcherrysky', 'Ice Cream Cherry Sky', 'Whipped Cream Sky',
    { grass: '#ffd0e6', grassAlt: '#ffe6f2', dirt: '#ffb8d9', rock: '#f7c6e8', rockDark: '#ffb3c6', leaf: '#ffffff', leafDark: '#ffe9f4', blossom: '#fff5fb', crystal: '#ffffff', sky: '#ffe9f4', fog: '#ffe9f4' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A sky road of ice cream towers, cherries and waffle cones over chocolate rivers.'),
  realm('boardwalkpopcorn', 'Boardwalk Popcorn Pier', 'Carnival Seaside Pier',
    { grass: '#c9824b', grassAlt: '#a86235', dirt: '#ffb347', rock: '#7a4a22', rockDark: '#e8a060', leaf: '#ffe3a6', leafDark: '#ffd0a0', blossom: '#fff5fb', crystal: '#ffe3a6', sky: '#ffd0a0', fog: '#ffd0a0' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A carnival boardwalk pier with popcorn stands, a ferris wheel and roller coasters.'),

);
// Six more painted levels, after the ten above.
BIOMES.push(
  realm('rainbowskycastle', 'Rainbow Sky Castle', 'Pastel Cloud Kingdom',
    { grass: '#ffd0ec', grassAlt: '#ffe6f5', dirt: '#ffb3d9', rock: '#c9a8f0', rockDark: '#9fd8ff', leaf: '#fff5fb', leafDark: '#ffe0f5', blossom: '#fff5fb', crystal: '#fff5fb', sky: '#e6d6ff', fog: '#ffe0f5' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A pastel sky road under a rainbow, with cloud castles, crescent moon and sun.'),
  realm('midnightcakeroad', 'Midnight Cake Road', 'Starry Cake Lanes',
    { grass: '#ff9ccf', grassAlt: '#ffb8dd', dirt: '#c98a4b', rock: '#7a4a22', rockDark: '#6b3e1c', leaf: '#8fe9ff', leafDark: '#ffb3e0', blossom: '#fff5fb', crystal: '#8fe9ff', sky: '#2a1b4a', fog: '#ffb3e0' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A night candy road past cake towers, candy canes and wafer lanes under the stars.'),
  realm('gummybearwaffleroad', 'Gummy Bear Waffle Road', 'Gummy Bear Plains',
    { grass: '#ffd6ea', grassAlt: '#ffc1e0', dirt: '#f7b79a', rock: '#ff9ecf', rockDark: '#d96eaa', leaf: '#8fd8ff', leafDark: '#ffe0f0', blossom: '#fff5fb', crystal: '#8fd8ff', sky: '#ffd6ea', fog: '#ffe0f0' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A waffle road with rainbow gummy bears, lollipops and a peppermint hoop by day.'),
  realm('starrygummynight', 'Starry Gummy Night', 'Midnight Gummy Lanes',
    { grass: '#ff9ccf', grassAlt: '#ffb8dd', dirt: '#c98a4b', rock: '#7a4a22', rockDark: '#6b3e1c', leaf: '#8fe9ff', leafDark: '#ffe0f0', blossom: '#fff5fb', crystal: '#8fe9ff', sky: '#2a1b4a', fog: '#ffe0f0' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'The gummy bear waffle road at night, with glowing gummies and a starry sky.'),
  realm('starrycloudcastle', 'Starry Cloud Castle', 'Moonlit Cloud Kingdom',
    { grass: '#c9b8ff', grassAlt: '#e6d6ff', dirt: '#ffb6e8', rock: '#9fd8ff', rockDark: '#c9b8ff', leaf: '#fff3ff', leafDark: '#ffe8fb', blossom: '#fff5fb', crystal: '#fff3ff', sky: '#2a1b4a', fog: '#ffe8fb' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'The rainbow cloud castle road at night, under a moon and starlit sky.'),
  realm('mushroomsodanight', 'Mushroom Soda Night', 'Gummy Mushroom Shore',
    { grass: '#ffb3e0', grassAlt: '#ffd1f0', dirt: '#5a2a1a', rock: '#7a4a22', rockDark: '#6b3e1c', leaf: '#ffb347', leafDark: '#ffe0f0', blossom: '#fff5fb', crystal: '#ffb347', sky: '#2a1b4a', fog: '#ffe0f0' },
    ['Gumball Rain', 'Sprinkle Squall', 'Candy Snow'], 'A night road of gummy mushrooms, ice cream floats and soda in a chocolate lake.'),
);

// Ten Volcano Worlds, appended after every existing realm so all 422 saved
// realm indices stay exactly where they were; these are realms 422-431.
BIOMES.push(
  realm('infernorush', 'Inferno Rush', 'Inferno Causeway', {grass:'#44343a',grassAlt:'#211b24',dirt:'#211b24',rock:'#44343a',rockDark:'#211b24',leaf:'#ff8a32',leafDark:'#211b24',blossom:'#ffb02e',crystal:'#ffb02e',sky:'#321c24',fog:'#6d3328'}, ["Ashfall","Ember Storms","Magma Eruptions"], 'Bright orange lava rivers, collapsing basalt bridges, fire geysers and blazing speed ramps.'),
  realm('crystalvolcano', 'Crystal Volcano', 'Amethyst Caldera', {grass:'#40304f',grassAlt:'#20172e',dirt:'#20172e',rock:'#40304f',rockDark:'#20172e',leaf:'#bd83ff',leafDark:'#20172e',blossom:'#e0a0ff',crystal:'#e0a0ff',sky:'#21133f',fog:'#4a2c78'}, ["Crystal Dust","Arcane Starfall","Violet Mist"], 'Purple lava, towering luminous crystals, floating stepping platforms and magical caves.'),
  realm('blueflamecavern', 'Blue Flame Cavern', 'Obsidian Flame Tunnels', {grass:'#26394c',grassAlt:'#101c2c',dirt:'#101c2c',rock:'#26394c',rockDark:'#101c2c',leaf:'#27d8ff',leafDark:'#101c2c',blossom:'#65eaff',crystal:'#65eaff',sky:'#071b36',fog:'#123b62'}, ["Blue Flame Bursts","Cavern Dust","Electric Storms"], 'Electric-blue magma, deep obsidian pathways, blue fire bursts and cavern tunnels.'),
  realm('toxicmagma', 'Toxic Magma', 'Venom Fume Basin', {grass:'#3e4935',grassAlt:'#20271e',dirt:'#20271e',rock:'#3e4935',rockDark:'#20271e',leaf:'#b5ff35',leafDark:'#20271e',blossom:'#d5ff4f',crystal:'#d5ff4f',sky:'#17251d',fog:'#4a6a32'}, ["Toxic Fumes","Acid Drizzle","Spore Clouds"], 'Neon-green magma, poisonous vapour vents, bubbling acid pools and mutant crystals.'),
  realm('shadowvolcano', 'Shadow Volcano', 'Crimson Rift Caldera', {grass:'#302b35',grassAlt:'#100e17',dirt:'#100e17',rock:'#302b35',rockDark:'#100e17',leaf:'#d52c54',leafDark:'#100e17',blossom:'#ff365e',crystal:'#ff365e',sky:'#100d1a',fog:'#38202f'}, ["Crimson Lightning","Shadowfall","Rift Distortions"], 'Black lava, crimson lightning, dark stone bridges and mysterious rift portals.'),
  realm('frozenvolcano', 'Frozen Volcano', 'Glacierfire Shelf', {grass:'#536b7a',grassAlt:'#263e50',dirt:'#263e50',rock:'#536b7a',rockDark:'#263e50',leaf:'#68d9ff',leafDark:'#263e50',blossom:'#a9efff',crystal:'#a9efff',sky:'#1a3148',fog:'#9bbbd0'}, ["Ice Mist","Steam Vents","Glacial Snow"], 'Ice-coated volcanic rock, warm lava glowing under frozen paths and slippery ramps.'),
  realm('rainbowmagma', 'Rainbow Magma', 'Spectrum Lava Isles', {grass:'#655078',grassAlt:'#342742',dirt:'#342742',rock:'#655078',rockDark:'#342742',leaf:'#7ee8ff',leafDark:'#342742',blossom:'#fff17a',crystal:'#fff17a',sky:'#35245f',fog:'#9c79c9'}, ["Prismatic Rain","Spectrum Aurora","Colour Shifts"], 'Colour-shifting lava rivers, rainbow crystals, magical boost ramps and floating islands.'),
  realm('thundervolcano', 'Thunder Volcano', 'Stormspark Crater', {grass:'#3e485d',grassAlt:'#1b263a',dirt:'#1b263a',rock:'#3e485d',rockDark:'#1b263a',leaf:'#70dfff',leafDark:'#1b263a',blossom:'#8deaff',crystal:'#8deaff',sky:'#17213e',fog:'#465a83'}, ["Thunderstorms","Lightning Strikes","Ash Gusts"], 'Lightning storms, charged platforms, volcanic eruption waves and glowing energy rails.'),
  realm('ancientlavatemple', 'Ancient Lava Temple', 'Golden Ember Ruins', {grass:'#66513d',grassAlt:'#33291f',dirt:'#33291f',rock:'#66513d',rockDark:'#33291f',leaf:'#e4b45e',leafDark:'#33291f',blossom:'#ffd36a',crystal:'#ffd36a',sky:'#39251f',fog:'#9a6240'}, ["Temple Dust","Golden Embers","Ashfall"], 'Ancient ruined temples, golden bridges, lava waterfalls and colossal stone guardians.'),
  realm('cosmicvolcano', 'Cosmic Volcano', 'Astral Magma Archipelago', {grass:'#393052',grassAlt:'#17132c',dirt:'#17132c',rock:'#393052',rockDark:'#17132c',leaf:'#c18aff',leafDark:'#17132c',blossom:'#f1a4ff',crystal:'#f1a4ff',sky:'#100b38',fog:'#45306f'}, ["Meteor Showers","Cosmic Eclipses","Gravity Waves"], 'Floating volcanic islands, purple cosmic lava, starfields and gravity-defying pathways.'),
);


// The 600-level Candy expansion: the 21 missing Candy Rush designs,
// eight stages each (168 levels), appended after the Volcano Worlds so
// realms 0-431 keep their indices, ids, names and save records. These
// are realms 432-599 (levels 433-600), each a seven-lane twisting
// course (see levels.js) dressed in its Candy design inside the level.
const EXPANSION_STAGE_SUFFIXES = [
  'Trail', 'Twist', 'Turns', 'Slalom', 'Switchbacks', 'Spiral', 'Grand Tour', 'Finale',
];
for (const type of EXPANSION_LEVEL_TYPES) {
  EXPANSION_STAGE_SUFFIXES.forEach((suffix, stage) => {
    BIOMES.push(realm(
      `candy600-${type.id}-${stage + 1}`,
      `${type.name} ${suffix}`,
      type.name,
      {
        grass: type.grass, grassAlt: type.grassAlt, dirt: type.dirt, rock: type.rock,
        rockDark: type.rockDark, leaf: type.leaf, leafDark: type.leafDark,
        blossom: type.blossom, crystal: type.crystal, sky: type.sky, fog: type.fog,
      },
      ['Candy Rain', 'Sprinkle Squall'],
      `${type.blurb} Seven lanes of twists and turns, stage ${stage + 1} of 8.`,
    ));
  });
}


// The Alien Candy levels: eight cute alien realms appended after level
// 600 (realms 600-607, levels 601-608), so every existing index, id,
// unlock and save record stays exactly where it was. Same pastel
// puffle style as the rest of the game: saucers, candy planets,
// glowing crystals and alien puffles inside the level (world.js
// addAlienTown), not banners.
BIOMES.push(
  realm('alien-saucer-landing', 'Saucer Sweetheart Landing', 'Alien Candy',
    { grass: '#7fe8b0', grassAlt: '#5ad89a', dirt: '#3a2a6e', rock: '#b8a8ff', rockDark: '#4a3a8a', leaf: '#8ff0ff', leafDark: '#3ac8d8', blossom: '#ffb3e8', crystal: '#7fffb0', sky: '#2a1b5e', fog: '#4a3a8a' },
    ['Starfall', 'Sparkle Rain'], 'Pastel saucers bob over a minty landing meadow while alien puffles wave from the crystals.'),
  realm('alien-moonmallow', 'Moonmallow Meadows', 'Alien Candy',
    { grass: '#c8b8ff', grassAlt: '#a88ff0', dirt: '#4a3a7a', rock: '#e0d0ff', rockDark: '#6a55b0', leaf: '#ffb3e8', leafDark: '#e88ac8', blossom: '#fff0fa', crystal: '#8ff0ff', sky: '#241447', fog: '#3d2a70' },
    ['Starfall', 'Candy Snow'], 'Marshmallow moons and gumdrop craters under a sleepy violet sky.'),
  realm('alien-comet-cove', 'Crystal Comet Cove', 'Alien Candy',
    { grass: '#8ff0d8', grassAlt: '#5ad8b8', dirt: '#2a4a6e', rock: '#a8e8ff', rockDark: '#3a7ab0', leaf: '#c6ff8a', leafDark: '#7ad84a', blossom: '#eafff2', crystal: '#8ff0ff', sky: '#1a2a5e', fog: '#2a4a8a' },
    ['Meteor Showers', 'Sparkle Rain'], 'Glowing crystal comets splash into a fizzy lagoon of space candy.'),
  realm('alien-bubblegum-nebula', 'Bubblegum Nebula', 'Alien Candy',
    { grass: '#ffb3e8', grassAlt: '#ff8fd8', dirt: '#6e2a5e', rock: '#ffc8f0', rockDark: '#a83a8a', leaf: '#8ff0ff', leafDark: '#3ab8d8', blossom: '#fff0fa', crystal: '#ffe45e', sky: '#3a1454', fog: '#5e2a7a' },
    ['Candy Rain', 'Starfall'], 'Pink nebula clouds, bubblegum planets and sprinkle stars everywhere.'),
  realm('alien-star-sprinkle', 'Star Sprinkle Orbit', 'Alien Candy',
    { grass: '#ffe8a8', grassAlt: '#ffd36e', dirt: '#7a5a2a', rock: '#fff0c8', rockDark: '#b08a3a', leaf: '#8fe8a8', leafDark: '#3ab86a', blossom: '#fff8e0', crystal: '#ffb3e8', sky: '#2a1b5e', fog: '#4a3a8a' },
    ['Sprinkle Squall', 'Starfall'], 'An orbit of star sprinkles around a honey-gold candy planet.'),
  realm('alien-gumdrop-galaxy', 'Gumdrop Galaxy Gardens', 'Alien Candy',
    { grass: '#a8ffb8', grassAlt: '#7ae89a', dirt: '#2a5e3a', rock: '#c8ffd8', rockDark: '#3a8a55', leaf: '#ffb3d9', leafDark: '#e87ab8', blossom: '#eafff2', crystal: '#c6a8ff', sky: '#1d3a4a', fog: '#2a5e6e' },
    ['Sparkle Rain', 'Candy Rain'], 'Gumdrop trees and jellybean flowers in a galaxy garden.'),
  realm('alien-moon-base', 'Marshmallow Moon Base', 'Alien Candy',
    { grass: '#e8e0ff', grassAlt: '#c8b8f0', dirt: '#5a4a8a', rock: '#f0eaff', rockDark: '#7a68b0', leaf: '#8ff0d8', leafDark: '#3ac8a8', blossom: '#ffb3e8', crystal: '#7fffb0', sky: '#1a1440', fog: '#33255e' },
    ['Starfall', 'Candy Snow'], 'A cosy marshmallow moon base where alien puffles park their saucers.'),
  realm('alien-rainbow-rocket', 'Rainbow Rocket Reef', 'Alien Candy',
    { grass: '#8fd8ff', grassAlt: '#5ab8f0', dirt: '#2a4a7a', rock: '#ffb3e8', rockDark: '#8a4a9e', leaf: '#ffe45e', leafDark: '#e8b83a', blossom: '#eaffff', crystal: '#ff8fd8', sky: '#241a6e', fog: '#3d2a8a' },
    ['Rainbow Rain', 'Meteor Showers'], 'Rainbow rockets and ringed candy planets over a sparkling reef.'),
);


// The remaining Candy Rush designs: 18 designs found by the second
// audit, eight stages each (144 levels), appended after the Alien
// Candy realms so realms 0-607 keep their indices, ids, names and
// save records. These are realms 608-751 (levels 609-752), each a
// seven-lane twisting course (see levels.js) dressed in its own
// Candy design inside the level — never as a banner or menu skin.
for (const type of EXPANSION2_LEVEL_TYPES) {
  EXPANSION_STAGE_SUFFIXES.forEach((suffix, stage) => {
    BIOMES.push(realm(
      `candyrest-${type.id}-${stage + 1}`,
      `${type.name} ${suffix}`,
      type.name,
      {
        grass: type.grass, grassAlt: type.grassAlt, dirt: type.dirt, rock: type.rock,
        rockDark: type.rockDark, leaf: type.leaf, leafDark: type.leafDark,
        blossom: type.blossom, crystal: type.crystal, sky: type.sky, fog: type.fog,
      },
      ['Candy Rain', 'Sprinkle Squall'],
      `${type.blurb} Seven lanes of twists and turns, stage ${stage + 1} of 8.`,
    ));
  });
}

/* 67 more colourways, each a distinct hue rotation sold in the shop. */
const COLOUR_WORDS = [
  'Mango', 'Melon', 'Sky', 'Fern', 'Cocoa', 'Plum', 'Lime', 'Rose', 'Aqua', 'Amber',
  'Lilac', 'Peach', 'Kiwi', 'Ruby', 'Indigo', 'Sand', 'Cream', 'Moss', 'Coral', 'Ink',
];
const colourwaysNeeded = 100 - SHINIES.length;
for (let i = 0; i < colourwaysNeeded; i += 1) {
  const id = `tone${i}`;
  const word = COLOUR_WORDS[i % COLOUR_WORDS.length];
  const shiny = {
    id,
    name: nameOnce(`${word} ${['Pop', 'Mist', 'Ice', 'Fizz'][Math.floor(i / COLOUR_WORDS.length)] || 'Tone'}`),
    cls: 'sh-holo',
    mul: 1.2,
    tint: { h: (i * 0.137) % 1, s: 0.28 + (i % 4) * 0.07, l: ((i % 5) - 2) * 0.045 },
    price: 300 + i * 45,
    currency: i % 3 === 0 ? 'blossoms' : 'coins',
    blurb: `A ${word.toLowerCase()}-toned colourway of the same spirit.`,
  };
  SHINIES.push(shiny);
  SHINY_BY_ID[id] = shiny;
}

/* 100 fur styles: ten patterns in ten densities. Every Puffle wears one. */
export const PUFFLE_PATTERNS = [
  'plain', 'stripes', 'spots', 'swirl', 'checker', 'speckle', 'waves', 'rings', 'patches', 'sparkle',
];
const PATTERN_LABEL = {
  plain: 'Plain', stripes: 'Stripe', spots: 'Spotted', swirl: 'Swirl', checker: 'Checker',
  speckle: 'Freckle', waves: 'Wave', rings: 'Ringed', patches: 'Patched', sparkle: 'Sparkle',
};
const STYLE_TUNE = ['Soft', 'Bold', 'Fine', 'Wide', 'Dense', 'Sparse', 'Drift', 'Bright', 'Deep', 'Dusk'];

/** Six extra coats, so every Puffle can wear them. */
const EXTRA_COATS = [
  { id: 'clover', name: 'Clover Coat', pattern: 'speckle', scale: 2.4, strength: 0.45 },
  { id: 'spark', name: 'Spark Coat', pattern: 'sparkle', scale: 2.0, strength: 0.85 },
  { id: 'crystal', name: 'Crystal Coat', pattern: 'swirl', scale: 1.6, strength: 0.35 },
  { id: 'fire', name: 'Fire Coat', pattern: 'waves', scale: 2.6, strength: 0.8 },
  { id: 'frost', name: 'Frost Coat', pattern: 'sparkle', scale: 1.5, strength: 0.5 },
  { id: 'rainbowcoat', name: 'Rainbow Coat', pattern: 'stripes', scale: 3.2, strength: 0.95, rainbow: true },
];
export const STYLES = (() => {
  const list = [];
  for (let v = 0; v < 10; v += 1) {
    for (const pattern of PUFFLE_PATTERNS) {
      list.push({
        id: `${pattern}-${v}`,
        name: nameOnce(`${STYLE_TUNE[v]} ${PATTERN_LABEL[pattern]}`),
        pattern,
        scale: 0.8 + v * 0.28,
        strength: pattern === 'plain' ? 0 : 0.12 + v * 0.05,
        angle: v * 0.6,
      });
    }
  }
  // The extra coats: six named skins that every Puffle can wear.
  for (const coat of EXTRA_COATS) list.unshift(coat);
  return list;
})();
export const STYLE_BY_ID = Object.fromEntries(STYLES.map((s) => [s.id, s]));

/* 100 eggs: one per realm, each with its own shell colours, pattern and
   variant, holding a Puffle that belongs to that realm. */
const EGG_RARITY = [
  'common', 'uncommon', 'rare', 'epic', 'legendary',
  'mythic', 'ancient', 'divine', 'cosmic', 'celestial',
];
/* The two chocolate realms would otherwise produce a numbered duplicate, so
   their eggs are named by hand instead. */
const EGG_NAMES = {
  'egg-chocolate': 'Marble Cocoa Egg',
  'egg-chocolatelava': 'Molten Truffle Egg',
};
export const EGGS = BIOMES.map((b, i) => {
  const typeId = TYPE_BY_ID[b.id] ? b.id : TYPES[i % TYPES.length].id;
  const rarity = EGG_RARITY[i % EGG_RARITY.length];
  return {
    id: `egg-${b.id}`,
    name: EGG_NAMES[`egg-${b.id}`] || nameOnce(`${firstWord(b.name)} Egg`),
    biome: b.id,
    realm: b.name,
    type: typeId,
    rarity,
    colour: b.crystal,
    shell: b.grass,
    spot: b.leaf,
    pattern: PUFFLE_PATTERNS[i % PUFFLE_PATTERNS.length],
    genome: createEggGenome({
      biome: b.id,
      rarity,
      pattern: PUFFLE_PATTERNS[i % PUFFLE_PATTERNS.length],
      shell: b.grass,
      spot: b.leaf,
    }),
    speciesId: puffleId(typeId, rarity),
  };
});
export const EGG_BY_ID = Object.fromEntries(EGGS.map((e) => [e.id, e]));

/** The full collection: every base type × rarity, plus shiny forms and specials. */
export const SPECIES = (() => {
  const list = [];
  for (const t of TYPES) {
    if (t.bookPuffle || t.wildPuffle || t.companion) {
      // Book pets keep their SpriteHollow tier as their one rarity,
      // instead of exploding into every rarity like native types.
      list.push(getPuffle(puffleId(t.id, RARITY_KEYS[Math.min(t.bookStars - 1, RARITY_KEYS.length - 1)])));
    } else {
      for (const r of RARITY_KEYS) list.push(getPuffle(puffleId(t.id, r)));
    }
  }
  for (const s of SHINIES) list.push(getPuffle(puffleId('celestial', 'creator', s.id)));
  list.push(...SPECIALS.map((s) => getPuffle(s.id)));
  // The generated realm Puffles too, so every species carries an ability.
  for (const [t, r] of Object.entries(TYPE_BY_ID)) {
    if (r.bookPuffle || r.wildPuffle || r.companion) continue;
    if (!list.some((s) => s.type === t && s.rarity === RARITY_KEYS[0])) list.push(getPuffle(puffleId(t, RARITY_KEYS[0])));
  }
  return list;
})();

const cosmosPuffleCache = new Map();
function getCosmosPuffle(id) {
  if (cosmosPuffleCache.has(id)) return cosmosPuffleCache.get(id);
  const bloodline=cosmosBloodline(Number(String(id).slice('cosmos.bloodline.'.length)));
  const base=getPuffle('nature.common');
  const ability=({ember:'fire',frost:'ice',storm:'electric',void:'shadow',moon:'shadow',tide:'ice',grove:'nature',crystal:'rainbow',star:'rainbow',prism:'rainbow'})[bloodline.element]||'rainbow';
  const puffle={...base,id:bloodline.id,name:bloodline.name,rarity:bloodline.rarity,type:'cosmos',element:bloodline.element,
    body:bloodline.body,fluff:bloodline.fluff,belly:bloodline.belly,cheek:bloodline.cheek,crystal:bloodline.crystal,
    aura:bloodline.aura,iris:bloodline.iris,accessory:bloodline.accessory,skill:bloodline.skill,ability,special:true,
    cosmicBloodline:true,bloodlineId:bloodline.bloodlineId,familyId:bloodline.familyId,galaxyId:bloodline.galaxyId,
    worldId:bloodline.worldId,price:0,currency:'coins',blurb:'Hatched bloodline Puffle from Galaxy '+bloodline.galaxyId+', World '+bloodline.worldId+'.',
    puffleModel:'',model:'',model3d:false};
  cosmosPuffleCache.set(id,puffle);return puffle;
}
export const getSpecies = (id) => !id ? SPECIES[0] : String(id).startsWith('cosmos.bloodline.') ? getCosmosPuffle(id) : getPuffle(id);

/** Weighted wild roll: realms bias the type, luck biases the rarity. */
export function rollWild(realmIndex = 0, rng = Math.random, luck = 1) {
  const realm = BIOMES[realmIndex % BIOMES.length];
  const native = TYPES.filter((t) => realm?.id && t.id.includes(realm.id.slice(0, 3)));
  const type = native.length && rng() < 0.55 ? native[(rng() * native.length) | 0] : TYPES[(rng() * TYPES.length) | 0];
  const total = RARITY_KEYS.reduce((n, k) => n + RARITIES[k].weight, 0);
  let roll = rng() * total / luck;
  let rarity = 'common';
  for (const k of RARITY_KEYS) {
    if (roll < RARITIES[k].weight) {
      rarity = k;
      break;
    }
    roll -= RARITIES[k].weight;
  }
  const shiny = rng() < 0.02 * luck ? SHINIES[(rng() * SHINIES.length) | 0].id : '';
  return getPuffle(puffleId(type.id, rarity, shiny));
}
