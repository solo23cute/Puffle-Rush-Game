/**
 * The characters from the Candy Rush app's models folder. Each one is a
 * playable Puffle species: its GLB model (public/assets/characters) is used
 * in place of the built-in Puffle body, and it keeps the type's skill.
 */
const pal = (a, b, fluff, cheek, crystal) => ({
  a, b, fluff, belly: '#fffaf6', cheek, iris: '#3a2a4a', crystal, aura: fluff,
});

export const CANDY_CHARACTERS = [
  { id: 'candychar.bunny', model: 'bunny', name: 'Bunny Puffle', type: 'celestial', rarity: 'rare',
    blurb: 'Hops in quick bouncy lines.', pal: pal('#fff6fb', '#ffb3de', '#ffe0f2', '#ff8fc4', '#ffe6a8') },
  { id: 'candychar.blue', model: 'blue_puffle', name: 'Blue Puffle', type: 'shark', rarity: 'uncommon',
    blurb: 'Cool to the touch, warm at heart.', pal: pal('#d8f0ff', '#4aa8ff', '#9fd8ff', '#ff8fc4', '#8ff0ff') },
  { id: 'candychar.crystal', model: 'crystal_creature', name: 'Crystal Creature', type: 'crystal', rarity: 'epic',
    blurb: 'Grown in a sugar cave. Sparkles on landing.', pal: pal('#eaf6ff', '#8fdcff', '#c6ecff', '#c6b0ff', '#c6a8ff') },
  { id: 'candychar.donut', model: 'donut_sphere', name: 'Donut Sphere', type: 'candy', rarity: 'uncommon',
    blurb: 'Glazed, round and rolling for the sprinkles.', pal: pal('#ffd9a8', '#ff8fc2', '#ffe3c0', '#ff9fd4', '#ffd36e'), gameEyes: true },
  { id: 'candychar.fluffy', model: 'fluffy_creature', name: 'Fluffy Creature', type: 'unicorn', rarity: 'rare',
    blurb: 'Soft as cloud floss. Cannot be hurried.', pal: pal('#fff0fa', '#e8b0ff', '#f6e0ff', '#ff9fd4', '#ffd6ff') },
  { id: 'candychar.galaxy', model: 'galaxy_ram', name: 'Galaxy Ram', type: 'galaxy', rarity: 'legendary',
    blurb: 'Butts meteors out of the way.', pal: pal('#a89aff', '#2a1a5f', '#8f7ae6', '#ff8fd6', '#ffd6ff') },
  { id: 'candychar.penguin', model: 'penguin', name: 'Penguin Puffle', type: 'pigeon', rarity: 'uncommon',
    blurb: 'Tobogganing is the only way to travel.', pal: pal('#2a2e44', '#ffffff', '#4a5070', '#ff9fc4', '#ffd36e') },
  { id: 'candychar.cutepenguin', model: 'cute_penguin', name: 'Cute Penguin', type: 'pigeon', rarity: 'rare',
    blurb: 'Dressed in starlight purple and warm orange.', pal: pal('#4a2a5f', '#ff9a5a', '#e8c8ff', '#ffb07a', '#ffe0a8') },
  { id: 'candychar.pinkfluffy', model: 'pink_fluffy', name: 'Pink Fluffy', type: 'candy', rarity: 'rare',
    blurb: 'Fluffiest puffle in the hollow.', pal: pal('#ffe6f8', '#ff9ed8', '#ffc6ea', '#ff6fb0', '#ffd6f6') },
  { id: 'candychar.puffle', model: 'puffle', name: 'Classic Puffle', type: 'redkin', rarity: 'common',
    blurb: 'The original. Still the best.', pal: pal('#fff2c9', '#b06ae0', '#e0b0ff', '#ff7fbf', '#ffd36e') },
  { id: 'candychar.puffle2', model: 'puffle2', name: 'Puffle Two', type: 'shark', rarity: 'common',
    blurb: 'Lives up to the name.', pal: pal('#b0d8ff', '#3a8fd6', '#8fc4f0', '#ff8fc4', '#8ff0ff') },
  { id: 'candychar.puffleCopy', model: 'puffle_copy', name: 'Puffle Copy', type: 'unicorn', rarity: 'uncommon',
    blurb: 'Looks the same, runs faster.', pal: pal('#ffc8e8', '#d888ff', '#e8b0ff', '#ff9fd4', '#ffd6ff') },
  { id: 'candychar.puffleNew', model: 'puffle_new', name: 'New Puffle', type: 'redkin', rarity: 'rare',
    blurb: 'Fresh from the nest.', pal: pal('#ff9a5a', '#d83a22', '#ffb284', '#ff6f8f', '#ffd36e') },
  { id: 'candychar.confetti', model: 'puffle-confetti', name: 'Confetti Puffle', type: 'candy', rarity: 'epic',
    blurb: 'A party-bright Puffle wrapped in a shower of colour.', pal: pal('#fff0fa', '#ff78bb', '#ffd3ec', '#ff8fc4', '#ffe6a8') },
  { id: 'candychar.glitter', model: 'puffle-glitter', name: 'Glitter Puffle', type: 'galaxy', rarity: 'legendary',
    blurb: 'A sparkling Puffle that carries a little stardust everywhere.', pal: pal('#e9e0ff', '#9a78e8', '#d7c6ff', '#ff9fd4', '#b8f5ff') },
  { id: 'candychar.sprite', model: 'sprite-puffle', name: 'Sprite Puffle', type: 'redkin', rarity: 'rare',
    blurb: 'A classic little Puffle brought back in 3D.', pal: pal('#ffe3ee', '#f08bb8', '#ffc5dc', '#ff8fc4', '#ffe6a8') },

];

