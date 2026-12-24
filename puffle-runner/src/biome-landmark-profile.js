const PROFILES = Object.freeze({
  rosereef: { motif: 'bloom', height: 4.15, radius: 0.82, count: 6 },
  lemonlane: { motif: 'fruit', height: 4.0, radius: 0.72, count: 5 },
  frostfern: { motif: 'fern', height: 4.0, radius: 0.76, count: 5 },
  amberautumn: { motif: 'leaf', height: 4.2, radius: 0.9, count: 6 },
  pearlpier: { motif: 'pearl', height: 4.1, radius: 0.72, count: 5 },
  glitterswirl: { motif: 'star', height: 4.3, radius: 0.95, count: 7 },
  iridescent: { motif: 'prism', height: 4.2, radius: 0.9, count: 6 },
  candymoon: { motif: 'moon', height: 4.2, radius: 0.88, count: 5 },
  candyfloss: { motif: 'cloud', height: 4.0, radius: 0.95, count: 6 },
  starglitter: { motif: 'star', height: 4.35, radius: 1.0, count: 8 },
  gummystars: { motif: 'gummy', height: 4.0, radius: 0.82, count: 6 },
  fruitparade: { motif: 'fruit', height: 4.0, radius: 0.88, count: 7 },
  woolcosmos: { motif: 'cosmos', height: 4.25, radius: 0.9, count: 6 },
  mallowswirl: { motif: 'cloud', height: 4.0, radius: 0.88, count: 6 },
  creamrainbow: { motif: 'rainbow', height: 4.2, radius: 1.0, count: 7 },
  woolrainbow: { motif: 'rainbow', height: 4.25, radius: 0.96, count: 7 },
  cuddlecloud: { motif: 'cloud', height: 4.0, radius: 0.92, count: 6 },
  bubblegumbayou: { motif: 'bubble', height: 3.9, radius: 0.9, count: 7 },
  neonnectar: { motif: 'honeycomb', height: 4.15, radius: 0.86, count: 6 },
  opaltundra: { motif: 'aurora', height: 4.25, radius: 0.94, count: 6 },
  cinnamonspire: { motif: 'cinnamon', height: 4.0, radius: 0.78, count: 5 },
  infernorush: { motif: 'eruption', height: 4.6, radius: 0.92, count: 6 },
  crystalvolcano: { motif: 'crystalCrown', height: 4.7, radius: 0.98, count: 7 },
  blueflamecavern: { motif: 'blueFlame', height: 4.4, radius: 0.84, count: 6 },
  toxicmagma: { motif: 'toxicVent', height: 4.2, radius: 0.9, count: 6 },
  shadowvolcano: { motif: 'riftArch', height: 4.8, radius: 1.0, count: 5 },
  frozenvolcano: { motif: 'glacierCrown', height: 4.5, radius: 0.94, count: 6 },
  rainbowmagma: { motif: 'prismArc', height: 4.6, radius: 0.96, count: 7 },
  thundervolcano: { motif: 'stormspire', height: 4.8, radius: 0.88, count: 6 },
  ancientlavatemple: { motif: 'templePillar', height: 4.5, radius: 0.92, count: 4 },
  cosmicvolcano: { motif: 'orbitHalo', height: 4.7, radius: 1.02, count: 7 },
});

const FALLBACK = Object.freeze({ motif: 'prism', height: 4.1, radius: 0.82, count: 5 });

/** A small, stable silhouette recipe for the roadside landmark of a realm. */
export function biomeLandmarkProfileForBiome(biomeId = '') {
  const id = String(biomeId).toLowerCase();
  const profile = PROFILES[id] || FALLBACK;
  return { ...profile };
}
