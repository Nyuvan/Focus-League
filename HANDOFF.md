# HANDOFF — Focus League (updated 2026-12-11, Milestone 1A)

Read `AGENTS.md` and `docs/DECISIONS.md` §1B before changing anything. Phase 1A is hygiene only: no scoring, session, or authentication behaviour changed, no migration modified, no deploy, no history rewrite, no credential rotation.

## Repository layout (important)

- The **git repo is this directory** (`Focus League/`, remote `github.com/Nyuvan/Focus-League`, branch `main`). Commit and push from here.
- The parent `/Users/ny/Public/focusleague/` is a non-git working copy that mirrors this repo for local dev (it also holds the ponytail-injected root `AGENTS.md` and a local `.env.local`). Do not treat the parent as the repo.

## What 1A changed

- `supabase/.temp/` and `supabase/.branches/` untracked (`git rm --cached`; files kept on disk locally) and ignored. See secret findings below.
- `netlify.toml`: build (`npm run build`, publish `.next`, Node 20) + security headers; CSP **report-only** (inline theme script in `src/app/layout.tsx` still uses `'unsafe-inline'`; enforcement needs a nonce/hash decision).
- `.env.example`: all five variables, client vs server-only documented. Missing config in production now logs variable **names** once per process (never values) instead of silently rendering signed-out (`src/lib/env.ts`, `src/lib/supabase/currentParticipant.ts`).
- `public/robots.txt` + `noindex` on `(app)` and `(auth)` layouts.
- `supabase/seed.sql`: intentionally empty (categories come from the migration; no fake participants).
- CI `.github/workflows/ci.yml`: `npm ci` → lint → typecheck → unit → build, no secrets.
- `package.json`: `lint` script added (aliases `tsc --noEmit`; see 1A-006).
- Docs: Netlify replaces Vercel in `ARCHITECTURE.md`/`SECURITY.md`; `DECISIONS.md` §1B records 1A decisions; `AGENTS.md` commands/status updated; `README.md` rewritten.

## Secret findings (Task 1) — action needed by owner

- Tracked until 1A: `supabase/.temp/start-secrets/supabase_edge_runtime_focusleague/env/docker.env` (added in commit `657f5f1`, pushed to GitHub) plus `supabase/.temp/cli-latest`. **History was not rewritten**, so the values remain in git history on the remote.
- Classification (values never printed): the file is local Supabase CLI output. `SUPABASE_URL` is a 16-char Docker-internal address (Kong on the local network), not a `*.supabase.co` hosted URL, and the DB URL is likewise local. Keys present: anon/publishable, service-role, internal secret + JWT secret, JWKS, DB URL.
- Therefore: these look like **local-stack generated credentials**, not production keys — *provided they were never reused* in Netlify/Supabase-hosted env settings. I cannot verify Netlify env values from here.
- Owner verification (Phase 1B gate, no rotation done in 1A): compare (in the dashboards, not in chat/logs) the hosted `SUPABASE_SECRET_KEY`/JWT secret against the local ones. If any match, rotate immediately and treat as exposed (the file is in public repo history). If they differ, the exposed material only ever validated against a local stack that no longer matters — still, rewriting history or rotating the local stack keys is optional. Decide explicitly; do not assume.
- Nothing in `src/`, migrations, or docs contains real credential values (verified by tracked-file scan, filenames only).

## Migration problem (Task 2) — confirmed, NOT fixed in 1A

Order in `supabase/migrations/` (7 files):

1. `20261209214253_focus_sessions.sql` — grants to `app_competition` (line 3) and creates tables `references public.participants(id)` (lines 25/48/58).
2. `20261209215135_focus_session_guardrails.sql` — `set role app_competition`.
3. `20261209224030_optional_session_intent.sql` — `set role app_competition`.
4. `20261210000000_identity.sql` — **creates** roles `app_identity`/`app_competition` (lines 8/11) and `public.participants` (line 33).

So on a fresh database the first migration must fail (role does not exist; referenced table does not exist). Any environment where it "worked" had pre-existing roles/tables or drifted from these files. `supabase/config.jsonc` also enabled seeding from a missing `./seed.sql` (now present, intentionally empty).

### Repair proposal for Phase 1B (needs approval — do not apply yet)

Fresh environments (no data):

- Squash/repair into one ordered baseline applied **before** any remote use: create `app_identity`/`app_competition` + `participants` first, then categories/sessions/scoring, then guardrail/intent deltas folded in. Verify with a clean local `supabase db reset` (CLI ≥ the version that generated the lockfile state) plus the integration test matrix in AGENTS.md §5.

