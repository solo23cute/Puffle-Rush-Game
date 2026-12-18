import { getSpecies } from './catalog.js';
import { applyGenomeAppearance } from './genome-appearance.js';

/**
 * The body colours a player can pick in the Style panel. A picked colour dyes
 * the coat of every Puffle that has no picture of its own.
 */
export const BODY_COLORS = [
  { id: '#ff7eb6', name: 'Bubblegum' },
  { id: '#ff6b6b', name: 'Cherry' },
  { id: '#ffa24d', name: 'Tangerine' },
  { id: '#ffd84d', name: 'Lemon' },
  { id: '#8be36b', name: 'Lime' },
  { id: '#3ed6b0', name: 'Mint' },
  { id: '#4cc3ff', name: 'Sky' },
  { id: '#6b7dff', name: 'Blueberry' },
  { id: '#b48cff', name: 'Lavender' },
  { id: '#f2f0ee', name: 'Cloud' },
  { id: '#4a4458', name: 'Midnight' },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Mix a #rrggbb colour toward black (amount below 0) or white (above 0). */
function shade(hex, amount) {
  const target = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  let out = '#';
  for (let i = 1; i < 7; i += 2) {
    const c = parseInt(hex.slice(i, i + 2), 16);
    out += Math.round(c + (target - c) * k).toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Dye a Puffle with the picked body colour. A Puffle that wears a picture
 * (a coat, a fur skin, a sheet skin or a player's own picture) keeps it: the
 * colour only goes on plain coats. A custom model can keep its own colour
 * choice, which wins over the game-wide colour.
 */
function dyed(species, save, ownColor) {
  const color = ownColor !== undefined ? ownColor : save?.d?.bodyColor;
  if (typeof color !== 'string' || !HEX.test(color)) return species;
  if (species.coatPicture || species.furImage || species.modelSkin) return species;
  return {
    ...species,
    body: [color, shade(color, -0.28)],
    aura: color,
    // The swirl, flame or crown on the head and the fluff take their colour from here.
    fluff: shade(color, 0.18),
    cheek: shade(color, 0.35),
    // The look key in the game reads this, so a new colour rebuilds the Puffle.
    dye: color,
  };
}

/**
 * A custom model can wear any skin in the game and keep its own body colour.
 * Its saved pick sits in save.d.looks[id]; the character keeps its own name,
 * skill, rarity and 3D model file.
 */
export function skinWearer(id, save) {
  const look = save?.d?.looks?.[id];
  const base = skinWearerBase(id, save);
  // A skin with its own picture or palette keeps that look over a flat dye.
  const ownColor = look && Object.prototype.hasOwnProperty.call(look, 'color') ? look.color : undefined;
  const dressed = base.fromSkin ? base : dyed(base, save, ownColor);
  // The genome changes the character's visual palette only; ability stats and
  // movement values remain owned by the original species.
  return applyGenomeAppearance(dressed, save?.d?.genomes?.[id]);
}

function skinWearerBase(id, save) {
  const target = getSpecies(id);
  const look = save?.d?.looks?.[id];
  if (!look || typeof look.skin !== 'string' || !look.skin) return target;
  const skin = getSpecies(look.skin);
  if (!skin || skin.id === target.id) return target;
  const next = {
    ...target,
    body: skin.body || target.body,
    aura: skin.aura || target.aura,
    crystal: skin.crystal || target.crystal,
    cheek: skin.cheek || target.cheek,
    fluff: skin.fluff || target.fluff,
    belly: skin.belly || target.belly,
    iris: skin.iris || target.iris,
    eyeColor: skin.eyeColor || '',
    pattern: skin.pattern || target.pattern,
    patternScale: skin.patternScale || target.patternScale,
    patternStrength: skin.patternStrength ?? target.patternStrength,
    patternColors: skin.patternColors || target.patternColors,
    style: skin.style || target.style,
    styleName: skin.styleName || target.styleName,
    furSkin: !!skin.furSkin,
    fromSkin: true,
    // Keep the model character's own identity and GLB file.
    model: target.model,
    name: target.name,
    skill: target.skill,
    ability: target.ability,
    rarity: target.rarity,
    type: target.type,
    special: target.special,
    price: target.price,
    currency: target.currency,
  };
  if (skin.coatPicture) {
    next.coatPicture = skin.coatPicture;
    next.furImage = '';
    next.modelSkin = skin.modelSkin || skin.id;
  } else if (skin.furImage || skin.modelSkin) {
    next.coatPicture = '';
    next.furImage = skin.furImage || skin.modelSkin;
    next.modelSkin = skin.modelSkin || skin.furImage || skin.id;
  } else {
    // A skin with no picture keeps its own coat palette and pattern.
    next.coatPicture = '';
    next.furImage = '';
    next.modelSkin = skin.id;
  }
  return next;
}
