/**
 * Turn an inherited egg genome into a cosmetic Puffle palette. This deliberately
 * changes appearance fields only: species abilities, stats and rarity are untouched.
 */
const PIGMENTS = {
  iridescent: ['#b9f4ec', '#7899d8'],
  gradient: ['#ff9fce', '#a68bfa'],
  speckled: ['#ffe49b', '#d58b69'],
  chromatic: ['#78dfd0', '#e78bc8'],
  aurora: ['#b8f0d0', '#7e8fe0'],
};
const CORES = {
  bioelectric: '#8deaff',
  thermal: '#ff956b',
  tidal: '#62d9ef',
  starlight: '#b8a2ff',
  verdant: '#8be39a',
};
const MUTATIONS = {
  'glow-freckles': '#ffe18a',
  'crystal-crest': '#9beaff',
  'fin-frills': '#78dce8',
  'star-markings': '#c5a2ff',
  'soft-horns': '#f4c2dc',
  'petal-tuft': '#ff9fc8',
};
const SENSES = {
  'echo-sense': '#a7e4ff',
  'prism-sense': '#c5a2ff',
  'magnetic-sense': '#8de0bd',
  'bioluminescent-sense': '#8beaff',
  'rhythm-sense': '#ffd58b',
};

/** Return a dressed species record without mutating the catalog entry. */
export function applyGenomeAppearance(species, genome) {
  if (!species || !genome?.genes) return species;
  const genes = genome.genes;
  const palette = PIGMENTS[genes.pigment];
  const core = CORES[genes.core];
  const mutation = MUTATIONS[genes.mutation];
  const iris = SENSES[genes.senses];
  const next = { ...species, genome };
  // Respect explicit player dyes and custom skins; their chosen coat remains
  // authoritative while the inherited genome is still retained on the model.
  if (!species.fromSkin && !species.dye && palette) next.body = [...palette];
  if (core) next.aura = core;
  if (!species.fromSkin && mutation) next.fluff = mutation;
  if (iris) next.iris = iris;
  next.geneticAccent = mutation || core || '#ffffff';
  return next;
}
