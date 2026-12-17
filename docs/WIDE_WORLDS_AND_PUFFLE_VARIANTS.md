# Puffle Rush: wider worlds and athletic course direction

## Product direction

Evolve Puffle Rush into a cute, high-energy adventure runner with broader playable spaces, more varied course layouts, distinct realm identities, and collectible Puffle variants. Keep the soft, playful character art; make the movement and level challenges feel more athletic and expressive.

## Course-width strategy

- Widen the shared world deck and roadside staging first, while preserving the existing three-lane controls and authored course data.
- Build a lane-layout abstraction before enabling five-lane or branching courses. Lane count must be explicit per course segment, with safe transitions, camera framing, collision widths, pickup placement, obstacle spacing, and touch controls all using the same layout.
- Use five lanes for selected wide-open sprint courses, not as a forced global setting.
- Add branching paths and reconnecting route choices for special levels after variable lane layouts are tested.

## New course families

1. **Skyrail Sprint** — broad suspended tracks, cloud bridges, wind gusts, and safe jump gaps.
2. **Crystal Canyon Run** — switchback paths, crystal arches, sliding gates, and glowing side routes.
3. **Tropical Tidal Dash** — wide boardwalks, shallow-water shortcuts, rolling wave timing, and floating platforms.
4. **Meadow Rally** — open grassy lanes, moving log hurdles, flower rings, and bounce-mushroom chains.
5. **Neon Metro Rush** — multi-lane city boulevard, moving platforms, train-crossing timing, and light tunnels.
6. **Volcano Vault** — broad black-rock causeways, timed steam vents, falling-but-telegraphed rocks, and lava-lit jumps.
7. **Frostpeak Freerun** — icy switchbacks, snow ramps, sliding sections, and aurora landmarks.
8. **Candy Carnival Circuit** — playful wide arena loops, spinning candy gates, spring pads, and collectible trails.

Each course family needs its own palette, horizon landmarks, roadside props, obstacle vocabulary, music mood, and signature movement mechanic. Avoid reusing the same obstacle sequence with only a different color.

## Puffle variants

Create a variant system with data-driven identity: body palette, eye style, expression accents, ear/tuft silhouette, trail effect, and unlock condition. Initial families:
- **Cloud Puffle** — airy pastel colors, soft cloud trail, floaty visual flair.
- **Ember Puffle** — warm coral/orange palette, spark trail, bold expression.
- **Tide Puffle** — aqua/teal palette, bubble trail, playful fin accents.
- **Grove Puffle** — mint/leaf palette, petal trail, leafy tuft.
- **Frost Puffle** — icy blue/lilac palette, snow-sparkle trail.
- **Starlight Puffle** — violet/navy palette, constellation trail and starry eyes.

Variants should be cosmetic first; do not give paid or rare variants unfair gameplay advantages. Tie unlocks to achievements, exploration, and course mastery.

## Delivery sequence

1. **Wide-world foundation (this PR):** widen the world deck and surrounding environment while retaining three-lane gameplay.
2. **Variable lane architecture:** centralize lane count, lane centers, lane transitions, obstacle widths, pickups, collision checks, and camera framing; add tests for three- and five-lane layouts.
3. **First five-lane showcase:** introduce one wide course with five lanes and generous, readable obstacle spacing.
4. **Distinct course families:** add two new environments with unique hazards and signature movement sequences, then expand by family.
5. **Puffle variant data model:** add variant catalog, preview, selection, and unlock metadata.
6. **Polish and accessibility:** responsive camera, readable lane markers, color-safe cues, difficulty tuning, and performance tests.

## Safety and quality gates

- Never enable five lanes by changing only a visual width constant. Controls, player bounds, obstacles, pickups, collision checks, camera, and authored course validation must agree.
- Preserve a clear safe route through every obstacle sequence.
- Add course integrity tests for valid lane indices, transition reachability, finish distance, spacing, and hazard-free lane choices.
- Keep mobile touch targets and camera readability as first-class requirements.
- Add each new realm to both web and Android CI coverage where applicable.
