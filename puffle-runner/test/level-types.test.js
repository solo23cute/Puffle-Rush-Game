import test from 'node:test';
import assert from 'node:assert/strict';

import { BIOMES } from '../src/catalog.js';
import {
  LEVEL_TYPES, LEVEL_TYPE_BLOCK, levelTypeForIndex, levelTypeCounts, applyLevelType,
} from '../src/level-types.js';

test('the ninety-two level types are present', () => {
  assert.deepEqual(
    LEVEL_TYPES.map((t) => t.name),
    [
      'Snowy Hills', 'Marigold Festival', 'Crystal Cave', 'Lantern Festival', 'Galaxy', 'Ice Castle', 'Candy Kingdom', 'Toy Workshop', 'Holiday Train', 'Spooky Wonderland', 'Haunted Carnival', 'Gingerbread Village', 'Coral Reef', 'Lighthouse Beach', 'Haunted Mine', 'Storybook Sky', 'Cookie Galaxy', 'Lava Volcano', 'Mushroom Forest', 'Rainbow Waterfall', 'Bamboo Forest', 'Desert Oasis', 'Neon City Night', 'Autumn Maple Forest', 'Pirate Cove', 'Gumdrop Galaxy', 'Chocolate River Rush', 'Cupcake Castle', 'Donut Dimension', 'Crystal Dragon Valley', 'Rainbow Sky Islands', 'Golden Dragon Kingdom', 'Jungle Waterfall Dash', 'Cosmic Candy Speedway', 'Toy Box Mayhem', 'Ice Cream Glacier', 'Steampunk Sugar Factory', 'Sakura Candy Gardens', 'Cloud Carnival', 'Rainbow Glass City', 'Robot Candy Factory', 'Music Candy World', 'Prehistoric Candy Jungle', 'Sweet Space Station', 'Mirror Dimension', 'Rainbow Waterpark', 'Pizza Party', 'Sushi Garden', 'Popcorn Movie Night', 'Amethyst Hollow', 'Prism Peaks', 'Geode Garden',
      'Taco Fiesta', 'Bubble Gum Pop', 'Sour Candy Splash', 'Rock Candy Crystal', 'Jellybean Falls', 'Caramel River', 'Pretzel Twist', 'Honeycomb Hive', 'Amethyst Geode Grotto', 'Prism Sugar Falls', 'Mint Emerald Hollow', 'Obsidian Cola Depths', 'Boba Lantern Lane', 'Marshmallow Meltdown', 'Pancake Hills', 'Donut Factory', 'Patisserie City', 'Cotton Candy Carnival', 'Ice Cream Cloudland', 'Gummy Jungle', 'Lollipop Lane', 'Alien Candy',
      'Candy Runway', 'Burger Boulevard', 'Golden Coop Run', 'Gummy Bear Parade', 'Crystal Nest Circuit', 'Gingerbread Aurora', 'Candy Cove Boardwalk', 'Frost Crystal Grotto', 'Starlight Dreamland', 'Ice Cream Sundae', 'Jungle Temple', 'Moonlit Star Stairway', 'Moonlit Graveyard', 'Gummy Ghoul Village', 'Gummy UFO Landing', 'Sugar Saturn Rings', 'Nebula Lollipop Planet', 'Crystal Comet Colony',
    ],
  );
  for (const type of LEVEL_TYPES) {
    assert.ok(type.blurb && type.collectible && type.decor, `${type.id} needs words`);
    assert.ok(type.card && type.cardInk && type.accent, `${type.id} needs card colours`);
    assert.equal(type.rings.length, 6, `${type.id} needs ring colours`);
  }
});

test('every one of the levels has a type, split across all ninety-two', () => {
  const counts = levelTypeCounts(BIOMES.length);
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), BIOMES.length);
  for (const type of LEVEL_TYPES) {
    assert.ok(counts[type.id] >= 8, `${type.name} only has ${counts[type.id]} levels`);
  }
  BIOMES.forEach((biome, i) => {
    assert.ok(levelTypeForIndex(i), `level ${i + 1} (${biome.id}) has no type`);
  });
});

test('types run in clear worlds of eight levels', () => {
  for (let start = 0; start + LEVEL_TYPE_BLOCK <= BIOMES.length; start += LEVEL_TYPE_BLOCK) {
    const type = levelTypeForIndex(start).id;
    for (let i = start; i < start + LEVEL_TYPE_BLOCK; i += 1) {
      assert.equal(levelTypeForIndex(i).id, type, `level ${i + 1} breaks its world`);
    }
  }
  assert.equal(levelTypeForIndex(0).id, 'snowy-hills');
  assert.equal(levelTypeForIndex(8).id, 'marigold-festival');
  assert.equal(levelTypeForIndex(16).id, 'crystal-cave');
  assert.equal(levelTypeForIndex(24).id, 'lantern-festival');
  assert.equal(levelTypeForIndex(32).id, 'galaxy');
  assert.equal(levelTypeForIndex(40).id, 'ice-castle');
  assert.equal(levelTypeForIndex(48).id, 'candy-kingdom');
  assert.equal(levelTypeForIndex(56).id, 'toy-workshop');
  assert.equal(levelTypeForIndex(64).id, 'holiday-train');
  assert.equal(levelTypeForIndex(72).id, 'spooky-wonderland');
  assert.equal(levelTypeForIndex(80).id, 'haunted-carnival');
  assert.equal(levelTypeForIndex(88).id, 'gingerbread-village');
  assert.equal(levelTypeForIndex(96).id, 'coral-reef');
  assert.equal(levelTypeForIndex(104).id, 'lighthouse-beach');
  assert.equal(levelTypeForIndex(112).id, 'haunted-mine');
  assert.equal(levelTypeForIndex(120).id, 'storybook-sky');
  assert.equal(levelTypeForIndex(128).id, 'cookie-galaxy');
  assert.equal(levelTypeForIndex(136).id, 'lava-volcano');
  assert.equal(levelTypeForIndex(144).id, 'mushroom-forest');
  assert.equal(levelTypeForIndex(152).id, 'rainbow-waterfall');
  assert.equal(levelTypeForIndex(160).id, 'bamboo-forest');
  assert.equal(levelTypeForIndex(168).id, 'desert-oasis');
  assert.equal(levelTypeForIndex(176).id, 'neon-city-night');
  assert.equal(levelTypeForIndex(184).id, 'autumn-maple-forest');
  assert.equal(levelTypeForIndex(192).id, 'pirate-cove');
  assert.equal(levelTypeForIndex(200).id, 'gumdrop-galaxy');
  assert.equal(levelTypeForIndex(384).id, 'popcorn-movie-night');
  assert.equal(levelTypeForIndex(392).id, 'amethyst-hollow');
  assert.equal(levelTypeForIndex(400).id, 'prism-peaks');
  assert.equal(levelTypeForIndex(408).id, 'geode-garden');
  assert.equal(levelTypeForIndex(416).id, 'snowy-hills');
});

