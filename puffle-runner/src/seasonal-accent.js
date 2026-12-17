/** Pick a stable seasonal ornament palette from the biome's identity. */
export function seasonalAccentForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  if (/snow|ice|frost|winter|glacier|arctic/.test(id)) return 'winter';
  if (/autumn|amber|maple|harvest|pumpkin|fall/.test(id)) return 'autumn';
  if (/beach|summer|sunny|tropical|palmie|ocean|reef/.test(id)) return 'summer';
  return 'spring';
}