Existing remote environment (has data — different procedure):

- **Never** edit already-applied migration files and never `db reset --linked`.
- First inventory the remote schema (`supabase db diff` against a shadow/branch, or dump `pg_catalog`) and reconcile against the seven files; the remote may already contain objects the files cannot recreate.
- Then ship **one new forward migration** that creates anything missing (`create role if not exists` guards, `create table if not exists` for `participants`, grants) idempotently, so both a repaired remote and a fresh DB converge.
- Back up first (PITR/snapshot), test on a Supabase branch/preview project, and only then apply to production with the owner present.

## Manual Netlify configuration (owner, before next deploy)

1. Environment variables (Production context): all five from `.env.example`, using the **hosted** Supabase project's values — confirm `SUPABASE_SECRET_KEY` there is not the local-stack value from git history (above).
2. Ensure the Netlify Next.js runtime plugin (`@netlify/plugin-nextjs`) is enabled for the site; `netlify.toml` sets build/publish/headers but does not declare the plugin. If Netlify prompts about a duplicate plugin from UI settings, keep exactly one.
3. Deploy once with headers live; check `/` still loads (report-only CSP cannot break it, but verify), then review browser-console CSP reports before any enforcement proposal.
4. Supabase dashboard: confirm Auth → Providers → Anonymous is enabled on the hosted project, and redirect/site URLs match the Netlify domain.

## Approvals needed for Phase 1B

1. Migration repair approach (fresh squash vs forward-fix for remote) + permission to inventory the remote schema and back it up. No `db reset` on anything with data.
2. Credential decision: verify hosted keys differ from the exposed local ones; rotate only if they match (or if the owner prefers belt-and-braces). Separate decision on rewriting public git history (force-push) — not done in 1A.
3. ESLint adoption (`eslint` + `eslint-config-next` devDependencies) to replace the `tsc` lint alias, or accept the alias.
4. CSP enforcement path: nonce for the inline theme-init script + a reporting endpoint (no third-party processor without approval).
5. Confirm `noindex` on `/rules` (currently inherited from the `(app)` layout) is acceptable for launch, or move it to a public layout later.

---

## Phase 1B findings, inventory and repair design (2026-12-11)

Baseline preserved: 1A's 22 files remain staged on top of HEAD `41a1b7d`; nothing unstaged at 1B start. **No remote database was touched in 1B.** Facts below are verified from SQL/source or a fresh local DB; anything about the remote is explicitly unknown until the owner runs the inventory.

### Migration dependency map (verified from the SQL)

- `...214253_focus_sessions` needs, before its line 3: role `app_competition`, and before its FKs: `public.participants` and `public.categories` (own file). It also grants to `app_competition`/`service_role` and transfers function ownership to `app_competition`, which needs `session_user` membership + CREATE on schema `public`.
- `...215135_guardrails` and `...224030_optional_intent` execute `set role app_competition` immediately (role must exist and `session_user` must be a member); their PL/pgSQL bodies referencing `participants` are only resolved at runtime.
- `...000000_identity` is where both roles, the membership grants, and `participants` were originally created — four files too late. Inside that file everything is correctly ordered (no later `ALTER TABLE participants` adds columns; only RLS enable/force + grants, which work on a pre-created table; `create table if not exists` makes its copy a no-op).
- `...000100_browser_bound` needs `audit_events_id_seq` + `app_identity` (both from identity) ✓. `...000200` needs `participants` + `app_competition` ✓. `...000300` needs `focus_sessions`, the old 2-arg `end_focus_session`, and `set role app_competition` ✓.
- **Conclusion:** the only ordering defects are those four prerequisites. There are no other cross-file order problems.

### Repair design (implemented locally, remote application gated)

One new first migration, `supabase/migrations/20261209000000_prerequisites.sql`: creates both roles `if not exists` (exact `nologin bypassrls` attrs), both `session_user` membership grants, `usage,create on schema public` to both owners, and `public.participants` verbatim (incl. `participants_status_idx`). Rerunning it on the existing remote is a no-op; the seven applied migrations are untouched (no squash, no reorder, no edits). Verified locally 2026-12-11: `npx supabase db reset` applies 8/8 in order (incl. empty seed); both roles `NOLOGIN/BYPASSRLS`; RLS on+forced on all 10 public tables; `anon`/`authenticated` have no INSERT on `focus_sessions`/`participants` and cannot execute `start_focus_session` (service_role can); direct `set role anon/authenticated` inserts are denied; function owners are the definer roles; no duplicate functions.