test('type dressing repaints sky, fog and track colours, candy keeps its own', () => {
  const biome = BIOMES[0];
  const snow = applyLevelType(biome, 0);
  assert.equal(snow.levelType, 'snowy-hills');
  assert.equal(snow.sky, '#8fd4ff');
  assert.equal(snow.grass, '#ffffff');
  assert.equal(snow.name, biome.name);
  const marigold = applyLevelType(biome, 8);
  assert.equal(marigold.levelType, 'marigold-festival');
  assert.equal(marigold.leaf, '#ff8c1a');
  const cave = applyLevelType(biome, 16);
  assert.equal(cave.sky, '#160f33');
  assert.equal(cave.crystal, '#6ee7ff');
  const lantern = applyLevelType(biome, 24);
  assert.equal(lantern.levelType, 'lantern-festival');
  assert.equal(lantern.grass, '#a4161a');
  const galaxy = applyLevelType(biome, 32);
  assert.equal(galaxy.fog, '#2a1660');
  const ice = applyLevelType(biome, 40);
  assert.equal(ice.levelType, 'ice-castle');
  assert.equal(ice.crystal, '#b3f0ff');
  const toy = applyLevelType(biome, 56);
  assert.equal(toy.levelType, 'toy-workshop');
  assert.equal(toy.grass, '#b98a5e');
  const train = applyLevelType(biome, 64);
  assert.equal(train.levelType, 'holiday-train');
  assert.equal(train.sky, '#12244d');
  const spooky = applyLevelType(biome, 72);
  assert.equal(spooky.levelType, 'spooky-wonderland');
  assert.equal(spooky.sky, '#1b1035');
  assert.equal(spooky.crystal, '#7dff4a');
  const carnival = applyLevelType(biome, 80);
  assert.equal(carnival.levelType, 'haunted-carnival');
  assert.equal(carnival.grass, '#6b4a2f');
  const gingerbread = applyLevelType(biome, 88);
  assert.equal(gingerbread.levelType, 'gingerbread-village');
  assert.equal(gingerbread.sky, '#16365e');
  assert.equal(gingerbread.grass, '#ffffff');
  const reef = applyLevelType(biome, 96);
  assert.equal(reef.levelType, 'coral-reef');
  assert.equal(reef.sky, '#063a5e');
  const beach = applyLevelType(biome, 104);
  assert.equal(beach.levelType, 'lighthouse-beach');
  assert.equal(beach.grass, '#ffe8b3');
  const mine = applyLevelType(biome, 112);
  assert.equal(mine.levelType, 'haunted-mine');
  assert.equal(mine.crystal, '#7dff4a');
  const story = applyLevelType(biome, 120);
  assert.equal(story.levelType, 'storybook-sky');
  assert.equal(story.grass, '#fdf6e3');
  const cookie = applyLevelType(biome, 128);
  assert.equal(cookie.levelType, 'cookie-galaxy');
  assert.equal(cookie.grass, '#a67c52');
  const lava = applyLevelType(biome, 136);
  assert.equal(lava.levelType, 'lava-volcano');
  assert.equal(lava.sky, '#5e2410');
  assert.equal(lava.crystal, '#ff6b1a');
  const mushroom = applyLevelType(biome, 144);
  assert.equal(mushroom.levelType, 'mushroom-forest');
  assert.equal(mushroom.grass, '#4a9e5c');
  const rainbow = applyLevelType(biome, 152);
  assert.equal(rainbow.levelType, 'rainbow-waterfall');
  assert.equal(rainbow.accent, undefined);
  assert.equal(rainbow.crystal, '#b8a7ff');
  const neon = applyLevelType(biome, 176);
  assert.equal(neon.levelType, 'neon-city-night');
  assert.equal(neon.sky, '#141433');
  const pirate = applyLevelType(biome, 192);
  assert.equal(pirate.levelType, 'pirate-cove');
  assert.equal(pirate.grass, '#f5e0b3');
  const choc = applyLevelType(biome, 208);
  assert.equal(choc.levelType, 'chocolate-river-rush');
  const pizza = applyLevelType(biome, 368);
  assert.equal(pizza.levelType, 'pizza-party');
  const candy = applyLevelType(biome, 48);
  assert.equal(candy.levelType, 'candy-kingdom');
  assert.equal(candy.sky, biome.sky);
  assert.equal(candy.grass, biome.grass);
});