// A distinct, full-body coat for every imported character model. These are
// painted into the model's own UV coat texture, not shown as flat UI swatches.
export const CANDY_MODEL_COATS = Object.freeze({
  bunny: { pattern: 'petalglow', patternColors: ['#fff0fa', '#ff8fc4', '#ffe6a8'], patternScale: 1.15, patternStrength: 0.32, iris: '#9b4c82' },
  blue_puffle: { pattern: 'waves', patternColors: ['#d8f0ff', '#4aa8ff', '#8ff0ff'], patternScale: 1.25, patternStrength: 0.3, iris: '#2c83c5' },
  crystal_creature: { pattern: 'prismswirl', patternColors: ['#eaf6ff', '#8fdcff', '#c6a8ff'], patternScale: 1.2, patternStrength: 0.34, iris: '#8a6be8' },
  donut_sphere: { pattern: 'gummy', patternColors: ['#ffd9a8', '#ff8fc2', '#ffe3c0'], patternScale: 1.05, patternStrength: 0.3, iris: '#9a4e91' },
  fluffy_creature: { pattern: 'pastelwisp', patternColors: ['#fff0fa', '#e8b0ff', '#f6e0ff'], patternScale: 1.1, patternStrength: 0.28, iris: '#9a65c8' },
  galaxy_ram: { pattern: 'starfield', patternColors: ['#a89aff', '#2a1a5f', '#8f7ae6'], patternScale: 1.2, patternStrength: 0.38, iris: '#d7b6ff' },
  penguin: { pattern: 'speckle', patternColors: ['#2a2e44', '#ffffff', '#4a5070'], patternScale: 1.15, patternStrength: 0.24, iris: '#72caff' },
  cute_penguin: { pattern: 'bokeh', patternColors: ['#4a2a5f', '#ff9a5a', '#e8c8ff'], patternScale: 1.1, patternStrength: 0.3, iris: '#ffd36e' },
  pink_fluffy: { pattern: 'rainbowfleece', patternColors: ['#ffe6f8', '#ff9ed8', '#ffc6ea'], patternScale: 1.2, patternStrength: 0.32, iris: '#a64f92' },
  puffle: { pattern: 'stripes', patternColors: ['#fff2c9', '#b06ae0', '#e0b0ff'], patternScale: 1.1, patternStrength: 0.3, iris: '#8a55bc' },
  puffle2: { pattern: 'checker', patternColors: ['#b0d8ff', '#3a8fd6', '#8fc4f0'], patternScale: 1.1, patternStrength: 0.28, iris: '#236ea8' },
  puffle_copy: { pattern: 'swirl', patternColors: ['#ffc8e8', '#d888ff', '#e8b0ff'], patternScale: 1.2, patternStrength: 0.3, iris: '#9b59c6' },
  puffle_new: { pattern: 'embervein', patternColors: ['#ff9a5a', '#d83a22', '#ffb284'], patternScale: 1.15, patternStrength: 0.34, iris: '#a52d2d' },
  'puffle-confetti': { pattern: 'goldstars', patternColors: ['#fff0fa', '#ff78bb', '#ffd3ec'], patternScale: 1.2, patternStrength: 0.34, iris: '#a54e89' },
  'puffle-glitter': { pattern: 'oilslick', patternColors: ['#e9e0ff', '#9a78e8', '#b8f5ff'], patternScale: 1.25, patternStrength: 0.38, iris: '#8b72d7' },
  'sprite-puffle': { pattern: 'streaks', patternColors: ['#ffe3ee', '#f08bb8', '#ffc5dc'], patternScale: 1.1, patternStrength: 0.32, iris: '#9d557b' },
});
