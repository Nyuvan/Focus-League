# Focus League

Deployment: https://focus-league.netlify.app (Netlify — see `netlify.toml`).

Anonymous focus league: server-timed focus sessions, transparent scoring, five themes. Product and engineering rules live in `docs/` and `AGENTS.md`; current state and next steps are in `HANDOFF.md` / `TASKS.md`.

## Develop

Requires Node 20+. npm is the package manager (`package-lock.json` is committed).

```bash
npm ci
cp .env.example .env.local   # then fill in real values locally; never commit them
npm run dev
```

Quality gates (also run in CI, `.github/workflows/ci.yml`):

```bash
npm run lint        # currently aliases `tsc --noEmit` — no ESLint dependency yet
npm run typecheck
npm run test:unit
npm run build
```

There are no integration/E2E/a11y test scripts yet.

## Environment variables

See `.env.example` for the annotated list. Summary:

| Variable | Visible to browser? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable (anon) key |
| `SUPABASE_SECRET_KEY` | **No — server-only** | Service-role secret; bypasses RLS. Never expose or commit |
| `RECOVERY_CODE_PEPPER` | **No — server-only** | Identity/recovery pepper, at least 32 characters |
| `RATE_LIMIT_PEPPER` | **No — server-only** | Optional; falls back to `RECOVERY_CODE_PEPPER` |

If Supabase variables are missing, preview builds render signed-out by design, but production logs the missing variable **names** once per process (`[config] Supabase is not configured; missing: ...`) so misconfiguration is distinguishable from a signed-out visitor. Entry fails closed with "Identity is not configured in this environment yet."

## Database — known issue, read before resetting anything

The committed migrations **cannot be applied to a fresh database**: `20261209214253_focus_sessions.sql` grants to `app_competition` and references `public.participants`, but both are only created later in `20261210000000_identity.sql`. `supabase/seed.sql` is intentionally empty (categories are inserted by migration). The repair proposal (fresh vs existing environments) and the approvals it needs are in `HANDOFF.md`. Do not run `supabase db reset` against any environment with data you care about until Phase 1B.

## Deployment (Netlify)

Build command, publish directory, Node version, and security headers (including report-only CSP) are versioned in `netlify.toml`. Environment variables and the Next.js runtime plugin are manual Netlify settings — checklist in `HANDOFF.md`.
