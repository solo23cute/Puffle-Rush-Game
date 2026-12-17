# Puffle Rush 2.0 — Priority Backlog

This backlog turns the redevelopment goals into small, reviewable releases. Work happens on `puffle-rush-2.0`; `main` remains unchanged until the owner reviews and accepts a pull request.

## Priority 0 — protect the game and player progress

- [x] Establish a reproducible Node 24 install/build baseline in GitHub Actions.
- [x] Add Node test-runner checks for unique realm/species IDs, stage tuning, and written-course lane/event integrity.
- [x] Add save-load, progress-preservation, backup-write, and malformed-save recovery tests.
- [x] Expand automated checks to currency spending and paid/free realm unlock ordering.
- [x] Reject negative, non-finite, and unsupported currency-spend inputs without changing balances.
- [ ] Preserve the existing `sprite-hollow-run.v2` save key and migrate data additively; never reset a player's collection, currencies, levels or settings.
- [ ] Audit pause/resume, restart, revive, game-over, app-background and WebGL context-loss paths.
- [ ] Check touch, keyboard, reduced-motion, safe-area and narrow-screen behaviour.
- [ ] Add a lightweight bug-report/debug mode that can be disabled in production.

**Current checkpoint:** nine automated tests pass (including currency-spend and unlock-order coverage), and the web production build passes on Node 24. Android debug assembly, Android unit tests, and APK artifact upload passed on the preceding commit and are rerunning against the latest changes. Broader lifecycle/device checks remain open.

## Priority 1 — character quality and readability

- [ ] Audit every playable GLB and procedural Puffle for face orientation, scale, clipping, material contrast and animation.
- [ ] Make eyes readable on every body colour and skin: clear outer eye contrast, bright catchlights, consistent pupils, and no fur/coat texture painted over the eye rig.
- [ ] Verify iris, pupil, eyelid, nose and smile visibility on light, dark, metallic, rainbow, translucent and high-pattern skins.
- [ ] Add expressive idle, blink, happy, surprised, run, jump, land and celebrate animations where the rig supports them.
- [ ] Expand skin families: pastel, candy, fruit, gemstone, cosmic, seasonal, plush, metallic, translucent and hand-painted looks.
- [ ] Add variants with distinct accents (ear tips, belly patches, freckles, cheek marks, crowns, bows, hats, scarves, trails and aura effects) while keeping silhouettes readable.
- [ ] Add a preview/compare flow so players can inspect a skin on the actual 3D character before buying or equipping it.
- [ ] Keep custom Puffle identity, abilities and unlocks when changing a cosmetic skin.

**Done when:** representative screenshots show clear faces on every supported skin family, model variants remain recognizable, and cosmetics never overwrite a character's gameplay identity.

## Priority 2 — world art direction and level design

Build a consistent family of art styles, with each world having its own palette, materials, silhouettes, ambience and music:

- [x] Restrict the global pastel wash to the six intentionally soft starter realms; preserve authored colours in neon, volcanic, ocean, crystal, woodland, ice and night realms.

- [ ] **Kawaii candyland:** rounded candy architecture, frosting cliffs, gumdrop plants, pastel skies.
- [ ] **Storybook meadow:** painted grass, oversized flowers, soft paper-like textures, warm sunbeams.
- [ ] **Plush woodland:** felt, knitted and soft-toy materials, mushrooms, cozy cabins.
- [ ] **Crystal dreamscape:** translucent crystals, prismatic light, reflective paths and floating shards.
- [ ] **Ocean wonder:** coral gardens, bubbles, underwater ruins and gentle caustic lighting.
- [ ] **Cloud kingdom:** floating islands, cloud bridges, rainbow falls and airy vertical routes.
- [ ] **Cosmic arcade:** neon constellations, holographic rails, star gates and synth ambience.
- [ ] **Seasonal festival worlds:** spring blossom, summer splash, autumn harvest and winter lights.

For every world:
- [ ] Add a visual landmark visible from a distance and a memorable entrance/exit.
- [ ] Create readable lane silhouettes and fair obstacle telegraphs.
- [ ] Mix safe, skill, reward and surprise routes; vary jump/slide/lane-change timing.
- [ ] Add world-specific pickups, hazards, moving set pieces and optional secret paths.
- [ ] Keep scenery density and effects within mobile budgets; use LOD, pooled objects and reduced particle counts when needed.
- [ ] Test contrast and visibility in bright, dark, foggy and weather variants.

