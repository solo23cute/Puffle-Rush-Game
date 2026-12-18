/**
 * Deterministic, cosmetic egg genetics. Genes describe a Puffle's visual
 * material and movement personality; they never grant rarity-based power.
 */
const GENES = {
  shell: ['sugar-glass', 'crystal-lattice', 'pearl-layer', 'honeycomb', 'obsidian-vein'],
  core: ['bioelectric', 'thermal', 'tidal', 'starlight', 'verdant'],
  locomotion: ['elastic-roll', 'glide-roll', 'tide-roll', 'phase-roll', 'spring-roll'],
  senses: ['echo-sense', 'prism-sense', 'magnetic-sense', 'bioluminescent-sense', 'rhythm-sense'],
  pigment: ['iridescent', 'gradient', 'speckled', 'chromatic', 'aurora'],
  mutation: ['glow-freckles', 'crystal-crest', 'fin-frills', 'star-markings', 'soft-horns', 'petal-tuft'],
};

const RARITY_EXPRESSION = {
  common: 1, uncommon: 1.08, rare: 1.16, epic: 1.24, legendary: 1.32,
  mythic: 1.4, ancient: 1.48, divine: 1.56, cosmic: 1.64, celestial: 1.72,
};

function hashText(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pick(list, seed, offset) {
  const value = Math.imul(seed ^ (offset * 0x9e3779b1), 0x85ebca6b) >>> 0;
  return list[value % list.length];
}

/**
 * Create a stable genome for an egg. Repeated calls with the same egg data
 * always return the same genes, making previews and hatching agree.
 */
export function createEggGenome({ biome = 'cloud', rarity = 'common', pattern = 'plain', shell = '#ffffff', spot = '#ffd6ea' } = {}) {
  const key = [biome, rarity, pattern, shell, spot].map(String).join('|').toLowerCase();
  const seed = hashText(key);
  const expression = RARITY_EXPRESSION[rarity] || RARITY_EXPRESSION.common;
  const genes = Object.fromEntries(Object.entries(GENES).map(([name, alleles], index) => [
    name,
    pick(alleles, seed, index + 1),
  ]));
  const biomeId = String(biome).toLowerCase();
  if (/ocean|reef|lagoon|tide|sea|underwater/.test(biomeId)) genes.core = 'tidal';
  else if (/volcano|lava|ember|fire/.test(biomeId)) genes.core = 'thermal';
  else if (/crystal|prism|opal|cavern/.test(biomeId)) genes.shell = 'crystal-lattice';
  else if (/forest|garden|meadow|grove|mushroom/.test(biomeId)) genes.core = 'verdant';
  else if (/star|cosmos|galaxy|moon|nebula/.test(biomeId)) genes.core = 'starlight';

  return Object.freeze({
    version: 1,
    genes: Object.freeze(genes),
    phenotype: Object.freeze({
      roll: genes.locomotion,
      aura: genes.core,
      coat: genes.pigment,
      accent: genes.mutation,
      shell: genes.shell,
      senses: genes.senses,
      pattern,
      shellColor: shell,
      spotColor: spot,
      expression,
    }),
    rarity,
  });
}

export function eggGenomeSummary(genome) {
  if (!genome?.genes || !genome?.phenotype) return '';
  const { shell, core, locomotion, pigment } = genome.genes;
  return [shell, core, locomotion, pigment].join(' · ');
}
