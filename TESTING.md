# Testing

Which command, when:

| When | Command | What it runs | Time here |
|---|---|---|---|
| Every change | `npm run check` | lint, the unit tests, one desktop browser pass per main flow (tests tagged `@quick`), and a phone smoke of landing, nav and the builder (`@phone`) | about 2 minutes |
| Before a release | `npm run check:full` | lint, unit, every browser spec (desktop and phone where it matters), then the mock-accounts suite (it builds the site first) | about 27 minutes (browser specs 23, mock suite and build 2.5) |
| When you want pictures | `npm run screens` | the screenshot makers and the print stress run; writes to `.screens/` (not tracked) | slow, run on demand |

`check` and the browser specs run against `next start`, so run `npm run build` first if the app code changed since the last build (a tests-only change needs no build).

## What the tiers mean

- A test whose title ends in `@quick` is part of `check` (desktop). `@phone` adds it to the phone smoke. To put a test in `check`, add the tag to its title; keep it to one pass per main flow.
- Specs that test logic, not layout (dice, table pieces and surfaces, reader scroll, cites, spec lines, limits, bare bones, experiences, L1C, connections, share, no-index) run at desktop only: they call `desktopOnly()` from `tests/e2e/desktop-only.ts`. Layout specs (nav, landing, builder steps and sheet, ideas, admin, account, changelog) run at both sizes (1440 and 390) in `check:full`.
- Menus: one unit file (`tests/unit/nav.test.ts`) and one browser spec per suite: `tests/e2e/nav.spec.ts` (accounts off) and `tests/e2e-mock/nav.spec.ts` (accounts on, against the mock Supabase). Add menu checks there, not in other specs.
- The mock suite never touches the real Supabase project. Database rule checks (`scripts/rls.mjs`, the SQL unit tests) are not part of any trimming.

## Known open (tests that are skipped on purpose)

Two tests are marked `test.fixme` in `tests/e2e/builder-spec-lines.spec.ts` because they found real problems in the site nav that need an app change (not a test change): the nav pill links and carets are under 44px tall on the phone, and two nav svgs still move under reduced motion. Remove the `fixme` lines when the app is fixed.
