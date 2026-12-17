# Puffle Rush: realm expansion and signature gameplay roadmap

## Product promise

Puffle Rush should feel like a collection of playful, athletic fantasy adventures—not one runner track with different background colors. Every realm should have a recognizable silhouette, palette, soundtrack identity, obstacle vocabulary, movement moment, optional discovery, and satisfying finish.

All Puffle variants can play every realm. Variants are cosmetic and expressive: body palette, eyes, expression, silhouette accents, animation, and trail. No variant grants a paid or rare gameplay advantage.

## Realm portfolio

Build each realm as a reusable course family with its own art direction and signature mechanic. These are the target experiences; ship them in polished slices rather than placeholder versions.

| Realm | Visual identity | Signature gameplay |
| --- | --- | --- |
| Starlight Dreamscape | Floating islands, moonlit lavender sky, constellations, luminous bridges | Star bridges that appear in readable sequences, comet dodges, high/low sky routes |
| Candy Cloud Kingdom | Cotton-candy clouds, gumdrop hills, frosting rivers, candy castles | Marshmallow bounce chains, frosting slides, springy gummy platforms |
| Ocean Pearl Adventure | Glowing coral, pearl palaces, jellyfish gardens, deep-sea caves | Bubble-current lifts, swim-like tunnel transitions, wave-timed shortcuts |
| Enchanted Mushroom Forest | Giant luminous mushrooms, fireflies, flower clearings, hollow trees | Mushroom bounce routes, vine swings, rolling acorns, reactive flora |
| Aurora Ice Kingdom | Crystal palaces, snowfields, aurora ribbons, frozen caverns | Controlled ice slides, cracking-ice warnings, snow ramps and wind boosts |
| Neon Rhythm City | Pastel neon boulevard, holographic signage, metro tunnels, rooftop silhouettes | Beat-readable barriers, moving platforms, train-crossing timing |
| Volcano Firefly Run | Obsidian causeways, glowing lava, ember caves, firefly-lit cliffs | Telegraph steam vents, safe lava-gap jumps, rising thermal lifts |
| Sky Garden Adventure | Hanging gardens, giant flowers, floating waterfalls, butterfly groves | Petal bounce pads, wind glides, branching garden shortcuts |
| Crystal Canyon Run | Layered gemstone cliffs, switchbacks, crystal arches | Sliding gates, switchback lane changes, glowing side paths |
| Tropical Tidal Dash | Tropical boardwalks, tide pools, reef bridges, palm silhouettes | Wave timing, floating platforms, water shortcuts |
| Meadow Rally | Open meadows, wildflowers, rolling hills, woodland landmarks | Log hurdles, flower-ring chains, gentle terrain rhythm |
| Frostpeak Freerun | Alpine peaks, ice caves, snow ramps, aurora landmarks | Icy switchbacks, snow ramps, sliding sections |
| Candy Carnival Circuit | Festival lights, candy-wheel rides, colorful arena loops | Spinning gates, spring pads, looping routes and collectible trails |

## Signature systems that make the worlds memorable

### 1. Living environments
Use lightweight, event-driven reactions: flowers open, mushrooms glow, signs pulse, jellyfish drift, snow puffs respond to landings, and realm lights react to collectibles. Keep effects pooled or instanced where practical for mobile performance.

### 2. Route discovery
Add optional high/low routes, hidden tunnels, bonus pockets, and reconnecting shortcuts. Every fork must communicate its risk and reward early enough for a fair choice. Never make a required collectible or safe route depend on guessing.

### 3. Set-piece chase moments
Create short, authored sequences—such as a runaway candy train, rolling snow squall, or friendly giant guardian chase. Telegraph hazards, preserve player control, and keep these sequences brief enough to remain readable.

### 4. Realm challenges and collections
Give each realm a small set of replayable objectives: discover a hidden route, collect a themed set, finish without a hit, or master a movement sequence. Rewards should include cosmetics, profile decorations, music/art unlocks, and Puffle accessories.

### 5. Seasonal transformations
Re-skin selected realms for spring, summer, autumn, and winter with changed lighting, foliage, weather dressing, and music accents. Seasonal changes should not obscure hazards or alter collision unfairly.

