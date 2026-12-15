import { getSpecies } from './catalog.js';

/**
 * A skin that dresses a 3D model can be worn by every Puffle.
 *
 * When one of these skins is selected, any Puffle you pick keeps its own name,
 * skill and ability, but wears the skin's coat, the skin's 3D model and the
 * skin's light. That is how every character can use the new skin.
 */
export function skinWearer(id, save) {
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
