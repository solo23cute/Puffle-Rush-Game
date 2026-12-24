/**
 * Select the identity of the two optional paths in a rolling split.
 * The treasure side stays collectible-focused; the challenge side gets one
 * signature obstacle from the current biome's existing hazard vocabulary.
 */
import { biomeRollChallengeHazardForRow } from './biome-roll-challenge.js';
import { getVolcanoWorld } from './volcano-worlds.js';

const ROUTES = Object.freeze({
  crystal: { theme: 'crystal-cavern', hazard: 'spikes', accent: 0x8e7bff },
  ocean: { theme: 'tidal-current', hazard: 'hurdle', accent: 0x35c9e8 },
  volcanic: { theme: 'ember-run', hazard: 'fire', accent: 0xff7654 },
  forest: { theme: 'root-garden', hazard: 'branch', accent: 0x67c978 },
  cosmic: { theme: 'orbit-trail', hazard: 'block', accent: 0x9b8cff },
  candy: { theme: 'sugar-sprint', hazard: 'gummyBear', accent: 0xff83bd },
  cloud: { theme: 'cloud-drift', hazard: 'bounceCloud', accent: 0x83c9ff },
});
const STYLE_BY_BIOME = Object.freeze({
  crystal: 'crystal', ocean: 'ocean', reef: 'ocean',
  volcano: 'volcanic', chocolatelava: 'volcanic',
  infernorush: 'volcanic', crystalvolcano: 'crystal', blueflamecavern: 'volcanic',
  toxicmagma: 'volcanic', shadowvolcano: 'volcanic', frozenvolcano: 'volcanic',
  rainbowmagma: 'cosmic', thundervolcano: 'volcanic', ancientlavatemple: 'volcanic',
  cosmicvolcano: 'cosmic',
  forest: 'forest', caneforest: 'forest', garden: 'forest',
  meadow: 'forest', mushroom: 'forest',
  cosmos: 'cosmic', galaxy: 'cosmic', luckygalaxy: 'cosmic',
  candy: 'candy', donut: 'candy', chocolate: 'candy',
  lollipop: 'candy', gummy: 'candy', berry: 'candy',
});
/**
 * Build a short, repeatable three-beat challenge sequence. The route's
 * signature obstacle leads, followed by two hazards from its rolling profile.
 * This keeps the branch recognizable while teaching the biome's hazard rhythm.
 */
export function biomeBranchChallengeSequence(encounter = {}, leadHazard = '') {
  const first = leadHazard || biomeRollChallengeHazardForRow(encounter, 0);
  return [
    first,
    biomeRollChallengeHazardForRow(encounter, 1),
    biomeRollChallengeHazardForRow(encounter, 2),
  ];
}

export function biomeBranchRouteForBiome(biomeId, encounter = {}) {
  const volcano = getVolcanoWorld(biomeId);
  if (volcano) {
    return {
      theme: volcano.route,
      hazard: volcano.hazards[0],
      accent: Number.parseInt(volcano.palette.glow.slice(1), 16),
    };
  }
  const style = encounter.style || STYLE_BY_BIOME[biomeId] || 'cloud';
  const route = ROUTES[style] || ROUTES.cloud;
  return { ...route };
}