### 6. Music-reactive play
Use rhythm as an optional readability layer, especially in Neon Rhythm City. Beat cues may animate lights and signal timing, but obstacle timing must remain playable without sound.

## Puffle variant collection

Initial cosmetic families:
- Cloud: airy pastel body, soft cloud trail, floaty idle animation.
- Ember: coral/orange palette, tiny spark trail, bold expression.
- Tide: aqua/teal palette, bubble trail, fin-like accents.
- Grove: mint/leaf palette, petal trail, leafy tuft.
- Frost: icy blue/lilac palette, snow-sparkle trail.
- Starlight: violet/navy palette, constellation trail and starry eyes.

Build a data-driven catalog with stable IDs, palette/material settings, eye/expression options, silhouette accents, trail configuration, preview support, and unlock metadata. Keep the base Puffle silhouette recognizable and all cosmetics performant.

## Delivery plan and acceptance gates

### Phase 0 — Foundation
- Keep existing three-lane courses unchanged.
- Land and validate shared lane-layout math.
- Integrate lane count consistently across movement, camera, collision, obstacle widths, pickup placement, course authoring, and touch controls.
- Add three-lane regression tests and five-lane layout tests before enabling five-lane play.

### Phase 1 — Starlight Dreamscape showcase
- Build one complete five-lane showcase segment with clear lane markings and safe obstacle spacing.
- Add a star-bridge set piece, comet hazard with a visible warning, collectible constellation trail, and one optional route.
- Give the realm a distinct skybox/horizon silhouette, landmark props, lighting palette, music identity, and finish celebration.
- Validate readability on narrow mobile screens and at multiple camera distances.

### Phase 2 — Candy Cloud Kingdom
- Add bounce, slide, and spring surface behaviors as reusable movement surfaces.
- Build a short course that combines those behaviors without requiring pixel-perfect timing.
- Add candy-specific obstacle models and environmental reactions.

### Phase 3 — Ocean Pearl Adventure
- Add bubble-current lift and a controlled underwater/tunnel transition.
- Add wave timing and optional water shortcut.
- Ensure camera and control feedback remain clear during transitions.

### Phase 4 — Expand course families
- Build Enchanted Mushroom Forest, Aurora Ice Kingdom, Neon Rhythm City, Volcano Firefly Run, and Sky Garden Adventure.
- Then add Crystal Canyon, Tropical Tidal, Meadow Rally, Frostpeak, and Candy Carnival variations.
- Reuse mechanics where appropriate, but do not reuse the same obstacle sequence with only a palette swap.

### Phase 5 — Puffle identity and progression
- Add the data-driven variant catalog, preview, selection, and fair unlock conditions.
- Add trails, reactions, realm challenges, collections, and cosmetic rewards.
- Keep variants compatible with every realm and all gameplay states.

### Phase 6 — Living worlds and replayability
- Add optional routes, secret pockets, short chase set pieces, and seasonal transformations.
- Add music-reactive cues that remain accessible with sound off.
- Tune difficulty curves and reward pacing using playtest results.

## Quality gates for every release

- Course integrity: valid lane indices, reachable transitions, safe route through hazards, sensible spacing, and finish distance beyond the last event.
- Controls: keyboard/gamepad/touch parity where supported; forgiving input windows; no accidental lane skips.
- Camera: player and upcoming hazards remain visible, including on small screens and wide courses.
- Accessibility: color is never the only hazard cue; sound is never required to understand timing; motion effects can be kept restrained.
- Performance: avoid unbounded per-frame allocations; pool repeated effects; check Android frame pacing and memory.
- Compatibility: preserve existing levels, save data, unlock progression, and three-lane course behavior.
- CI: run web tests/build and Android checks for gameplay-affecting changes.
- Release discipline: each milestone is a focused pull request with explicit scope, test evidence, and review before merge.

## First implementation order

1. Complete the variable-lane foundation and integrate it end-to-end.
2. Ship Starlight Dreamscape as the first five-lane showcase.
3. Build Candy Cloud's bounce/slide surfaces.
4. Build Ocean Pearl's bubble-current transition.
5. Add the Puffle variant catalog and cosmetic previews.
6. Expand the remaining realms and replay systems in small, testable releases.
