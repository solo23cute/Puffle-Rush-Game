/** Stable signature and approach-response profile for each biome landmark. */
const PROFILES = {
  crystal: { style: 'crystal', pulseRate: 1.7, approachRadius: 42, responseStrength: 0.28 },
  galaxy: { style: 'galaxy', pulseRate: 1.15, approachRadius: 36, responseStrength: 0.24 },
  ocean: { style: 'ocean', pulseRate: 0.82, approachRadius: 48, responseStrength: 0.16 },
  forest: { style: 'forest', pulseRate: 0.68, approachRadius: 30, responseStrength: 0.18 },
  candy: { style: 'candy', pulseRate: 1.42, approachRadius: 40, responseStrength: 0.3 },
  cloud: { style: 'cloud', pulseRate: 0.94, approachRadius: 34, responseStrength: 0.2 },
  volcanic: { style: 'volcanic', pulseRate: 1.55, approachRadius: 44, responseStrength: 0.32 },
  cosmic: { style: 'cosmic', pulseRate: 1.08, approachRadius: 40, responseStrength: 0.27 },
};

export function biomeInteractionForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  if (/rainbowmagma|cosmicvolcano/.test(id)) return { ...PROFILES.cosmic };
  if (/prism|crystal|opal/.test(id)) return { ...PROFILES.crystal };
  if (/inferno|magma|flame|toxic|shadow|thunder|volcano|lava|temple/.test(id)) return { ...PROFILES.volcanic };
  if (/galaxy|star|cosmos|moon|violet|nebula/.test(id)) return { ...PROFILES.galaxy };
  if (/ocean|reef|lagoon|bayou|tropical|palmie|coral|sea/.test(id)) return { ...PROFILES.ocean };
  if (/forest|fern|tundra|autumn|amber|maple|mint|bamboo/.test(id)) return { ...PROFILES.forest };
  if (/candy|sugar|donut|gummy|chocolate|berry|peach|lollipop/.test(id)) return { ...PROFILES.candy };
  return { ...PROFILES.cloud };
}
