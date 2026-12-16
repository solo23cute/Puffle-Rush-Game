import { getSpecies } from './catalog.js';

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
 * colour only goes on plain coats.
 */
function dyed(species, save) {
  const color = save?.d?.bodyColor;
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
 * A skin that dresses a 3D model can be worn by every Puffle.
 *
 * When one of these skins is selected, any Puffle you pick keeps its own name,
 * skill and ability, but wears the skin's coat, the skin's 3D model and the
 * skin's light. That is how every character can use the new skin.
 */
export function skinWearer(id, save) {
  return dyed(skinWearerBase(id, save), save);
}

function skinWearerBase(id, save) {
  const target = getSpecies(id);
  const chosen = save ? getSpecies(save.d.selectedSpecies) : null;
  if (!chosen || !chosen.modelSkin || chosen.id === target.id) return target;
  // Only a sheet skin puts its 3D model on another Puffle. An older fur skin
  // keeps its own picture and colours; the round Puffle shows them.
  if (!chosen.model3d) {
    return {
      ...target,
      body: chosen.body,
      aura: chosen.aura,
      crystal: chosen.crystal,
      cheek: chosen.cheek,
      furImage: chosen.furImage || '',
      furSkin: chosen.furSkin,
      iris: chosen.iris,
      eyeColor: chosen.eyeColor || '',
    };
  }
  return {
    ...target,
    body: chosen.body,
    aura: chosen.aura,
    crystal: chosen.crystal,
    cheek: chosen.cheek,
    furImage: chosen.furImage || chosen.modelSkin,
    modelSkin: chosen.modelSkin,
    puffleModel: chosen.puffleModel,
    model3d: true,
    // The eyes of the worn skin, on the model and on the plain Puffle.
    iris: chosen.iris,
    eyeColor: chosen.eyeColor || '',
  };
}
