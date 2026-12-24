# Puffle Rush — full-game restoration and redesign plan

**Product direction:** rebuild the browser game as the authoritative game implementation. The Android app must package and run that same web experience; it must not become a second, divergent game. The game remains portrait-first.

**Planning target:** August 2027. This is a development target, not a release guarantee. Release is gated by repeatable automated tests and hands-on device testing.

## Current baseline and known risks

The repository already contains substantial systems and assets: a Three.js game runtime, stage and biome catalogs, character/model loading, skin and custom-puffle systems, save/progression code, audio, portals/launchers, and a large DOM-based UI. Existing code and assets are not proof that every feature is connected, visible, balanced, or working in a real playthrough.

Known player-reported blockers include an unresponsive or picture-like title screen, poor course contrast, confusing initial entry, missing/unclear character choices, and controls that fail on some Android WebViews. The first repair PR is therefore a foundation, not the complete redesign.

## Product-wide acceptance rules

1. A fresh install opens at a real title screen. It never drops the player into an arbitrary course or starts a run without an explicit action.
2. Every visible button, card, tab, selector, slider, and dialog has a working action, visible focus/pressed/disabled states, and a sensible back/close path.
3. The full intended character roster is discoverable in the character browser. Each entry has a valid model or documented fallback, correct identity/colour, readable eyes, preview, unlock state, and selection persistence.
4. Every advertised mechanic can be reached in a playable course and has automated coverage for its trigger and result.
5. Every world has a distinct readable palette and silhouette. The road, lanes, hazards, pickups, player, and route edges remain distinguishable under daylight, night, weather, and effects.
6. The game remains portrait-oriented. Layouts adapt to short and narrow screens without clipped controls or inaccessible panels.
7. Saving, loading, unlocks, settings, and rewards survive reloads and app restarts without corrupting old saves.
8. Browser and Android use the same gameplay rules, content catalogs, progression, and UI behavior.
9. A successful compile is not a gameplay pass. Browser interaction tests, regression tests, and physical-device checks are separate gates.

## Workstreams and delivery order

### 0 — Baseline, inventory, and regression protection
- Inventory every character/model/skin, world, stage, movement, obstacle, collectible, portal, reward, audio cue, menu, and save field.
- Trace each feature from catalog/asset through runtime spawn, player interaction, feedback, and persistence.
- Mark entries as implemented-and-tested, implemented-but-unverified, asset-only, incomplete, or missing. Do not silently remove content.
- Add stable IDs and integrity checks for catalogs, model paths, stage routes, and UI element bindings.
- Establish a reproducible browser test harness and capture reference screenshots at phone and tablet portrait sizes.

**Exit gate:** a feature inventory exists, missing roster entries and orphaned assets are identified, and baseline browser tests reliably run.

### 1 — Launch flow, menus, and visual foundation
- Rebuild the title screen as a live, responsive interface with a clear Play action, selected-Puffle preview, stage/world selection, character access, shop/rewards, settings, and progression summary.
- Restore real menu navigation and modal behavior; remove screenshot-like UI dependencies and dead hitboxes.
- Add onboarding that teaches lane movement, jump, slide, roll, and ability controls without blocking experienced players.
- Define a consistent visual system for typography, contrast, button states, spacing, safe areas, and motion.
- Make the game start in a deterministic title state; add explicit resume/retry/quit behavior.
- Improve scene composition, camera framing, road width, lane markings, lighting, fog, and obstacle readability.

**Exit gate:** browser tests click through every primary menu and start, pause, resume, retry, and return from a run at multiple portrait sizes.

### 2 — Character and companion restoration
- Reconcile the full historic character roster against all available GLB/GLTF and image assets; restore every intended character to the catalog.
- Validate model loading, scale, orientation, materials, animation clips, fallback rendering, and low-memory behavior.
- Restore skins, colour variants, eyes, reactive eye direction/blinks, expressions, trails, boards, and character-specific abilities where designed.
- Reconnect custom Puffle creation and save data; prevent duplicates and missing/locked states from breaking the gallery.
- Provide clear previews and unlock requirements; preserve selected character across sessions.

**Exit gate:** every roster entry is accounted for and tested in gallery preview and an actual run. Missing assets are explicitly reported, not hidden.

### 3 — Core movement and game feel
- Validate lane switching, steering, running, jump, slide, roll, spin, dash, bounce, board, and ability timing.
- Add/repair animation transitions, landing recovery, collision windows, camera response, particles, haptics where supported, and audio feedback.
- Ensure input works with keyboard, mouse, touch, and legacy Android WebViews; handle pointer cancellation, multi-touch, app pause/resume, and focus loss.
- Tune movement for fair reaction windows and readable telegraphs rather than arbitrary difficulty.

