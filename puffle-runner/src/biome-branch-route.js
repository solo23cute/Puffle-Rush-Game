/**
 * Select the identity of the two optional paths in a rolling split.
 * The treasure side stays collectible-focused; the challenge side gets one
 * signature obstacle from the current biome's existing hazard vocabulary.
 */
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
  forest: 'forest', caneforest: 'forest', garden: 'forest',
  meadow: 'forest', mushroom: 'forest',
  cosmos: 'cosmic', galaxy: 'cosmic', luckygalaxy: 'cosmic',
  candy: 'candy', donut: 'candy', chocolate: 'candy',
  lollipop: 'candy', gummy: 'candy', berry: 'candy',
});
export function biomeBranchRouteForBiome(biomeId, encounter = {}) {
  const style = encounter.style || STYLE_BY_BIOME[biomeId] || 'cloud';
  const route = ROUTES[style] || ROUTES.cloud;
  return { ...route };
}
