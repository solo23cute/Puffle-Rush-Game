const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const PROFILES = {
  cloud: [0, 1, 2, 1],
  sky: [1, 2, 0, 1],
  galaxy: [2, 0, 1, 2],
  crystal: [0, 2, 1, 0],
  ocean: [2, 1, 0, 2],
  candy: [1, 0, 2, 1],
  forest: [0, 2, 1, 2],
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
 * Three compact lane-weaving waves. Each wave leaves one explicitly marked
 * safe lane and changes its route by biome and challenge index.
 */
export function aerialChallengeForBiome(biomeId, challengeIndex = 0, laneCount = 3) {
  const count = Number.isInteger(laneCount) ? clamp(laneCount, 3, 9) : 3;
  const middle = Math.floor(count / 2);
  const profile = profileFor(biomeId);
  const route = challengeIndex % 2 ? [...profile].reverse() : profile;
  return route.slice(0, 3).map((lane, waveIndex) => {
    const safeLane = clamp(middle + lane - 1, 0, count - 1);
    const candidates = Array.from({ length: count }, (_, index) => index)
      .filter((index) => index !== safeLane);
    const first = (safeLane + 1 + waveIndex) % count;
    const second = (safeLane + count - 1 - waveIndex + count) % count;
    const blockedLanes = [first, second]
      .filter((value, index, values) => values.indexOf(value) === index && value !== safeLane);
    // Wide courses keep two blockers while leaving several valid routes open.
    return {
      distance: waveIndex * 18,
      safeLane,
      blockedLanes,
      openLaneCount: count - blockedLanes.length,
    };
  });
}
