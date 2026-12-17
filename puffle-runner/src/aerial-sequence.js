const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const PROFILES = {
  cloud: { lanes: [0, 0, 1, 1, 2, 2], lift: 0.72, wave: 0.18 },
  sky: { lanes: [1, 1, 2, 2, 1, 0], lift: 0.92, wave: 0.28 },
  galaxy: { lanes: [0, 1, 2, 1, 0, 1], lift: 1.05, wave: 0.34 },
  crystal: { lanes: [2, 1, 0, 1, 2, 1], lift: 0.86, wave: 0.22 },
  ocean: { lanes: [1, 2, 2, 1, 0, 0], lift: 0.78, wave: 0.3 },
  candy: { lanes: [0, 0, 1, 2, 2, 1], lift: 0.68, wave: 0.16 },
  forest: { lanes: [2, 1, 1, 0, 1, 2], lift: 0.82, wave: 0.24 },
};

const profileFor = (biomeId = '') => {
  const id = String(biomeId).toLowerCase();
  if (/prism|crystal|opal/.test(id)) return PROFILES.crystal;
  if (/sky|cloud|dream|pastel|mallow|rainbow/.test(id)) return PROFILES.sky;
  if (/galaxy|star|cosmos|moon|violet/.test(id)) return PROFILES.galaxy;
  if (/ocean|reef|lagoon|pier|bayou|palmie|tropical/.test(id)) return PROFILES.ocean;
  if (/candy|sugar|donut|gummy|chocolate|lemon|fruit|berry|peach/.test(id)) return PROFILES.candy;
  if (/forest|fern|tundra|autumn|amber|mint/.test(id)) return PROFILES.forest;
  return PROFILES.cloud;
};

/**
 * Six optional, elevated gems that form a biome-shaped aerial ribbon.
 * The lane path cycles safely inside the active course width.
 */
export function aerialSequenceForBiome(biomeId, sequenceIndex = 0, laneCount = 3) {
  const count = Number.isInteger(laneCount) ? clamp(laneCount, 3, 9) : 3;
  const profile = profileFor(biomeId);
  const middle = Math.floor(count / 2);
  const laneCycle = sequenceIndex % 2 ? [...profile.lanes].reverse() : profile.lanes;
  const heights = [1.08, 1.42, 1.78, 2.02, 1.62, 1.12];
  return laneCycle.map((lane, index) => ({
    distance: index * 2.8,
    lane: clamp(middle + lane - 1, 0, count - 1),
    height: Number((heights[index] + Math.sin((index / 5) * Math.PI) * profile.lift * profile.wave).toFixed(3)),
  }));
}
