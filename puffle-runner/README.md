# Puffle Rush

**Roll. Collect. Unlock.**

A 3D Puffle endless runner built with Three.js. Race through floating realms on a bright three-lane runway, dodge hazards, collect star coins, use power-ups and build a Puffle collection across runs.

## Play

From the workspace root, run `python run_game.py`. The launcher serves the built game locally and opens it in your browser. Press **Ctrl+C** in the terminal to stop it.

To run the development version, install Node.js 24 or newer and use:

```powershell
cd puffle-runner
npm ci
npm run dev
```

Run `npm run build` to refresh the production site in `dist/`.

## Controls

- **Left / right arrows or A / D** — change lanes
- **Space, W or Up** — jump
- **Down, S or Shift** — slide
- **B** — deploy the board
- **F** — use the equipped Puffle special
- **P or Escape** — pause; **Enter** — start or retry
- **Touch** — use the on-screen buttons or swipe to move, jump and slide

Three control styles are selectable from the **Profile** tab and saved with your progress:

- **Drag** — swipe left and right anywhere on the playfield
- **Arrows** — on-screen left / right buttons
- **Tilt** — tilt the phone to steer (asks for motion permission where the browser requires it)

Jump, slide, dive and the Puffle special stay on the touch buttons (or swipe down) in every style.

## World and assets

