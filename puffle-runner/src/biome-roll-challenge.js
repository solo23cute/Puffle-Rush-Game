/**
 * Signature hazard vocabulary for the biome's rolling encounter profile.
 * These are existing obstacle kinds; this changes course variety, not physics.
 */
const HAZARDS = Object.freeze({
  crystal: ['spikes', 'boulder', 'block'],
  ocean: ['boulder', 'hurdle', 'bridge'],
  volcanic: ['fire', 'spikes', 'boulder'],
  forest: ['branch', 'hurdle', 'block'],
  cosmic: ['block', 'boulder', 'fire'],
  candy: ['gummyBear', 'gumball', 'bounceGumdrop'],
  cloud: ['bounceCloud', 'boulder', 'hurdle'],
});

export function biomeRollChallengeHazards(profile = {}) {
  const hazards = HAZARDS[profile.style] || HAZARDS.cloud;
  return [...hazards];
}
