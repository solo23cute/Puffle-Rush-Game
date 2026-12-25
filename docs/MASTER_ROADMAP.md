# Puffle Rush + Candy Rush master roadmap

One master checklist for both runner games, merging the Puffle Rush
roadmaps (`REALM_EXPANSION_ROADMAP.md`, `REDEVELOPMENT_ROADMAP.md`,
`PUFFLE_RUSH_2_PRIORITY_BACKLOG.md`, `FULL_GAME_REDESIGN_PLAN.md`) with
the Candy Rush master roadmap (`GAME_PRIORITY_ROADMAP.md` in the Candy
Rush repo). Similar designs are added to both games, in-level — never
as world banners or menu decoration.

## Why Puffle Rush had 432 levels, not 600

- Puffle Rush levels = 180 native realms + 252 levels from the old
  Candy Rush port (`src/candyWorlds.js`), which stopped at Candy
  Rush's first 26 themes.
- Candy Rush kept growing to 113 themes / 707 stages, so its newer
  designs (food worlds, crystal worlds and later themes) never
  reached Puffle Rush. That gap is the missing 168 levels.
- A second audit against Candy Rush v1.4.51 (117 theme entries /
  719 stages; 115 distinct design names, since Rainbow Crystal Falls
  and Glowing Mushroom Grove each appear twice as palette variants)
  found 18 designs still not represented as their own Puffle Rush
  designs. The other 97 were already present as old-port themes,
  native realms, level types or near-identical in-level scenery.

## Done: 600 levels (432 + 168)

- [x] Add the 21 missing Candy Rush designs to Puffle Rush, eight
  levels each = 168 levels, appended after level 432 so every saved
  realm index, unlock and record stays exactly where it was.
  Designs: Taco Fiesta, Bubble Gum Pop, Sour Candy Splash, Rock
  Candy Crystal, Jellybean Falls, Caramel River, Pretzel Twist,
  Honeycomb Hive, Amethyst Geode Grotto, Prism Sugar Falls, Mint
  Emerald Hollow, Obsidian Cola Depths, Boba Lantern Lane,
  Marshmallow Meltdown, Pancake Hills, Donut Factory, Patisserie
  City, Cotton Candy Carnival, Ice Cream Cloudland, Gummy Jungle,
  Lollipop Lane.
- [x] Each design dresses its levels inside the run (sky, fog, track,
  rails, rings, palette), matching the Candy Rush in-level rule.
- [x] Seven lanes with twists and turns on every expansion level:
  the course line slaloms across all seven lanes and back, one
  blocking hazard at a time so a safe lane always exists (the Candy
  roadmap's fair-route rule). Lane math already supports 3/5/7/9.
- [x] Tests lock the count (600), save anchors (levels 1, 423–432),
  eight levels per new design, seven lanes and repeated turns.

## Done: 752 levels (608 + 144)

- [x] Add the remaining 18 Candy Rush designs to Puffle Rush, eight
  levels each = 144 levels, appended after level 608 so every saved
  realm index, unlock and record stays exactly where it was.
  Designs: Candy Runway, Burger Boulevard, Golden Coop Run, Gummy
  Bear Parade, Crystal Nest Circuit, Gingerbread Aurora, Candy Cove
  Boardwalk, Frost Crystal Grotto, Starlight Dreamland, Ice Cream
  Sundae, Jungle Temple, Moonlit Star Stairway, Moonlit Graveyard,
  Gummy Ghoul Village, Gummy UFO Landing, Sugar Saturn Rings,
  Nebula Lollipop Planet, Crystal Comet Colony.
- [x] Each design keeps its own Candy palette and in-level decor
  (sky, fog, track, rails, rings and scenery words), re-implemented
  in Puffle Rush's level-type system — designs inside playable
  levels, never world banners or menu decoration.
- [x] Seven lanes with twists and turns on every new level, one
  blocking hazard at a time so a safe lane always exists.
- [x] Tests lock the count (752), save anchors (levels 1, 423–432,
  433, 600–608), eight levels per design, seven lanes and repeated
  turns. App version 1.44 (versionCode 46).

## Shared priorities (both games)

1. Preserve existing levels, saves, unlocks and shop data; append,
   never renumber.
2. Real route mechanics: branching paths, curves, twisting roads,
   hills, ramps, gaps, bridges, tunnels, caves, elevated routes,
   moving platforms, shortcuts and secret routes — fair obstacles,
   rewarding collection on every route.
3. Lane counts integrated end-to-end (movement, camera, collision,
   obstacle widths, pickups, course authoring, touch controls):
   Candy Rush five lanes, Puffle Rush 3/5/7/9 by course.
4. Level identity: distinct palette, silhouette, scenery, hazards,
   collectibles and music per design; similar designs in both games.
5. Progression and economy: unlocks, rewards, daily systems and
   shop transactions that never double-charge.
6. Accessibility and devices: readable hazards, forgiving input,
   full-screen layouts, older/lower-end Android support.
7. Verification before release: automated tests plus real device
   playtesting; signed APKs only after checks pass.

## Still to verify on device

- [ ] Play levels 433, 500 and 600 on Tab 3 / A14 / A17 / Tab A9:
  seven-lane steering, camera framing, twist readability, finish.
- [ ] Play levels 609, 680 and 752 on the same devices: seven-lane
  steering, camera framing, twist readability, finish.
- [ ] Confirm an old save (unlocks before level 433) loads unchanged
  and can unlock into the expansion in order.