- **Rolling Rush** is the default course: a straight, brightly tiled three-lane track with biome-color palettes, larger themed scenery, readable obstacle patterns and coin lines. Your Puffle runs with a gentle rolling stride; the pursuer and ride set pieces are removed from this mode. **Biome Run** keeps the winding scenic route and its rides; both retain Puffle powers, pickups, portals, and progression.
- Each run opens with a biome-matched launch: a paddle pop, spring-loaded bouncy board, slingshot, cannon, geyser, or donut slide carries the Puffle onto the track. The board launch sends the Puffle bouncing forward several times. Raised cliff ramps and platforms lead to broken-bridge jumps over gaps, with safe landing shelves and a turn immediately after the crossing; cave roofs and stalactites frame tunnel runs.
- Rolling Rush and Biome Run now mix in endless roller-track sections with rising hills, dips, sidewinding drops, and bouncing zigzags. The runway stays connected and forward-moving, while jumps, pickups, and obstacle collisions follow each section's changing height.
- Cliff jump routes are procedurally mixed into both course styles. In Biome Run, bridge landings lead straight into a signposted left or right bend, so jump timing and turn steering are both part of the route.
- Every realm now gets its own landmark silhouettes, course palette, sky/fog/light tint, and wind-swaying foliage. Candy cakes, palm groves, toxic wetlands, crystal forests, frost pines, shadow mushrooms, neon towers, dream clouds, spirit lanterns, sky islands, coral gardens, desert dunes, volcanic vents, temple ruins, galaxy rings, rift portals, creator relics, and alien flora make the route read as a different place.
- Biome scenery also participates in play: trees, syrup/water, ice, crystals, clouds, mushrooms, dunes, vents, runes, and portals each provide a themed safe launch bounce, with a matching power-up placed before the feature. Missed jumps, pits, and ordinary hazards still use the normal game-over rules.
- Candy realms replace rocky course blockers and roadside outcrops with oversized gumdrops, gumballs, gummy bears, chocolate chunks, and lollipop blocks. Candy bridges span the track and can be slid beneath or cleared with a jump; natural branch crossings use the same slide-or-jump timing.
- Candy weather changes as a run continues, bringing visual gumball, gumdrop, sprinkle, chocolate-chip, caramel, lollipop, or jellybean showers. Toggle weather on or off from the Profile panel; weather is visual-only and does not cause surprise damage.
- Gumdrop, gumball, and lollipop spring pads join the biome bounce features, launching the Puffle forward and upward with themed effects.
- Sweet realms now drop their own themed power-ups more often: Candy Cascade and magnets/shields/springs in Sugar Shores, boost and spring treats in Donut Gardens, cocoa boosts and Mega Coins in Chocolate Swirl, rainbow dashes in Lollipop Grove, and spring/shield boosts in Gumdrop Lagoon.
- Farland Flora now uses a blue, green, and purple alien palette. Alien gummy-bear blockers have glowing eyes and antennae, while friendly alien gummies act as spring pads; candy-colored trees and fluffy clouds vary across the sweet realms.
- **Spaghetti Skies** adds noodle arches and winding pasta-tree groves, with meatballs that fall toward the track and can be dodged by jumping or changing lanes. Parmesan flurries and themed power-ups complete the food level.
- Each biome has its own original, procedurally generated calm rock-style backing track, with distinct chord progressions and tempo. Music starts with a run, changes arrangement at each portal level, and fades during pauses.
- **Puffle Roll** is a collectible power-up: the Puffle tucks in, spins forward with rapidly cycling feet and a bright trail, gains a speed boost, and smashes ordinary obstacles until the roll ends. Pits remain dangerous.
- Power-ups are weighted by biome, so their pickups suit the world. Pollen Burst gathers nearby loot, Tidal Float carries you over gaps and low hazards, and Candy Cascade lays down extra coin trails; existing boosts, shields, flight, freeze, warp, and collection powers remain available.
- The track generator streams procedural pieces ahead of the Puffle and prunes old pieces behind it, with a safety cap on active segments to bound scene memory.
- Unlockable biome levels played as successive portal-clear stages, with a live level HUD, winding 3D tracks, ramps, hazards, and collectible trails
- Every biome now has landmark scenery as well as its own track palette: toxic pools and hazard drums, crystal spires, snowy firs and ice, shadow mushrooms, neon towers, dream clouds, spirit lanterns, floating sky islands, coral gardens, volcanic vents, temple pillars, ringed planets, rift arches, and creator-realm relics. Sugar Shores keeps its peppermint groves and chocolate-syrup rivers; Palmie Plains, Desert Dunes, and Farland Flora retain their palms, cacti, and giant mushrooms.
- Each level has a portal finish; Biome Run adds rotating zipline, mine-cart, or rapids sections, while Rolling Rush keeps a clear straight running course. Difficulty rises as runs continue.
- One-hit obstacle game overs, with protective shields and boards, Puffle specials, power-ups and realm events. Falling into a gap, pit or missed turn no longer ends the run: the Puffle is set back down on the first solid ground ahead with a short grace period
- Unlock biome levels in order with Candy Stars (coins); portal clears award rewards and keep the endless run going in the selected biome
- Missions, achievements, daily rewards, a shop, Plinko and persistent collection progress
- Three daily missions and three deterministic weekly challenges with run-earned rewards; consecutive daily gifts build a streak with weekly milestone bonuses
- `puffle-portrait.png` supplies Sprinklepuff's portrait in the title and collection UI
- `sky-islands.webp` and `island-grass.webp` provide the sky and grassy track shoulders; cherry-blossom coins are drawn in code (`blossomCoinTexture`) and tinted per realm, and the bright runway and lane markings keep the running path readable
- `sprite-puffle.glb` supplies Barkin's optional imported model; the built-in species-specific Puffle models remain the fallback. The rainbow starter's color gradients continue through its fluffy coat and sprinkle details.
- On mobile, rendering uses reduced fur detail and disables expensive antialiasing and shadows. If a browser loses its WebGL context, a screen-space Puffle remains visible until 3D rendering recovers.
- `coin-chime.mp3` and `jump-boing.mp3` provide pickup and jump sounds

## Collection systems

