# TASKS — Focus League

## Milestone 1A — hygiene, security, reproducible development (2026-12-11)

- [x] Tracked-secret audit: identified `supabase/.temp/` local credentials in history (commit `657f5f1`); untracked + ignored; history NOT rewritten; rotation verification handed to owner (HANDOFF.md).
- [x] Migration audit: confirmed role/table ordering problem across the 7 migrations; seed config pointed at missing `seed.sql` (now an intentional empty file). No migration modified.
- [x] Deployment consistency: Netlify confirmed as target everywhere (ARCHITECTURE/SECURITY updated, DECISIONS §1B); `netlify.toml` added (build, publish, Node 20, security headers, report-only CSP).
- [x] Environment: `.env.example` documents all 5 variables (client vs server-only); production missing-config now logs variable names once instead of silently rendering signed-out; unit-tested.
- [x] Quality gates: `lint` script (tsc alias — no ESLint dep exists), CI workflow (lint, typecheck, unit, build via `npm ci`).
- [x] Headers/robots: nosniff, HSTS, Referrer-Policy, Permissions-Policy, `X-Frame-Options: DENY` + frame-ancestors in report-only CSP; `noindex` on `(app)`/`(auth)`; `public/robots.txt`.
- [x] Docs: README, AGENTS (nested), ARCHITECTURE, SECURITY, DECISIONS §1B, HANDOFF, this file.
- [x] Verified locally: git status/diff, redacted secret scan, lint, typecheck, unit tests, production build.

## Phase 1B — investigation done 2026-12-11; remote steps gated (see HANDOFF.md)

- [x] Baseline recorded (22 staged 1A files on `41a1b7d`). Full migration dependency trace: only ordering defects are roles/`participants` prerequisites.
- [x] Repair implemented + verified locally: `20261209000000_prerequisites.sql`; fresh `db reset` 8/8, RLS/privilege/role-simulation checks pass.
- [x] ESLint evaluated: peer conflict (`eslint-config-next` wants TS <6.1, project on TS 7) → deferred, lint alias kept.
- [x] CSP evaluated: middleware nonce is the practical path; stays report-only until real-browser verification.
- [x] `/rules` made indexable (static content); private pages unchanged.
- [ ] Owner (Phase 1B.2 packet in HANDOFF.md): link project → migration list → inventory SQL → credential fingerprint (MATCH/DIFFER only) → backup + isolated restore with matching row counts. Agent environment verified unlinked/localhost-only, so remote state is still unknown until these results are pasted back.
- [ ] After 1B.2 results: compatibility verdict → Supabase branch test → production bootstrap push (separate approval). Never `db reset` with data.
- [ ] CSP enforcement after browser verification; ESLint when a TS-7-compatible config exists.
- [x] Leaderboard/stats implementation: completed in the "Quiet Competition" milestone above (real shared Supabase data, all-zero/empty/error states honest).

## Website implementation — "The Quiet Competition" (2026-12-11, owner task)

- [x] Leaderboard implemented (DECISIONS §1D): today/week/all-time, overall + category scopes, top 100 + own row, shared-rank ties; participants-only with honest signed-out/unconfigured/error states. Verified against the local DB with seeded local-only rows (temporary test, removed after passing).
- [x] Stats: points/minutes/sessions/active-days tiles + 14-day activity bars from real private history; unavailable vs zero distinguished.
- [x] Focus: 30-minute qualifying progress bar (transform-only, reduced-motion covered) under the timer.
- [x] Entry: three-step trust cards (alias generated / no email / browser-bound loss warning); recovery remains removed per §1A (redirects to entry).
- [x] Gates: lint, typecheck, 22 unit tests, production build; prod-server curl smoke of /, /leaderboard, /stats, /enter.
- [ ] Remote 1B.2 inventory/backup (above) still pending owner — leaderboard will show the signed-out/empty states on the hosted site until hosted env + data exist there.

## Shared leaderboard reliability (2026-12-12)

