/**
 * Gentle, distinct lighting rhythms for the existing world materials.
 * The returned multipliers are presentation-only and add no scene objects.
 */
const ATMOSPHERES = Object.freeze({
  crystal: { rate: 1.9, amount: 0.075, phase: 0.2 },
  ocean: { rate: 1.15, amount: 0.055, phase: 1.1 },
  volcanic: { rate: 2.45, amount: 0.085, phase: 2.2 },
  forest: { rate: 0.95, amount: 0.045, phase: 0.7 },
  cosmic: { rate: 2.8, amount: 0.07, phase: 2.8 },
  candy: { rate: 1.65, amount: 0.08, phase: 1.8 },
  cloud: { rate: 0.72, amount: 0.04, phase: 0.4 },
});
const STYLE_BY_BIOME = Object.freeze({
  crystal: 'crystal',
  ocean: 'ocean', reef: 'ocean', rosereef: 'ocean', lagoonlace: 'ocean',
  volcano: 'volcanic', chocolatelava: 'volcanic',
  forest: 'forest', caneforest: 'forest', garden: 'forest', meadow: 'forest', mushroom: 'forest',
  cosmos: 'cosmic', galaxy: 'cosmic', luckygalaxy: 'cosmic', neon: 'cosmic',
  candy: 'candy', donut: 'candy', chocolate: 'candy', lollipop: 'candy',
  gummy: 'candy', berry: 'candy', berryswirl: 'candy', fruitparade: 'candy',
});
export function biomeAtmospherePose(time = 0, biomeId = 'cloud') {
  const style = STYLE_BY_BIOME[biomeId] || 'cloud';
  const profile = ATMOSPHERES[style] || ATMOSPHERES.cloud;
  const wave = Math.sin(time * profile.rate + profile.phase);
  const shimmer = Math.sin(time * profile.rate * 0.63 + profile.phase + 1.25);
  return {
    glowPulse: 1 + wave * profile.amount,
    palettePulse: 1 + shimmer * profile.amount * 0.7,
    edgePulse: 1 + wave * profile.amount * 0.55,
  };
}
