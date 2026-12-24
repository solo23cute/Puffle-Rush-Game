# Puffle Rush rebuild plan (Solo, Dec 24 2026)

Goal: levels that work, bright readable design like Candy Rush, different layout (not a copy).

## Design fixes to pick from
1. Candy-bright UI: big rounded buttons, white outline text, high-contrast HUD (score/coins/pause).
2. Course visibility: lighter track edge lines, darker outline on obstacles, arrow signs before turns/jumps.
3. Level select: Candy-style cards with stars, but a winding snow-path layout instead of Candy's grid.
4. Menus: one big Play button, smaller Shop/Settings, readable font sizes for phone streaming.
5. Fail state: clear 'Try again' + reason (fell / hit obstacle), no dead-end screens.

## Level-working checklist
- Every level: spawn, finish trigger, respawn, coin count, obstacle collision tested in `npm test`.
- Add a course-integrity test per level (existing catalog/course tests are the home for this).
- Browser smoke must exit after PASS (kill Vite child / force-exit) and CI is capped at 15 min in this PR.

Next step: Solo picks 1-5 order; implement in small PRs, screenshot each.
