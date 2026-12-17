/** Stable visual identity for the pass-through landmarks in each realm. */
export function gatewayStyleForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  if (/prism|crystal|opal/.test(id)) return 'crystal';
  if (/galaxy|star|cosmos|moon|violet/.test(id)) return 'galaxy';
  if (/ocean|reef|lagoon|bayou|tropical|palmie/.test(id)) return 'ocean';
  if (/forest|fern|tundra|autumn|amber|mint/.test(id)) return 'forest';
  if (/candy|sugar|donut|gummy|chocolate|berry|peach/.test(id)) return 'candy';
  return 'cloud';
}
