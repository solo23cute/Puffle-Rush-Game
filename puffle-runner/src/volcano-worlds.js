/**
 * Authored visual and gameplay identity for the ten Volcano Worlds.
 *
 * These profiles are consumed by biome set-piece and branch-route selection.
 * They are not, by themselves, stage unlocks or finished 3D level geometry;
 * stage registration and in-world obstacle implementation remain separate.
 */
export const VOLCANO_WORLDS = Object.freeze([
  {
    id: 'infernorush', name: 'Inferno Rush', family: 'volcanic',
    palette: { sky: '#321c24', fog: '#6d3328', rock: '#44343a', rockDark: '#211b24', lava: '#ff6a1a', glow: '#ffb02e', track: '#51434a', rail: '#ff8a32' },
    hazards: ['fire-geyser', 'collapsing-bridge', 'lava-surge'],
    route: 'molten-rail-sprint', signature: 'fire-geyser-chain',
    mechanics: ['speed-ramps', 'collapsing-bridges', 'fire-geysers'],
    mood: 'bright-orange-lava',
  },
  {
    id: 'crystalvolcano', name: 'Crystal Volcano', family: 'crystal',
    palette: { sky: '#21133f', fog: '#4a2c78', rock: '#40304f', rockDark: '#20172e', lava: '#a64dff', glow: '#e0a0ff', track: '#51456b', rail: '#bd83ff' },
    hazards: ['crystal-spire', 'floating-platform-gap', 'arcane-lava-burst'],
    route: 'amethyst-platform-weave', signature: 'crystal-cavern-bridge',
    mechanics: ['floating-platforms', 'crystal-caves', 'arcane-launchers'],
    mood: 'purple-lava-and-glowing-crystals',
  },
  {
    id: 'blueflamecavern', name: 'Blue Flame Cavern', family: 'volcanic',
    palette: { sky: '#071b36', fog: '#123b62', rock: '#26394c', rockDark: '#101c2c', lava: '#16baff', glow: '#65eaff', track: '#263c53', rail: '#27d8ff' },
    hazards: ['blue-fire-burst', 'obsidian-blade', 'cavern-collapse'],
    route: 'obsidian-current', signature: 'blue-flame-vent-run',
    mechanics: ['blue-fire-explosions', 'obsidian-pathways', 'cavern-tunnels'],
    mood: 'electric-blue-lava',
  },
  {
    id: 'toxicmagma', name: 'Toxic Magma', family: 'volcanic',
    palette: { sky: '#17251d', fog: '#4a6a32', rock: '#3e4935', rockDark: '#20271e', lava: '#9dff28', glow: '#d5ff4f', track: '#46513b', rail: '#b5ff35' },
    hazards: ['acid-bubble', 'toxic-vent', 'mutant-crystal'],
    route: 'venomous-fume-crossing', signature: 'acid-pool-slalom',
    mechanics: ['poisonous-smoke', 'acid-pools', 'mutant-crystals'],
    mood: 'neon-green-toxic-magma',
  },
  {
    id: 'shadowvolcano', name: 'Shadow Volcano', family: 'volcanic',
    palette: { sky: '#100d1a', fog: '#38202f', rock: '#302b35', rockDark: '#100e17', lava: '#8f163c', glow: '#ff365e', track: '#28242f', rail: '#d52c54' },
    hazards: ['crimson-lightning', 'shadow-rift', 'dark-bridge-break'],
    route: 'crimson-rift-run', signature: 'shadow-portal-crossing',
    mechanics: ['crimson-lightning', 'dark-stone-bridges', 'mystery-portals'],
    mood: 'black-lava-and-crimson-lightning',
  },
  {
    id: 'frozenvolcano', name: 'Frozen Volcano', family: 'volcanic',
    palette: { sky: '#1a3148', fog: '#9bbbd0', rock: '#536b7a', rockDark: '#263e50', lava: '#ff7845', glow: '#a9efff', track: '#b9dce8', rail: '#68d9ff' },
    hazards: ['ice-slick', 'thaw-crack', 'steam-vent'],
    route: 'glacier-over-magma', signature: 'under-ice-lava-window',
    mechanics: ['slippery-ramps', 'frozen-bridges', 'lava-under-ice'],
    mood: 'ice-covered-rock-and-hidden-lava',
  },
  {
    id: 'rainbowmagma', name: 'Rainbow Magma', family: 'cosmic',
    palette: { sky: '#35245f', fog: '#9c79c9', rock: '#655078', rockDark: '#342742', lava: '#ff6fbd', glow: '#fff17a', track: '#78638d', rail: '#7ee8ff' },
    hazards: ['shifting-colour-lane', 'prism-shard', 'island-gap'],
    route: 'prismatic-island-hop', signature: 'spectrum-lava-ribbon',
    mechanics: ['colour-shifting-lava', 'rainbow-crystals', 'floating-islands'],
    mood: 'colour-changing-magma',
  },
  {
    id: 'thundervolcano', name: 'Thunder Volcano', family: 'volcanic',
    palette: { sky: '#17213e', fog: '#465a83', rock: '#3e485d', rockDark: '#1b263a', lava: '#f4a33c', glow: '#8deaff', track: '#48566b', rail: '#70dfff' },
    hazards: ['lightning-strike', 'charged-platform', 'eruption-wave'],
    route: 'storm-rail-gauntlet', signature: 'electrified-rail-dash',
    mechanics: ['lightning-storms', 'electrified-platforms', 'volcanic-eruptions'],
    mood: 'storm-lit-volcanic-energy',
  },
  {
    id: 'ancientlavatemple', name: 'Ancient Lava Temple', family: 'volcanic',
    palette: { sky: '#39251f', fog: '#9a6240', rock: '#66513d', rockDark: '#33291f', lava: '#f06a2b', glow: '#ffd36a', track: '#8a7558', rail: '#e4b45e' },
    hazards: ['falling-temple-stone', 'lava-waterfall', 'rune-gate'],
    route: 'golden-ruin-causeway', signature: 'guardian-statue-bridge',
    mechanics: ['golden-bridges', 'lava-waterfalls', 'ancient-statues'],
    mood: 'golden-ruins-over-molten-rivers',
  },
  {
    id: 'cosmicvolcano', name: 'Cosmic Volcano', family: 'cosmic',
    palette: { sky: '#100b38', fog: '#45306f', rock: '#393052', rockDark: '#17132c', lava: '#a94dff', glow: '#f1a4ff', track: '#51456f', rail: '#c18aff' },
    hazards: ['gravity-well', 'orbiting-rock', 'starfall'],
    route: 'gravity-fold-circuit', signature: 'floating-volcano-archipelago',
    mechanics: ['floating-volcanic-islands', 'gravity-shifts', 'cosmic-portals'],
    mood: 'purple-cosmic-lava-and-starfield',
  },
].map((world) => Object.freeze({
  ...world,
  palette: Object.freeze(world.palette),
  hazards: Object.freeze(world.hazards),
  mechanics: Object.freeze(world.mechanics),
})));

export const VOLCANO_WORLD_BY_ID = Object.freeze(
  Object.fromEntries(VOLCANO_WORLDS.map((world) => [world.id, world])),
);

export const getVolcanoWorld = (id) => VOLCANO_WORLD_BY_ID[String(id || '').toLowerCase()] || null;
