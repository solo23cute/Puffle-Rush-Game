/**
 * Biome signatures for rolling encounters. These profiles define the visual
 * cue and encounter vocabulary used by biome-specific roll challenges.
 * They are data only: collision, speed and player stats stay unchanged.
 */
const PROFILES = [
  { match: /crystal|prism|opal|geode/, style: 'crystal', rollSkill: 'shatter-spin', hazard: 'falling-shards', cue: 'A crystal ring flashes before the shard lane.', window: 1.1 },
  { match: /ocean|reef|lagoon|bayou|tropical|coral|sea|tide/, style: 'ocean', rollSkill: 'current-surf', hazard: 'cross-current', cue: 'Flowing bubbles show the safe current.', window: 1.35 },
  { match: /volcano|lava|ember|fire|cinder/, style: 'volcanic', rollSkill: 'ember-drift', hazard: 'lava-pulse', cue: 'A warm glow previews the next lava pulse.', window: 1.0 },
  { match: /forest|fern|tundra|autumn|amber|maple|mint|bamboo|grove|meadow/, style: 'forest', rollSkill: 'bloom-weave', hazard: 'root-weave', cue: 'Glowing leaves trace a gap through the roots.', window: 1.25 },
  { match: /galaxy|star|cosmos|moon|violet|nebula|starlight/, style: 'cosmic', rollSkill: 'orbit-roll', hazard: 'orbiting-gates', cue: 'Orbiting stars mark the opening between gates.', window: 1.15 },
  { match: /candy|sugar|donut|gummy|chocolate|berry|peach|lollipop|waffle|boba/, style: 'candy', rollSkill: 'sugar-surge', hazard: 'bouncing-sweets', cue: 'A candy bounce rhythm previews the safe timing.', window: 1.2 },
  { match: /cloud|sky|dream|heaven/, style: 'cloud', rollSkill: 'cloud-glide', hazard: 'gust-ribbons', cue: 'Soft wind ribbons reveal the glide corridor.', window: 1.4 },
];

const DEFAULT_PROFILE = Object.freeze({
  style: 'cloud',
  rollSkill: 'cloud-glide',
  hazard: 'gust-ribbons',
  cue: 'Soft wind ribbons reveal the glide corridor.',
  rollWindow: 1.4,
});

/** Return a stable profile for a biome id, with a safe cloud-world fallback. */
export function biomeRollingEncounterForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  const profile = PROFILES.find((entry) => entry.match.test(id));
  if (!profile) return { ...DEFAULT_PROFILE };
  const { style, rollSkill, hazard, cue, window: rollWindow } = profile;
  return { style, rollSkill, hazard, cue, rollWindow };
}
