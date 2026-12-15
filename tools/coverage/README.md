# Authored app coverage
Use Node 24. Install the tools with
`npm ci --prefix tools/coverage --ignore-scripts --no-audit --no-fund`, then
run `npm run coverage`. The runner checks that pinned TypeScript produces the
exact shipped JavaScript before running the rules and app tests. To save the
full Istanbul report, run `npm run coverage -- /absolute/path/to/report.json`.
It measures executable lines and branch alternatives across authored
`core.ts` and `game.ts`, once each. Tests, declarations, build tooling and
static assets are excluded. It checks identical coverage maps before merging
and fails on compile or test failure, missing sources, or mismatched maps.
Coverage percentages are reported, not enforced.

The added tests use a recording canvas, in-memory DOM and storage, and
recreated app contexts. They check application behavior including paused
simulation, HUD labels and unlock persistence, not browser rendering,
physical input or a real navigation.
