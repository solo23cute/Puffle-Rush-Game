# Puffle Rush 2.0 — redevelopment roadmap

This document tracks the staged modernization of Puffle Rush. Work is being developed on the `puffle-rush-2.0` branch; the existing `main` branch is the stable reference and is not being overwritten.

## Verified project baseline

- Browser game built with JavaScript modules, Vite, and Three.js.
- Android packaging is present through Capacitor 9.
- Main gameplay modules include `src/main.js`, `src/game.js`, `src/world.js`, `src/puffle.js`, `src/ui.js`, `src/save.js`, and `src/audio.js`.
- Existing systems include multiple realms/biomes, procedural running courses, Puffle species and variants, companion squads, eggs/hatching, missions, achievements, shops, trails, boards, power-ups, and persistent progression.
- The save system uses localStorage key `sprite-hollow-run.v2` and a backup key.
- The package currently exposes `dev`, `build`, and `preview` scripts; no automated test script is declared in `package.json`.
- The repository contains generated production assets and several APK copies. Source and release artifacts must be kept clearly separated.
- Several imported character models are large (some exceed 10 MB), so loading strategy and mobile memory/performance deserve focused review.

## Quality goals

1. Preserve existing player progress and backwards compatibility.
2. Make the first-launch, title, collection, level-selection, pause, and results flows feel coherent and production-ready.
3. Improve game feel: readable hazards, fair jump/slide timing, responsive controls, camera comfort, and clear feedback.
4. Improve 3D presentation without making low-end Android devices struggle.
5. Add complete English and Polish localization, including UI labels, prompts, accessibility text, and onboarding.
6. Strengthen save recovery, settings persistence, and graceful handling of WebGL/audio/device limitations.
7. Make Android builds reproducible and document the signed release process without committing signing secrets.

## Delivery sequence

### Phase 1 — Audit and safety
- Map the app boot flow, game state transitions, UI screens, save schema, asset loading, and Android configuration.
- Identify runtime risks and existing regressions before changing gameplay.
- Establish a repeatable production build check and lightweight automated checks.
- Keep all work isolated on this branch.

### Phase 2 — Reliability
- Fix verified defects with small, reviewable changes.
- Add tests around pure progression/save helpers and critical gameplay rules where practical.
- Verify old saves still load and recover from malformed or partial data.

### Phase 3 — Presentation and usability
- Refine layout hierarchy, touch targets, responsive behavior, typography, menus, HUD, feedback, and accessibility.
- Review model loading, texture sizes, particle budgets, and graphics settings for Android performance.
- Keep the existing art direction recognizable while making the experience more consistent.

### Phase 4 — Localization and content
- Introduce a central English/Polish message catalog and language preference.
- Localize all player-facing text and verify Polish diacritics and text expansion.
- Add content only after core systems are stable and balanced.

### Phase 5 — Android release readiness
- Verify Capacitor sync/build instructions, app identity, icons, permissions, orientation, and lifecycle behavior.
- Document APK/AAB generation and signing. Never commit keystores, passwords, or private signing material.
- Test on representative Android screen sizes and performance tiers before calling a build release-ready.

## Working rules

- Do not force-push or make direct changes to `main`.
- Prefer focused commits with clear messages.
- Do not replace the existing save key or reset player progress as part of a UI/content change.
- Do not claim a build or device test passed unless it was actually run.
- Treat generated `dist/` output and APKs as release artifacts, not the primary source of truth.
- Review the diff and build result before opening a pull request.
