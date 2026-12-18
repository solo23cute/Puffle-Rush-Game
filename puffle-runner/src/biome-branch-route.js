/**
 * Select the identity of the two optional paths in a rolling split.
 * The treasure side stays collectible-focused; the challenge side gets one
 * signature obstacle from the current biome's existing hazard vocabulary.
 */
const ROUTES = Object.freeze({
  crystal: { theme: 'crystal-cavern', hazard: 'spikes' },
  ocean: { theme: 'tidal-current', hazard: 'hurdle' },
  volcanic: { theme: 'ember-run', hazard: 'fire' },
  forest: { theme: 'root-garden', hazard: 'branch' },
  cosmic: { theme: 'orbit-trail', hazard: 'block' },
  candy: { theme: 'sugar-sprint', hazard: 'gummyBear' },
  cloud: { theme: 'cloud-drift', hazard: 'bounceCloud' },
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
