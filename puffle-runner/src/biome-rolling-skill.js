/**
 * Biome signatures for Rolling Rush Puffle abilities.
 * These descriptors add readable names and particle palettes to existing
 * elemental abilities without changing their gameplay balance.
 */
const SKILLS = Object.freeze({
  crystal: { name: 'Shatter Spin', colors: [0x8ff0ff, 0xffffff, 0x70cfff], speed: 5.2 },
  ocean: { name: 'Current Surf', colors: [0x62dfff, 0xb8fff4, 0xffffff], speed: 4.6 },
  volcanic: { name: 'Ember Drift', colors: [0xff6a32, 0xffc05a, 0xfff0a0], speed: 5.4 },
  forest: { name: 'Bloom Weave', colors: [0x78e69a, 0xc5ff9a, 0xffa9d4], speed: 4.1 },
  cosmic: { name: 'Orbit Roll', colors: [0x9e8aff, 0x75eaff, 0xffb9ec], speed: 5.0 },
  candy: { name: 'Sugar Surge', colors: [0xff8fc2, 0xffd36e, 0xb8f58c], speed: 4.4 },
  cloud: { name: 'Cloud Glide', colors: [0xffffff, 0xb9dfff, 0xe7caff], speed: 3.8 },
});
const BIOME_STYLE = Object.freeze({
  crystal: 'crystal',
  ocean: 'ocean', reef: 'ocean', rosereef: 'ocean', lagoonlace: 'ocean',
  volcano: 'volcanic', chocolatelava: 'volcanic',
  forest: 'forest', caneforest: 'forest', garden: 'forest', meadow: 'forest', mushroom: 'forest',
  cosmos: 'cosmic', galaxy: 'cosmic', luckygalaxy: 'cosmic', neon: 'cosmic',
  candy: 'candy', donut: 'candy', chocolate: 'candy', lollipop: 'candy',
  gummy: 'candy', berry: 'candy', berryswirl: 'candy', fruitparade: 'candy',
});
export function biomeRollingSkillForBiome(biomeId) {
  const style = BIOME_STYLE[biomeId] || 'cloud';
  const skill = SKILLS[style] || SKILLS.cloud;
  return { ...skill, colors: [...skill.colors] };
}