Remote execution order (after approvals below — not yet done):
1. Owner inventory (below) + verified backup. 2. Test on a Supabase branch/preview project: `npx supabase db push --linked` should apply **only** `20261209000000_prerequisites`; confirm with `supabase migration list --linked` before/after. 3. Production: same single push, then the verification queries, then an app smoke test (enter → start → end ≥30 min on a throwaway participant). Contingency: if the CLI refuses to apply an out-of-order pending migration remotely, run the bootstrap SQL once in the dashboard SQL editor (idempotent), then `db push` — it re-runs as a no-op and records history. Rollback: never drop the bootstrap objects (FKs may depend on them); fix forward only. If inventory shows a drifted `participants`, this migration skips it by design — stop and reconcile drift first.

### Remote inventory — owner-run, read-only (do not skip)

```
npx supabase migration list --linked
npx supabase db dump --linked --schema public -f /tmp/fl-schema.sql   # schema export only; do not commit
```
Dashboard SQL editor (read-only SELECTs): migration history `select version,name from supabase_migrations.schema_migrations order by version;` · `participants` shape via `information_schema.columns where table_schema='public' and table_name='participants'` · role attrs/membership `pg_roles`, `pg_auth_members` for `app_identity`/`app_competition` · RLS flags `pg_class.relrowsecurity/relforcerowsecurity` · `pg_policies` · function owners `pg_proc` · `information_schema.role_table_grants` for `anon`/`authenticated`/`service_role`. Compare against the dependency map above; record any drift before proceeding.

### Backup before any write — owner-run

Create a manual backup (dashboard Database → Backups, or PITR if enabled) **and** `npx supabase db dump --linked -f ~/fl-backup-YYYYMMDD.sql` stored outside the repo. Verify: restore the dump into a throwaway local Supabase (`db reset`, then `psql < dump`) and match row counts for `participants`, `auth_identities`, `focus_sessions`, `score_awards` against pre-backup counts. No production write until the restore test passes.

### Credential exposure — owner verification checklist

Do not paste secrets into chat, issues, or logs. Compare by fingerprint: run a local script that reads values from `docker.env` and from hosted env vars you export in your own terminal, printing only MATCH/DIFFER per key (service-role/secret, publishable/anon, JWT secret, DB password inside the DB URL, internal keys). Rotate **iff a match**: JWT secret (invalidates sessions) → service-role + publishable keys → DB password → update Netlify/local env → redeploy. History recommendation: if all differ (proven local-only), do **not** rewrite history — force-push churn breaks collaborators/clones/PRs and GitHub retains unreachable objects for a window anyway. If any hosted key matches, rotate first; rewriting history afterwards is optional defense-in-depth and needs explicit approval + collaborator notice.

### Stage 5 verdicts

- **ESLint: deferred** (DECISIONS 1B-002). Trial install failed peer resolution: `eslint-config-next@16.5.1` wants `typescript <6.1.0`; project is on TS 7. `lint` remains the `tsc` alias; `typecheck` stays separate. Do not downgrade TS or use `--legacy-peer-deps` for lint.
- **CSP: stay report-only** (1B-003). Practical path = middleware-generated nonce → response header → root layout applies it to the theme script (routes are already dynamic via cookies in the root layout); the constant theme script is also hashable, but Next inline scripts need the nonce. Enforce only after a real-browser check (Stage 6) — not done in 1B.
- **`/rules`: indexable** (1B-004). Static, no participant data; page metadata now overrides the `(app)` `noindex`. Everything else private stays `noindex`.
- **CI: no change needed.** Node 20 matches Netlify; `npm ci` + lint/typecheck/unit/build; build verified secret-free locally. CI itself first runs when this branch/staged change is pushed (owner action).
- **Netlify: no config change.** Publish `.next` relies on the Next runtime plugin; declaring it in `netlify.toml` risks duplicating a UI-enabled plugin. Owner: confirm exactly one plugin enabled (above).

### Approvals still required

Remote inventory + backup/restore verification → branch test → production bootstrap push; credential comparison outcome (rotate iff match; history rewrite separately); CSP enforcement after browser verification; ESLint when TS-7-compatible config exists.

---

## Phase 1B.2 — remote inventory & backup: owner packet (2026-12-11)

