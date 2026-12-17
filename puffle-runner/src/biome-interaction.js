/** Stable signature and motion profile for each biome's reactive landmark. */
export function biomeInteractionForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  if (/prism|crystal|opal/.test(id)) return { style: 'crystal', pulseRate: 1.7 };
  if (/galaxy|star|cosmos|moon|violet|nebula/.test(id)) return { style: 'galaxy', pulseRate: 1.15 };
  if (/ocean|reef|lagoon|bayou|tropical|palmie|coral|sea/.test(id)) return { style: 'ocean', pulseRate: 0.82 };
  if (/forest|fern|tundra|autumn|amber|maple|mint|bamboo/.test(id)) return { style: 'forest', pulseRate: 0.68 };
  if (/candy|sugar|donut|gummy|chocolate|berry|peach|lollipop/.test(id)) return { style: 'candy', pulseRate: 1.42 };
  if (/cloud|sky|dream|heaven/.test(id)) return { style: 'cloud', pulseRate: 0.94 };
  return { style: 'cloud', pulseRate: 0.94 };
}