- [x] Traced identity → session RPCs → scoring → leaderboard reads. Leaderboard already aggregates `score_awards` across all participants (no seeded/fake rows, no client-side aggregation); scoring RPCs unchanged.
- [x] Removed the silent local-only fallback for signed-in members: a failed start now shows an honest error and starts nothing; only signed-out visitors get the private browser timer. A league session is never downgraded to an unscored local one.
- [x] Honest configuration/connection errors: unconfigured deployment banner on Focus, specific missing-config message on Leaderboard, accurate "sessions are safe, refresh" copy on load failure, and a start-time "not configured / not reached" message that names the state without leaking internals.
- [x] Outage is no longer mistaken for signed-out: `getCurrentParticipantState()` returns participant / signed-out / unavailable, and auth network/5xx failures map to unavailable (unit-tested). During an outage Focus shows "Focus is paused" with no start button, Leaderboard/Stats show connection errors instead of empty or login prompts, Settings and the shell say the league is unreachable. Verified live by stopping local Supabase: no local timer was created and a stale page's Start returned "timer was not started and nothing was recorded".
- [x] Added `loading.tsx` for `/leaderboard` and `/stats` (skeleton, polite status, no layout shift). Empty and error states already existed and were re-checked.
- [x] Verified idempotency/duplicate scoring against local Supabase in a rolled-back transaction: ending the same session twice returns the same result and leaves exactly one `score_awards` row; another participant cannot end it (`SESSION_NOT_FOUND`).
- [x] Verified real shared aggregation with two independent local participants: all-time 80/70, week 70/40, today 40/0, category scope empty state; no fabricated rows.
- [x] Leaderboard shows total credited focus time (`42h 30m`) beside points, per participant and period/scope. Both come from the same server-side `score_awards` rows (eligible sessions; 180-min per-session cap already applied; daily cap limits points only). Ranking remains points-first with shared ranks; time is the prominent secondary column. Verified all-time 80/1h and 70/1h, week 70/1h and 40/30m, today 40/30m, matching direct SQL sums exactly. Unit tests cover aggregation, formatting and points/time consistency.
- [x] Added `shortcut:` note on in-app award summing in the leaderboard repository (upgrade path: SQL group-by).
- [x] Gates: typecheck, 29 unit tests, production build; re-checked the root mirror.
- [ ] Blocked on unverified hosted state (HANDOFF §1B.2): hosted env/data, forward migration push, and a real hosted two-participant test. Until then the production board can only show the honest signed-out/unconfigured states.

## AFTERSCHOOL.EXE sixth theme (2026-12-12)

- [x] Registry: `afterschool` added to THEME_IDS/THEMES (name AFTERSCHOOL.EXE, light default), pre-paint allowlist in layout, picker copy (six themes) and home shortcut.
- [x] Tokens: `src/styles/themes/afterschool.css` (lavender/periwinkle/cream/indigo, bevel primitives, Silkscreen + VT323 via next/font) plus dark mode block in modes.css; imported in themes.css. Existing five theme files untouched.
- [x] Chrome (scoped in globals.css): beveled cards/buttons/chips, sunken inputs, dotted focus, timer title bar with heading inside, inset-well VT323 clock, segmented progress, championship board header + leader row, sharp chart bars, pixel-grid desktop background. No new animation; reduced-motion rules unchanged.
- [x] Forward migration `20261212000000_afterschool_theme.sql` widens the theme allowlist (constraint + both creation RPCs). Applied locally; a fresh participant created under AFTERSCHOOL.EXE stores `theme_id='afterschool'`. Hosted push remains gated by §1B.2.
- [x] Verified: preview/apply/persist, light + dark on /, /leaderboard, /stats, /settings, /enter; MINIMAL unchanged; 320px no overflow on all pages (h1 token narrowed for Silkscreen, `overflow-wrap:anywhere` scoped to this theme); no console errors; theme registry unit tests (31 total).
- [x] Gates: typecheck, 31 unit tests, production build; root mirror rebuilt.
- [ ] Hosted: apply `20261212000000` with the §1B.2 packet; until then the theme previews on the hosted site but entering the league with it selected fails server-side with the honest entry error.

## Performance pass (2026-12-12, measured)

- [x] Fonts: every page preloaded **209 font files / 6.3MB** (all 12 families × weights × subsets, because all CSS variables sit on `<html>`). Set `preload: false` on the 9 non-default families in `fonts.ts`; pages now preload 0 and the browser fetches only the active theme's fonts on demand (5 files measured). Default-theme fonts also stopped preloading under Next 16 (load via CSS `swap`, verified rendered).
- [x] Auth dedupe: `getCurrentParticipantState` wrapped in React `cache()` — layout (AppShell) and page previously resolved the participant twice per render (2 auth round-trips + 1 middleware refresh). Warm signed-in TTFB after: leaderboard 111ms → 61–73ms, stats 76ms → 55ms (local Supabase, indicative single runs).
- [x] Timer: one-second tick isolated into `LiveTimer` child component — panel (note field, Today card) no longer re-renders every second. Clock/progress behaviour identical, verified live (ticks, end saves).
- [x] Entry path inspected: rate-limit RPC → anonymous sign-in → create RPC are sequentially dependent; no safe parallelization. Leaderboard still sums awards app-side (existing documented `shortcut:`; SQL group-by is the upgrade, needs a migration — out of scope here). Middleware session refresh kept (security; `getUser` per request is the supabase-ssr pattern).
- [x] Gates: lint/typecheck, 31 tests, production builds (nested + root). JS payload ~133KB transfer first load (10–11 chunk files), unchanged by this pass.