- **Puffles** — Redkin, Smallfin, Pigeon, Barkin, Dreaming, Sugar Skull plus the wider roster, with brighter, more saturated 3D colors and 15 collectible colorways including Sunset, Lagoon, Berry Pop, Citrus, Cherry Blossom, Amethyst, Mint Chip, Grape Soda, and Arctic Pop. Preview and unlock variants for every Puffle and rarity with coins or Blossoms in its collection details.
- **Random run entrances** — start with the biome's launchers or get a 3D donut slide that bounces your Puffle several times and carries it farther into the course.
- **Egg Hatchery** — collect common, rare, epic and legendary eggs during runs; hatch them into Puffles, with duplicate hatches paying coins.
- **Sprite Hollow** — spend coins and blossoms on six persistent habitat levels. Each upgrade improves run coin rewards and the odds that found eggs are higher rarity.
- **Puffle squads** — choose up to five companions. Each adds a coin bonus; three distinct elements add a team synergy, and Fire + Ice + Crystal unlocks Prismatic Rush.
- **Variant Gallery** — special variants (Electrical Pigeon, Plasma Variant, Snow Globe Melton, Glitter Dreaming, Radioactive Chicken, Neon Sugar Skull and more) plus per-Puffle variant progress.
- **Trail Gallery** — 26 unlockable trails, previewed behind your equipped Puffle.
- **Biome Galleries** — every realm with its palette, guardian and clear count; Farland Flora included.
- **Achievement Gallery** — High Score, Puffles Owned, Variants Owned, Special Variants Owned, Coins Collected and Days Played, five tiers each.
- **Player Profile** — highest score, lifetime stars, total runs, total distance, total time played, Puffles, variants, specials, trails, biomes, achievements and collection completion.
- **Milestones** — 10 / 25 / 50 / 75 / 100% completion each pay out a star, crystal and token reward.
- **Plinko** — play an animated reward drop from the title, special-variant gallery, or pause menu. Drops award unowned special Puffles; after collecting them all, each drop awards 100 stars.
- **Sweet realms** — Donut Gardens, Chocolate Swirl, Lollipop Grove, and Gumdrop Lagoon add frosted ring landmarks, chocolate-and-caramel rivers, striped lollipop trees, translucent gumdrops, matching launch styles, and themed bounce/power-up pairings. They are appended after existing realms to preserve saved unlock order.
- **600 levels** — the 21 missing Candy Rush designs (Taco Fiesta, Bubble Gum Pop, Honeycomb Hive, Lollipop Lane and more) join as levels 433–600, eight stages each, every one a seven-lane twisting course. They are appended after the existing 432 levels, so saved unlock order never moves. See `../docs/MASTER_ROADMAP.md`.
- **Weather and candy obstacles** — enable or disable realm weather in Profile, and encounter candy-shaped blockers, bridges, weather showers, and bounce pads in sweet realms.
- **Alien Gardens** — explore Farland Flora's cool-toned alien biome, dodge gummy creatures, and bounce from alien gummy spring pads.
- **Spaghetti Skies** — weave beneath pasta arches, leap over falling meatballs, and collect themed power-ups in a new food realm.
- **Biome music** — original calm rock-style instrumental patterns vary by realm and pause with the run.
- **Shop** — buy and equip Puffles, trails and boards with stars or crystals.

Time of day (Day, Sunset, Night) is available from the title bar, along with the daily gift and seasonal reward.

Progress is saved in `localStorage` under `sprite-hollow-run.v2`.

## Project layout

```
index.html        menu, HUD, tabs
src/main.js       boot, asset loading, render loop
src/game.js       run loop, physics, power-ups, collisions
src/world.js      chunk generation, winding centreline, props, gates
src/hollow.js     universe data: realms, Puffles, elements, power-ups
src/puffle.js     Puffle model and animation
src/ui.js         menus, collection, variants, profile, realms, codex
src/save.js       persistence, completion and milestones
src/achievements.js achievement definitions and tiers
src/catalog.js    adapter re-exporting hollow.js plus trails/boards/missions
src/particles.js  particle effects
src/audio.js      sound effects
src/style.css     UI styling
public/assets/    game models, textures, sounds and supplied artwork
```