**Agent-side status (verified, booleans only):** this environment is **not linked** to any hosted project (no project-ref, no access token in env), and the root `.env.local` points at **localhost** with keys byte-identical to the local stack's internal demo keys. Therefore the hosted database's state is **UNKNOWN** — nothing below was run remotely by the agent, and no compatibility verdict is possible until the owner runs this packet and pastes back only the safe outputs listed at the end. Never paste secret values into chat, issues, or logs.

### Step A — link and migration history (owner terminal, in this repo)

```
npx supabase link --project-ref <ref-from-dashboard-URL>
npx supabase migration list --linked
```
Record the LOCAL vs REMOTE columns. Expected healthy case: remote shows the 7 original versions applied, `20261209000000` absent.

### Step B — inventory SQL (dashboard SQL editor, SELECT-only)

Run and keep results: (1) `select version,name from supabase_migrations.schema_migrations order by version;` (2) `participants` columns from `information_schema.columns` (compare to the 11 columns in `20261209000000_prerequisites.sql`); (3) `pg_roles` attrs + `pg_auth_members` for `app_identity`/`app_competition`; (4) RLS flags via `pg_class.relrowsecurity/relforcerowsecurity` for all public tables; (5) `pg_policies`; (6) function owners from `pg_proc` joined to `pg_roles`; (7) `information_schema.role_table_grants` filtered to `anon`/`authenticated`/`service_role`; (8) row counts: `select (select count(*) from public.participants) participants, (select count(*) from public.auth_identities) auth_identities, (select count(*) from public.focus_sessions) sessions, (select count(*) from public.score_awards) awards;`

### Step C — credential fingerprint comparison (owner terminal only)

Copy each hosted value from the Supabase dashboard (Settings → API; JWT secret; Database password) and from Netlify env settings into **your own terminal environment variables** (do not commit, do not paste into chat), then run:

```python
import os
d = {}
for l in open("supabase/.temp/start-secrets/supabase_edge_runtime_focusleague/env/docker.env"):
    if "=" in l:
        k, v = l.rstrip("\n").split("=", 1); d[k] = v
pairs = [
  ("secret_key", os.environ.get("HOSTED_SECRET"), [d.get("SUPABASE_SERVICE_ROLE_KEY"), d.get("SUPABASE_INTERNAL_SECRET_KEY")]),
  ("publishable_key", os.environ.get("HOSTED_PUBLISHABLE"), [d.get("SUPABASE_ANON_KEY"), d.get("SUPABASE_INTERNAL_PUBLISHABLE_KEY")]),
  ("jwt_secret", os.environ.get("HOSTED_JWT_SECRET"), [d.get("SUPABASE_INTERNAL_JWT_SECRET")]),
]
for name, hosted, candidates in pairs:
    print(name, "MATCH" if hosted and hosted in candidates else "DIFFER")
# DB password: compare os.environ["HOSTED_DB_PASSWORD"] against the password in d["SUPABASE_DB_URL"] similarly (boolean only).
```
Paste back only the `name MATCH/DIFFER` lines. Any MATCH → rotate that credential (order in 1B section above) before any migration.

### Step D — backup + restore verification (owner)

1. Dashboard → Database → Backups: create a manual backup / note the PITR point and timestamp (plan-dependent; record which). CLI alternative: `npx supabase db dump --linked -f ~/fl-backup-full.sql` stored **outside** the repo (check `npx supabase db dump --help` for schema/data flags on CLI 3.5.0).
2. Restore-test in isolation: copy this repo to `/tmp/fl-restore-test`, stop the canonical local stack, then in the copy `npx supabase db reset` followed by `docker exec -i supabase_db_focusleague psql -U postgres -d postgres < ~/fl-backup-full.sql`. Grant/role statements may warn — acceptable only if Step B(8) counts on the restored DB **exactly match** the remote counts.
3. A backup counts as verified only when the restore completes and counts match. Record: backup timestamp/point, dump file size, restore result, matched counts.

### Step E — paste back to the agent (safe outputs only)

Migration-list output · Step B results (1)–(8) · Step C MATCH/DIFFER lines · backup point + restore/count verification. Then: compatibility verdict (applied/missing/out-of-order/drift vs the 8-file chain), any conflicts, and a stop-for-approval request before the Supabase-branch test. **No production push happens in 1B.2.**

---

## Shared leaderboard & scoring reliability (2026-12-12)

No hosted Supabase changes, no deploy, no migration edits. Scoring formula, recovery behaviour and DB contracts are untouched.

