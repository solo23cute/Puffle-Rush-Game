/**
 * Worlds that intentionally use the soft candy-cloud colour treatment.
 * Every other biome keeps its authored palette so neon, volcanic, ocean,
 * crystal, woodland and night worlds remain visually distinct.
 */
export const PASTEL_WASH_REALM_IDS = Object.freeze([
  'pastelcloudway',
  'berryswirl',
  'starlightcrochet',
  'sugarrush',
  'candyrush',
  'cloudcastle',
]);

const pastelWashRealms = new Set(PASTEL_WASH_REALM_IDS);

export const usesPastelWash = (biomeId) => pastelWashRealms.has(biomeId);
