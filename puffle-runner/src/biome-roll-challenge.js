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


/**
 * Cycle signature hazards in a predictable order so players can learn each
 * biome's rolling rhythm. Invalid row indices safely start at the first cue.
 */
export function biomeRollChallengeHazardForRow(profile = {}, rowIndex = 0) {
  const hazards = biomeRollChallengeHazards(profile);
  const index = Number.isFinite(rowIndex) ? Math.max(0, Math.floor(rowIndex)) : 0;
  return hazards[index % hazards.length];
}
