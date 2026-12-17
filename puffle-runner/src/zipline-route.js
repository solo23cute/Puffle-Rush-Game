/** Biome-specific vertical profiles for the live zipline cable. */
const ROUTE_STYLES = {
  sky: 'sky-swoop',
  dream: 'sky-swoop',
  luckygalaxy: 'star-dip',
  galaxy: 'star-dip',
  prismhollow: 'crystal-wave',
  crystal: 'crystal-wave',
  caneforest: 'canopy-bounce',
  palmie: 'canopy-bounce',
  tropical: 'canopy-bounce',
  ocean: 'tidal-roll',
  lagoonlace: 'tidal-roll',
  rosereef: 'tidal-roll',
  candy: 'candy-bob',
  donut: 'candy-bob',
  chocolate: 'candy-bob',
  lollipop: 'candy-bob',
  gummy: 'candy-bob',
};

export function ziplineRouteStyle(biomeId) {
  return ROUTE_STYLES[biomeId] || 'storybook-swoop';
}

/** A gentle, endpoint-zero lift so the cable has a readable ride silhouette. */
export function ziplineCableLift(biomeId, progress) {
  const t = Math.max(0, Math.min(1, Number(progress) || 0));
  if (t === 0 || t === 1) return 0;
  const envelope = Math.sin(Math.PI * t);
  const style = ziplineRouteStyle(biomeId);
  if (style === 'sky-swoop') return 1.15 * Math.sin(Math.PI * 2 * t) * envelope;
  if (style === 'star-dip') return -0.72 * Math.sin(Math.PI * t) * envelope
    + 0.42 * Math.sin(Math.PI * 4 * t) * envelope;
  if (style === 'crystal-wave') return 0.78 * Math.sin(Math.PI * 4 * t) * envelope;
  if (style === 'canopy-bounce') return 0.92 * Math.sin(Math.PI * 3 * t) * envelope;
  if (style === 'tidal-roll') return 0.68 * Math.sin(Math.PI * 2 * t + Math.PI / 5) * envelope;
  if (style === 'candy-bob') return 0.48 * Math.sin(Math.PI * 4 * t) * envelope;
  return 0.62 * Math.sin(Math.PI * 2 * t) * envelope;
}