**Exit gate:** deterministic tests cover each movement state and input source; real-browser playthroughs complete without stuck inputs or softlocks.

### 4 — Worlds, stages, routes, and set pieces
- Restore and differentiate all planned realms, biomes, seasonal variants, stage artwork, and scenery animation rhythms.
- Build varied course grammar: straightaways, S-curves, sharp turns, switchbacks, split routes, ramps, drops, tunnels, bridges, moving platforms, and elevation changes.
- Add secret routes and hidden rooms with clear discovery cues, alternate risk/reward paths, and return-to-course logic.
- Integrate portals and transitions as readable, animated destinations rather than decorative objects.
- Ensure stage progression and realm unlocks are deterministic and saved.

**Exit gate:** each stage has a validated route graph, start/end conditions, reachable pickups, and no impossible or disconnected segments.

### 5 — Obstacles, rides, and interactive mechanics
- Audit and complete hazards, moving obstacles, launchers/cannons, zipline rides, trampolines, marshmallow pads, mushroom bounce pads, and other bounce/boost surfaces.
- Give each object a consistent telegraph, collision volume, animation, sound, and player response.
- Add encounter variety and escalating combinations without unfair unavoidable collisions.
- Test edge cases: entering from either side, interrupted rides, pausing mid-action, death/retry, and transition between realms.

**Exit gate:** every mechanic appears in at least one designed course and has interaction and recovery tests.

### 6 — Eggs, hatching, collection, and progression
- Restore the complete egg catalogue and genome/variant blueprint system.
- Implement clear hatch flow, reveal animation, duplicate handling, collection records, and resulting character unlocks.
- Audit coins, gems, blossoms, chests, secrets, daily gifts, season rewards, shop purchases, score multipliers, and mission rewards.
- Validate reward grants and costs transactionally so retries or reloads cannot duplicate or erase rewards.
- Provide a readable collection book and progress indicators.

**Exit gate:** end-to-end tests verify earn, spend, hatch, unlock, save, reload, and duplicate/retry behavior.

### 7 — Audio, accessibility, and performance
- Audit music loops, ambience, movement sounds, impacts, portal/ride cues, UI feedback, and mute/volume settings.
- Add reduced-motion and readable-contrast options; maintain text labels and accessible control targets.
- Profile CPU/GPU, memory, model/texture loading, draw calls, and frame pacing on low-end tablet hardware.
- Add quality tiers and safe fallbacks without hiding gameplay-critical objects.

**Exit gate:** performance budgets and functional checks pass on representative low-, mid-, and high-capability devices.

### 8 — Android parity and device qualification
- Package the authoritative web build in the Android shell with the same content and save schema.
- Verify WebView/provider compatibility, orientation lock, safe areas, lifecycle, audio focus, offline assets, and touch controls.
- Test the same scenarios on Galaxy Tab 3 SM-T217S (LineageOS 16 / Android 9), Galaxy A14 (Android 15), Galaxy A17 (Android 16), and Galaxy Tab A9 (Android 16).
- Android 9 support remains unconfirmed until the user physically tests the installed APK on the Tab 3. Record the actual WebView provider/version as part of diagnosis.
- Keep signing keys and release secrets outside the repository and chat.

**Exit gate:** identical gameplay scenarios pass on web and each target device; no release claim is made from CI alone.

## Required test suite

- Catalog and asset integrity: all intended roster entries, models, skins, worlds, stage previews, sounds, and referenced files resolve.
- UI contract: no duplicate IDs; all JS lookups resolve; all primary controls produce the intended state transition.
- Game-state tests: title → playing → paused → resumed → game over → retry/menu; stage and portal progression.
- Mechanics tests: lane changes, jump/slide/roll/dash/bounce/ability, collisions, rides, secrets, pickups, and reward settlement.
- Persistence tests: fresh save, migration, unlocks, selected character, settings, currency, hatch outcomes, and recovery from malformed data.
- Browser E2E: actual pointer/touch/keyboard interactions, screenshots, console errors, failed network requests, and WebGL fallback.
- Android instrumentation and physical-device checklist: launch, menu, gameplay, controls, background/foreground, audio, save/reload, and long-session stability.

## Release discipline

- Work in small reviewable pull requests grouped by a coherent subsystem.
- Do not merge without the user's explicit approval of that specific PR.
- Do not send another APK for physical testing until the web interaction suite and production build pass.
- Track known issues openly; never relabel untested features as complete.
- August 2027 remains the planning target. Quality gates take priority over the date.
