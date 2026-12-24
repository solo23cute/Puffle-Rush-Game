const MOTION = {
  forest: { sway: 0.075, bob: 0.025, pulse: 0.012, twist: 0.018, drift: 0.018, speed: 0.72 },
  ocean: { sway: 0.045, bob: 0.075, pulse: 0.018, twist: 0.032, drift: 0.034, speed: 0.52 },
  crystal: { sway: 0.018, bob: 0.018, pulse: 0.065, twist: 0.04, drift: 0.008, speed: 1.25 },
  galaxy: { sway: 0.035, bob: 0.06, pulse: 0.025, twist: 0.085, drift: 0.026, speed: 0.88 },
  candy: { sway: 0.04, bob: 0.095, pulse: 0.045, twist: 0.025, drift: 0.014, speed: 1.05 },
  cloud: { sway: 0.028, bob: 0.055, pulse: 0.018, twist: 0.012, drift: 0.022, speed: 0.64 },
};

// Signature realms get their own movement rhythm instead of every member of
// a biome family sharing an identical animation. Values remain deliberately
// subtle because these poses are applied to roadside meshes during play.
const SIGNATURE_MOTION = Object.freeze({
  sakura: { sway: 0.095, bob: 0.035, pulse: 0.018, twist: 0.028, drift: 0.034, speed: 0.92 },
  bamboo: { sway: 0.028, bob: 0.018, pulse: 0.012, twist: 0.072, drift: 0.012, speed: 0.66 },
  coral: { sway: 0.032, bob: 0.085, pulse: 0.052, twist: 0.044, drift: 0.03, speed: 0.48 },
  mangrove: { sway: 0.068, bob: 0.045, pulse: 0.016, twist: 0.026, drift: 0.026, speed: 0.58 },
  glacier: { sway: 0.012, bob: 0.012, pulse: 0.058, twist: 0.035, drift: 0.006, speed: 1.42 },
  obsidian: { sway: 0.01, bob: 0.016, pulse: 0.075, twist: 0.052, drift: 0.008, speed: 1.12 },
  starlit: { sway: 0.018, bob: 0.038, pulse: 0.082, twist: 0.11, drift: 0.022, speed: 0.96 },
  geyser: { sway: 0.016, bob: 0.062, pulse: 0.02, twist: 0.028, drift: 0.018, speed: 0.38 },
  honeycomb: { sway: 0.026, bob: 0.068, pulse: 0.035, twist: 0.074, drift: 0.032, speed: 1.18 },
  saltflat: { sway: 0.012, bob: 0.042, pulse: 0.012, twist: 0.018, drift: 0.01, speed: 0.32 },
  infernorush: { sway: 0.018, bob: 0.072, pulse: 0.082, twist: 0.052, drift: 0.012, speed: 1.32 },
  crystalvolcano: { sway: 0.012, bob: 0.026, pulse: 0.09, twist: 0.074, drift: 0.008, speed: 1.48 },
  blueflamecavern: { sway: 0.02, bob: 0.054, pulse: 0.088, twist: 0.09, drift: 0.01, speed: 1.72 },
  toxicmagma: { sway: 0.034, bob: 0.082, pulse: 0.072, twist: 0.048, drift: 0.026, speed: 0.68 },
  shadowvolcano: { sway: 0.008, bob: 0.018, pulse: 0.096, twist: 0.105, drift: 0.006, speed: 0.84 },
  frozenvolcano: { sway: 0.01, bob: 0.018, pulse: 0.052, twist: 0.028, drift: 0.004, speed: 0.36 },
  rainbowmagma: { sway: 0.044, bob: 0.062, pulse: 0.092, twist: 0.086, drift: 0.032, speed: 1.06 },
  thundervolcano: { sway: 0.016, bob: 0.045, pulse: 0.1, twist: 0.12, drift: 0.018, speed: 1.86 },
  ancientlavatemple: { sway: 0.008, bob: 0.014, pulse: 0.046, twist: 0.018, drift: 0.004, speed: 0.28 },
  cosmicvolcano: { sway: 0.028, bob: 0.082, pulse: 0.09, twist: 0.12, drift: 0.038, speed: 0.92 },
});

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
  const id = String(biomeId).toLowerCase();
  const profile = SIGNATURE_MOTION[id] || MOTION[familyForBiome(id)];
  const t = (Number.isFinite(time) ? time : 0) * profile.speed + (Number.isFinite(phase) ? phase : 0);
  const drift = Number.isFinite(profile.drift) ? profile.drift : 0.018;
  return {
    sway: Math.sin(t) * profile.sway,
    bob: Math.sin(t * 1.35 + 0.4) * profile.bob,
    pulse: 1 + Math.sin(t * 1.7) * profile.pulse,
    twist: Math.cos(t * 0.8) * profile.twist,
    tilt: Math.sin(t * 0.62 + 0.7) * profile.sway * 0.42,
    driftX: Math.sin(t * 0.46) * drift,
    driftZ: Math.cos(t * 0.34) * drift * 0.65,
  };
}

export { familyForBiome as biomeSceneryFamily };
