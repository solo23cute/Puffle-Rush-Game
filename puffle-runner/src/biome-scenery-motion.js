const TAU = Math.PI * 2;

const MOTION = {
  forest: { sway: 0.075, bob: 0.025, pulse: 0.012, twist: 0.018, speed: 0.72 },
  ocean: { sway: 0.045, bob: 0.075, pulse: 0.018, twist: 0.032, speed: 0.52 },
  crystal: { sway: 0.018, bob: 0.018, pulse: 0.065, twist: 0.04, speed: 1.25 },
  galaxy: { sway: 0.035, bob: 0.06, pulse: 0.025, twist: 0.085, speed: 0.88 },
  candy: { sway: 0.04, bob: 0.095, pulse: 0.045, twist: 0.025, speed: 1.05 },
  cloud: { sway: 0.028, bob: 0.055, pulse: 0.018, twist: 0.012, speed: 0.64 },
};

function familyForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  if (/prism|crystal|opal|geode|glacier|obsidian/.test(id)) return 'crystal';
  if (/galaxy|star|cosmos|moon|violet|nebula|starlit/.test(id)) return 'galaxy';
  if (/ocean|reef|lagoon|bayou|tropical|palmie|coral|sea|mangrove/.test(id)) return 'ocean';
  if (/forest|fern|tundra|autumn|amber|maple|mint|bamboo|sakura|savanna|lavender/.test(id)) return 'forest';
  if (/candy|sugar|donut|gummy|chocolate|berry|peach|lollipop|waffle|honeycomb/.test(id)) return 'candy';
  return 'cloud';
}

/** Small, deterministic animation offsets for decorative biome flora. */
export function biomeSceneryMotion(biomeId = '', time = 0, phase = 0) {
  const profile = MOTION[familyForBiome(biomeId)];
  const t = (Number.isFinite(time) ? time : 0) * profile.speed + (Number.isFinite(phase) ? phase : 0);
  return {
    sway: Math.sin(t) * profile.sway,
    bob: Math.sin(t * 1.35 + 0.4) * profile.bob,
    pulse: 1 + Math.sin(t * 1.7) * profile.pulse,
    twist: Math.cos(t * 0.8) * profile.twist,
    tilt: Math.sin(t * 0.62 + 0.7) * profile.sway * 0.42,
  };
}

export { familyForBiome as biomeSceneryFamily };