**Done when:** each world has a distinctive visual identity and a fair, learnable obstacle rhythm on both touch and keyboard controls.

**Current checkpoint:** the global pastel tint is now opt-in for six soft starter realms; a regression test confirms every other catalog biome keeps its authored palette. Web CI passes (10 tests and production build); Android validation is still running for this change.

## Priority 3 — interface redesign and usability

- [x] Add more selectable UI palettes: Candy Pop, Storybook, Meadow Picnic, Lavender Dream, Peach Fizz and Star Arcade.
- [ ] Give every theme a complete token set (surface, text, border, focus, success, warning, currency and gradient) so no old accent colour leaks through.
- [ ] Refine title screen hierarchy, character showcase, primary play button and navigation.
- [ ] Redesign the in-run HUD for glanceable score, distance, progress, currency, combo and ability state.
- [ ] Refresh collection, skin preview, shop, egg hatchery, level map, missions, settings and results screens.
- [ ] Add clear rarity labels, owned/equipped states, price and reward previews, and confirmation for irreversible actions.
- [ ] Improve typography scale, spacing, icon consistency, button states, motion and touch target sizes.
- [ ] Support reduced motion, readable contrast, scalable text and a simpler low-effects interface mode.

**Done when:** every major screen uses the same design system, works on small phones, and exposes key actions and states clearly.

## Priority 4 — progression, variety and replay value

- [ ] Organize levels into themed chapters with clear unlock requirements and milestone rewards.
- [ ] Add daily/weekly quest variety, world mastery goals, collection completion rewards and rotating events.
- [ ] Add fair cosmetic reward tracks and transparent shop prices; avoid pay-to-win progression.
- [ ] Add challenge modifiers (time trial, no-hit, coin trail, obstacle remix and ability trial).
- [ ] Add more Puffle squad synergies and cosmetic set bonuses only when they do not break balance.
- [ ] Add discoverable secrets, photo moments and optional side paths.
- [ ] Review economy pacing so early rewards feel generous and late progression remains achievable.

**Done when:** players always have a clear next goal, rewards are understandable, and replay modes change how a run feels rather than only increasing numbers.

## Priority 5 — sound, localization and accessibility

- [ ] Add distinct world ambience, UI feedback, character sounds, pickup cues and adaptive music layers.
- [ ] Add separate music, ambience and effects volume controls; respect mute and device audio focus.
- [ ] Complete English and Polish UI text, tutorial copy, shop descriptions, quest objectives and accessibility labels.
- [ ] Avoid text baked into images where localization is required; support longer Polish strings without clipping.
- [ ] Add consistent number/date formatting and language persistence.

**Done when:** the complete player journey is usable in English and Polish, with no clipped translated labels or missing critical strings.

## Priority 6 — Android release and performance

- [ ] Confirm Capacitor configuration, app ID, version code/name, orientation, permissions and back-button behaviour.
- [ ] Profile startup time, memory, frame pacing, draw calls, texture sizes and model download size on representative Android devices.
- [ ] Optimize oversized GLB assets and textures; add loading progress, caching and graceful fallback.
- [ ] Test low/medium/high graphics settings, background/resume, offline launch and long play sessions.
- [ ] Produce a reproducible signed APK and Android App Bundle (AAB) using owner-controlled signing credentials; never commit private keys.
- [ ] Add release notes, screenshots, app icon, privacy/data disclosures and a smoke-test checklist.

**Done when:** debug and release builds install and run on target devices, core flows pass smoke tests, and the signed release artifacts are reproducible.

## Delivery rules

1. Work in focused commits on `puffle-rush-2.0`; do not push directly to `main`.
2. Make small changes that can be reviewed and tested independently.
3. Do not replace or delete existing assets until their references and fallbacks are verified.
4. Do not claim a build, test, device check or release succeeded unless it was actually run.
5. Prefer additive migrations and backwards compatibility over destructive rewrites.
6. Keep generated APK/AAB files out of source commits unless a deliberate release process requires them.