- **Leaderboard** was already reading shared `score_awards` through the service-role client and aggregating in the app. This milestone hardened the edges rather than rebuilding it: verified all-time/week/today and category scopes against two independent local participants, plus the empty scope (no rows invented).
- **No silent local fallback for members:** `FocusSessionPanel` no longer converts a failed server start into a private browser session. Signed-in users see the error and no timer starts; the private timer remains signed-out-only. Local timer state is also no longer mixed into a signed-in view.
- **Honest errors:** unconfigured deployment banner on `/`, missing-config explanation on `/leaderboard`, load-failure copy that states sessions are safe, and distinct "not configured" vs "service unreachable" start messages. Missing config is logged once per process with variable names only.
- **Outage ≠ signed-out:** `getCurrentParticipantState()` distinguishes participant / signed-out / unavailable; auth network and 5xx failures map to unavailable (see `src/lib/supabase/authError.ts` + unit test). Focus pauses without a start button, Board/Stats show connection errors, and Settings/shell state the league is unreachable. Verified by stopping local Supabase: a fresh render offered no timer, and a stale page's Start returned "timer was not started and nothing was recorded"; restarting the DB restored the board and identity.
- **States:** added `loading.tsx` skeletons for `/leaderboard` and `/stats`; existing empty/error states re-verified.
- **Integrity verified locally** (rolled-back transaction, no data created): repeated `end_focus_session` returns the same result and leaves one `score_awards` row; a different participant gets `SESSION_NOT_FOUND`; start is idempotent via `client_request_id` and returns the active session. A real end-to-end session from the UI recorded one `too_short` row, no award.
- **Credited time:** the board now shows points + total credited focus time per participant. Both are summed server-side from the same `score_awards` rows under the same period/scope, so they cannot diverge; `duration_minutes` already carries the 180-minute per-session cap, while the daily cap limits points only. Points remain the ranking key. Formatted `42h 30m`; all-time 80/1h and 70/1h, week 70/1h and 40/30m, today 40/30m all matched direct SQL sums. Aggregation/format/consistency unit tests added.
- **Gates:** `typecheck`, 29 unit tests, production build; signed-out and unconfigured states smoke-tested on the production server.

Still owner-gated (unchanged): hosted inventory/backup per §1B.2 → branch test → forward migration push → real hosted two-participant check. Production will keep showing the honest signed-out/unconfigured states until hosted env + data exist.

---

## AFTERSCHOOL.EXE sixth theme (2026-12-12)

- **What:** sixth theme `afterschool` (AFTERSCHOOL.EXE) across registry, pre-paint script, picker, home shortcut, copy. Tokens in `src/styles/themes/afterschool.css`; dark values in `modes.css`; scoped bevel/title-bar/board rules at the end of `globals.css`. Fonts Silkscreen (display) + VT323 (timer/mono) via `next/font/google` — build fetches them; if a future build environment is offline, the build will fail loudly rather than silently substitute.
- **DB:** new forward migration `20261212000000_afterschool_theme.sql` (constraint + both creation RPCs). Applied locally with `supabase migration up`; verified a real entry stores `theme_id='afterschool'` and the constraint accepts direct inserts (rolled back). **Hosted is untouched**: push it only after the §1B.2 inventory/backup packet. Until then, on the hosted site the theme can be previewed/applied locally, but "Enter the league" with it selected returns the existing honest entry error (INVALID_THEME server-side) — no silent fallback to another theme was added.
- **Verified:** typecheck, 31 unit tests (incl. registry), production builds (nested + root), light/dark screenshots of Focus (idle + running), Leaderboard, Stats, Settings, Enter; 320px widths exact on all five pages; no console errors. Contrast by script: all text pairs ≥4.5:1 in both modes (ink 8.3:1 light / 14.5:1 dark on canvas).
- **Skipped:** pixel mascot (optional in the brief) — scenery is CSS pixel grid + stepped bands only. Silkscreen stat numerals render small; acceptable pixel character, values remain text for assistive tech.

---

## Performance pass (2026-12-12)

Measured fixes only: (1) font preloads 209 files/6.3MB → 0 preload links, browser fetches only the active theme's fonts (5 files, ~11KB first load); (2) `getCurrentParticipantState` memoised with React `cache()` (layout+page no longer double-resolve auth per render); warm local TTFB leaderboard ~111→61–73ms, stats ~76→55ms; (3) timer tick isolated in `LiveTimer` so the panel stops re-rendering per second. Entry RPC chain and leaderboard aggregation unchanged (sequential by necessity / documented shortcut). Middleware `getUser` refresh retained.
