/** Select a readable, biome-themed launch ride when entering a level. */
const THEMED_ENTRY_LAUNCHES = {
  candy: ['marshmallow', 'donut', 'board'],
  donut: ['marshmallow', 'donut'],
  chocolate: ['marshmallow', 'cannon'],
  lollipop: ['marshmallow', 'slingshot'],
  gummy: ['marshmallow', 'board'],
  caneforest: ['mushroom', 'slingshot', 'geyser'],
  berry: ['mushroom', 'geyser'],
  tropical: ['mushroom', 'geyser'],
  sky: ['geyser', 'mushroom', 'slingshot'],
  crystal: ['horseshoe', 'mushroom'],
  frost: ['mushroom', 'geyser'],
  dream: ['mushroom', 'horseshoe'],
  spirit: ['mushroom', 'horseshoe'],
  spaghetti: ['marshmallow', 'cannon', 'geyser'],
  prismhollow: ['horseshoe', 'mushroom'],
};

export function entryLaunchStyle(biomeId, stageNo = 1) {
  const styles = THEMED_ENTRY_LAUNCHES[biomeId] || ['marshmallow', 'mushroom', 'cannon'];
  const index = Math.max(0, Math.floor(Number(stageNo) || 1) - 1) % styles.length;
  return styles[index];
}
