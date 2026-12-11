# Focus League — Architecture

**Status:** Task 01 deliverable. Pre-implementation.
**Architecture style:** Modular monolith.
**Deployment target:** Netlify (Next.js) + Supabase (PostgreSQL/Auth).
**Rule:** No source code, migrations, or packages are created by this document. It defines the shape implementation must follow.

---

## 1. Architecture summary

Focus League is a single deployable web application with clear internal modules. One Next.js application serves marketing pages, the authenticated app, and versioned HTTP endpoints. One Supabase project provides PostgreSQL, anonymous auth, and Row Level Security. Netlify hosts the application. There are no microservices, queues, Redis instances, or AI services in the MVP.

```text
Browser
  │  HTTPS, httpOnly cookies
  ▼
Netlify edge / Next.js server
  ├── App Router pages (RSC) ── reads
  ├── Route handlers /api/v1 ── writes + reads
  ├── Server Actions ────────── form transports
  ├── Theme CSS + static assets
  └── Server-only Supabase client
          │  PostgREST / RPC over TLS
          ▼
Supabase
  ├── Auth (anonymous users, JWT, cookies)
  ├── PostgreSQL
  │    ├── RLS on all participant data
  │    ├── SECURITY DEFINER functions for lifecycle + scoring
  │    └── indexes + aggregates for leaderboards
  └── Backups, logs, alerts
```

### Why a modular monolith

- The domain is one bounded context: anonymous participants, focus sessions, scoring, and leaderboards.
- Session finalisation and scoring need a transaction; a monolith with PostgreSQL transactions is simpler and safer than distributed sagas.
- The expected MVP scale does not justify independent services.
- A single deployment keeps auth, cookies, CSP, and theme rendering coherent.
- Module boundaries are enforced in code and tests, so a future extraction (for example a leaderboard read service) remains possible if measurements demand it.

---

## 2. Technology stack

### Confirmed direction

| Layer | Choice | Status | Justification |
|---|---|---|---|
| Framework | Next.js (App Router) | CONFIRMED | Server rendering, route handlers, server actions, Netlify integration, one deployable. |
| Language | TypeScript (strict) | CONFIRMED | Type safety across domain, API, and database-generated types. |
| Styling | Tailwind CSS | CONFIRMED | Token-driven utility layer; paired with CSS custom properties for themes. |
| Database | Supabase PostgreSQL | CONFIRMED | Relational integrity, transactions, RLS, managed backups. |
| Auth | Supabase Anonymous Auth | CONFIRMED | Passwordless anonymous identities without collecting PII. |
| Hosting | Netlify | CONFIRMED | Next.js-native deployment, previews, environment secrets. |
| Unit/integration tests | Vitest | CONFIRMED | Fast TypeScript tests; works with local Supabase. |
| End-to-end tests | Playwright | CONFIRMED | Browser journeys, accessibility checks, theme screenshots. |
| Validation | Zod | CONFIRMED | Shared boundary schemas and typed env validation. |

### Supporting libraries (proposed, not confirmed)

Keep this list small. Every addition needs a named requirement.

| Library | Purpose | Why not build it |
|---|---|---|
| `@supabase/supabase-js` | Database, auth, RPC | Official client; typed with generated schema. |
| `@supabase/ssr` | Cookie-based auth in Next.js | Correct SSR cookie handling; avoids hand-rolled session plumbing. |
| `next/font` | Self-hosted fonts at build time | Removes runtime Google Fonts requests and privacy leaks. |
| `clsx` or a tiny class helper | Conditional class names | Optional; a local helper is enough. |
| `@axe-core/playwright` | Automated accessibility checks | Mature rule set; complements manual testing. |
| `pg` or `postgres` (test-only) | Direct SQL in integration tests | Needed to assert RLS and constraints; not used in the app runtime. |

**Deliberately not included in the MVP:**

- Prisma, Drizzle, or another ORM. Supabase's generated types plus SQL RPCs are sufficient and keep the data path transparent.
- A client state library (Redux, Zustand, Jotai). React state and server data are enough.
- A component library that imposes its own visual language. Components are built on the token contract.
- Redis, queues, Kafka, or a separate worker. Postgres and Netlify functions cover MVP needs.
- AI APIs, embeddings, or recommendation services.
- Third-party analytics, session replay, or ad pixels.
- Sentry or another error tracker until the privacy and scrubbing policy is approved. Netlify/Supabase logs cover the first milestone.

### Version policy

- Pin exact versions in the lockfile.
- Use the current stable Next.js and Tailwind major versions at implementation time; verify APIs with Context7 before coding.
- Supabase client and SSR package versions must match the project's auth cookie behaviour.
- Do not upgrade a major version during a feature branch; isolate upgrades and run the full suite.

---

## 3. System responsibilities

### 3.1 Browser

- Renders the interface, including the theme.
- Displays server-derived time. It may compute an interpolated display between server syncs, but never decides duration or score.
- Starts, heartbeats, ends, cancels, theme choices, alias changes, and recovery flows. The current timer flow collects no task intent.
- Holds the Supabase auth cookie (httpOnly where possible) and a local theme preference before entry.
- Does not hold the service-role key, scoring policy authority, or any secret.

### 3.2 Next.js server

- Authenticates every app request with Supabase `getUser()` (not `getSession()` for authorization).
- Resolves the Participant from `auth.uid()` via the database mapping.
- Validates inputs with Zod.
- Calls application services and database RPCs.
- Renders server components with private data; never leaks another Participant's rows.
- Applies security headers and CSP.
- Serves public pages and the app shell.
- Hosts route handlers for the versioned API.
- Runs no long-lived background work. Lazy expiry and on-demand aggregation replace cron in the MVP.

### 3.3 Supabase Auth

- Creates anonymous users.
- Issues and refreshes JWTs and cookies through the SSR client.
- Enforces its built-in auth rate limits.
- Provides `auth.uid()` to RLS.
- Does not own Participant data. Anonymous auth users are disposable identities; Participants are the durable domain identity.

### 3.4 PostgreSQL

- Stores Participants, mappings, sessions, awards, aggregates, rate limits, and audit events.
- Enforces RLS on every table.
- Owns the authoritative clock (`clock_timestamp()` / `now()`).
- Owns lifecycle transitions and scoring in `SECURITY DEFINER` functions so concurrency and cap enforcement are transactional.
- Stores scoring policy versions.
- Provides indexed leaderboard queries.

### 3.5 Netlify

- Builds and deploys the Next.js app.
- Injects environment variables per environment.
- Provides preview deployments with separate Supabase projects or schemas.
- Terminates TLS and supplies request metadata.
- Does not run a database. No persistent local filesystem assumptions.

---

## 4. Module boundaries

```text
src/modules/
  identity/       Participant, alias, auth mapping, recovery
  focus/          Focus Session lifecycle
  scoring/        Policy, formula, awards, caps
  leaderboard/    Periods, aggregation, rank, projections
  profile/        Private statistics, preferences, deletion
  theming/        Theme registry, tokens, resolution, persistence
  operations/     Audit, rate limits, health, admin actions
```

Each module is a deep module: a small public interface, a large implementation, and a clean seam. Internal structure:

```text
modules/<name>/
  domain/          Pure TypeScript: entities, value objects, rules, errors
  application/     Use cases; orchestrates domain + ports
  infrastructure/  Supabase adapters, RPC clients, server-only code
  ui/              Module-specific React components (server or client)
  index.ts         The module's public interface; nothing else is imported across modules
```

### Dependency direction

```text
app/  ─────────────►  modules/*/ui  ─────►  modules/*/application  ─────►  modules/*/domain
  │                        │                        │
  │                        └──────► shared/ui       └──────► shared/domain (tiny)
  │
  └──────► modules/*/application (server actions)

infrastructure ─────► application ports (implements)
domain ─────────────► nothing external
```

Rules:

1. `domain` imports no framework, no Supabase client, no React, no `next/*`, and no environment variables.
2. `application` may import its own `domain`, shared domain types, and port interfaces. It does not import `infrastructure` or `ui`.
3. `infrastructure` implements ports and may import Supabase/server-only libraries. It is marked `server-only`.
4. `ui` may import application read models and call server actions/API clients. It must not import infrastructure.
5. Cross-module calls go through the other module's `index.ts` or a domain event/read model. No reaching into another module's `domain` internals.
6. `app/` is a thin transport and composition layer. No business rules in route files.
7. Shared UI primitives live in `src/components/ui`; they are presentation-only and have no domain knowledge.
8. Shared utilities live in `src/lib` only when they are genuinely cross-cutting (time, validation, result types, env).

### Module public interfaces (target shape)

```ts
// identity
enterLeague(input: EnterLeagueInput): Promise<EnterLeagueResult>
recoverParticipant(input: RecoverInput): Promise<RecoverResult>
rotateRecoveryCode(participantId: ParticipantId): Promise<RecoveryCode>
changeAlias(participantId: ParticipantId, alias: string): Promise<Alias>
deleteParticipant(participantId: ParticipantId): Promise<void>

// focus
startSession(input: StartSessionInput): Promise<SessionView>
heartbeatSession(input: HeartbeatInput): Promise<SessionView>
endSession(input: EndSessionInput): Promise<SessionResult>
cancelSession(input: CancelInput): Promise<SessionResult>
getActiveSession(participantId: ParticipantId): Promise<SessionView | null>
listSessions(participantId: ParticipantId, cursor?: string): Promise<SessionPage>

// scoring
getActivePolicy(): Promise<ScoringPolicy>
calculateRawPoints(policy: ScoringPolicy, durationSeconds: number): Points
awardForSession(sessionId: SessionId): Promise<ScoreAward> // called inside the transaction

// leaderboard
getLeaderboard(input: LeaderboardQuery): Promise<LeaderboardPage>
getParticipantPosition(participantId, period, scope): Promise<Position | null>

// profile
getPrivateStats(participantId, range): Promise<PrivateStats>
updatePreferences(participantId, preferences): Promise<Preferences>

// theming
listThemes(): ThemeSummary[]
resolveTheme(id: string | null): Theme
persistTheme(participantId, themeId): Promise<void>
```

These are interfaces, not a claim about exact function signatures. They show the expected depth: callers should not know about SQL, Supabase, or RLS.

### Deep-module decisions

- **Session lifecycle** hides start/end/expiry/scoring/idempotency behind four use cases. Callers never touch status transitions directly.
- **Scoring** is a pure policy plus one transactional award operation. The formula is testable without a database; the cap is enforced in SQL under a lock.
- **Identity recovery** hides code format, hashing, rate limits, auth rebinding, and audit behind `recoverParticipant`.
- **Theming** hides the registry, CSS loading, persistence, and fallback behind `resolveTheme` / `persistTheme`.
- **Leaderboard** hides period math, aggregation, rank, ties, and projection shape behind `getLeaderboard`.

Do not create a seam unless two adapters are justified. For example, a `Clock` port is justified because tests need a fixed clock and production uses the database clock; a `LeaderboardRepository` port is justified because tests can use an in-memory adapter and production uses Supabase.

---

## 5. Project structure

```text
focusleague/
├── AGENTS.md
├── docs/
│   ├── PRODUCT.md
│   ├── DOMAIN.md
│   ├── ARCHITECTURE.md
│   ├── SECURITY.md
│   ├── DESIGN.md
│   ├── DECISIONS.md
│   └── (future) adr/
├── public/
│   ├── icons/
│   ├── og/
│   └── themes/           # original, licensed theme artwork only
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                  # marketing landing
│   │   ├── rules/page.tsx
│   │   ├── privacy/page.tsx
│   │   ├── (auth)/
│   │   │   ├── enter/page.tsx
│   │   │   └── recover/page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx            # app shell, requires Participant
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── focus/[sessionId]/page.tsx
│   │   │   ├── leaderboard/page.tsx
│   │   │   ├── stats/page.tsx
│   │   │   ├── settings/page.tsx
│   │   │   └── appearance/page.tsx
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── identity/route.ts
│   │   │       ├── recovery/route.ts
│   │   │       ├── sessions/route.ts
│   │   │       ├── sessions/[id]/heartbeat/route.ts
│   │   │       ├── sessions/[id]/end/route.ts
│   │   │       ├── sessions/[id]/cancel/route.ts
│   │   │       ├── leaderboard/route.ts
│   │   │       ├── stats/route.ts
│   │   │       ├── profile/route.ts
│   │   │       └── health/route.ts
│   │   ├── not-found.tsx
│   │   ├── error.tsx
│   │   └── global-error.tsx
│   ├── modules/
│   │   ├── identity/
│   │   ├── focus/
│   │   ├── scoring/
│   │   ├── leaderboard/
│   │   ├── profile/
│   │   ├── theming/
│   │   └── operations/
│   ├── components/
│   │   ├── ui/                       # Button, Field, Dialog, Toast, Tabs...
│   │   ├── layout/                   # AppShell, Nav, Footer, PageHeader
│   │   └── data/                     # LeaderboardTable, StatCard, EmptyState
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── server.ts
│   │   │   ├── browser.ts
│   │   │   └── admin.ts              # server-only; never imported by a client component
│   │   ├── validation/               # Zod schemas shared by API and forms
│   │   ├── time/                     # UTC periods, IANA formatting
│   │   ├── rate-limit/
│   │   ├── result.ts
│   │   └── env.ts
│   ├── styles/
│   │   ├── tokens.css                # contract + default fallbacks
│   │   ├── themes/
│   │   │   ├── nexus.css
│   │   │   ├── sketchbook.css
│   │   │   ├── forest.css
│   │   │   ├── ukiyo.css
│   │   │   └── minimal.css
│   │   ├── base.css
│   │   └── themes.css                # imports all theme blocks
│   └── middleware.ts                 # auth refresh + CSP nonce
├── supabase/
│   ├── config.toml
│   ├── migrations/                   # future; not created in Task 01
│   ├── seed.sql
│   └── tests/                        # pgTAP or SQL integration fixtures
├── e2e/
│   ├── fixtures/
│   ├── journeys/
│   └── visual/
├── tests/
│   ├── unit/
│   └── integration/
├── .env.example                      # names only, no secrets
├── next.config.ts
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── playwright.config.ts
└── README.md
```

### Route map

| Route | Access | Rendering | Purpose |
|---|---|---|---|
| `/` | Public | Static/ISR | Landing, rules summary, enter CTA |
| `/rules` | Public | Static | Full competition and scoring rules |
| `/privacy` | Public | Static | Privacy notice and data practices |
| `/enter` | Public | Dynamic | Create anonymous identity, alias, recovery code |
| `/recover` | Public | Dynamic | Recover with code |
| `/dashboard` | Participant | Dynamic, private | Active session, daily summary, next action |
| `/focus/[sessionId]` | Owner | Dynamic, private | Server-timed session view |
| `/leaderboard` | Public/participant | Dynamic, cacheable | Daily/weekly, overall/category |
| `/stats` | Owner | Dynamic, private | Private history and consistency |
| `/settings` | Owner | Dynamic, private | Alias, timezone, recovery rotation, deletion |
| `/appearance` | Owner or local | Dynamic | Theme gallery, preview, apply, restore |

Marketing pages do not create auth users. `/enter` is an explicit action.

---

## 6. Frontend architecture

### 6.1 Rendering model

- **Server Components by default.** Read private data on the server, close to the database.
- **Client Components only where interaction requires it:** timer, theme preview, dialogs, copy-to-clipboard, form enhancement, leaderboard filter controls.
- **Server Actions** for progressive-enhancement forms (theme apply, alias change, settings). They call the same application services as the API; they are not a second implementation.
- **Route Handlers** for the versioned JSON API used by client components and future clients.
- **No client-side data cache as source of truth.** React Query/SWR are not needed in the MVP; use server reads plus `router.refresh()` after mutations.
- **Optimistic UI** is limited to non-authoritative presentation (theme preview, button pending state). Never optimistically show points, ranks, or session completion.

### 6.2 Timer behaviour

1. The session page receives `started_at`, `expires_at`, `server_now`, and status from the server.
2. The client computes a display offset once and interpolates elapsed time with `performance.now()` or `Date.now()`.
3. A heartbeat every 60 seconds refreshes `server_now` and corrects drift. Heartbeats are idempotent and rate-limited.
4. The end button calls the API; while pending, it shows a non-jumping loading state. The result replaces the timer with the server's result.
5. If the tab sleeps, the next heartbeat or focus event re-syncs from the server. If expired, the UI shows the expired state; it does not pretend the session is still running.
6. The timer announces state changes (started, 5 minutes remaining, expired) through a polite live region, not every second.

### 6.3 Forms and validation

- Shared Zod schemas live in `lib/validation` and are used by the client for immediate feedback and by the server for authority.
- Client validation is a convenience; the server always re-validates.
- Field errors are associated with `aria-describedby` and `aria-invalid`.
- Submit is disabled only while a request is in flight, never at rest.
- All destructive actions require explicit confirmation; deletion requires typing the alias.

### 6.4 Theme rendering

- The active theme is applied as `data-theme="<id>"` on `<html>`.
- The active color appearance is applied as `data-mode="light|dark"` on `<html>`.
- A tiny inline script reads both persisted preferences before first paint. It sets `data-theme`, `data-mode`, and the matching `color-scheme`. The script is nonce-protected and must not contain user data.
- All five theme blocks are included in one stylesheet so switching is instant and does not require a network request. Budget: small CSS, self-hosted fonts loaded per active theme where possible.
- The server reads the theme and color-mode cookies and renders the correct `data-theme` and `data-mode` so there is no flash even with JavaScript disabled.
- Preview mode sets a temporary `data-preview-theme` on a scoped container or on `<html>` without persisting. Applying writes the cookie and, if signed in, the Participant preference.
- Invalid theme IDs fall back to `minimal` and clear the invalid value.

### 6.5 Error and empty states

- Every route has a designed empty, loading, and error state.
- Errors use stable codes, a human message, and a recovery action. No stack traces or internal IDs in the UI.
- The leaderboard empty state explains how to enter; it does not show fake participants.
- The stats empty state explains what will appear after the first qualifying session.
- The timer error state offers "return to dashboard" and "retry" without losing the server session.

---

## 7. Backend architecture

### 7.1 Request pipeline

```text
Request
  → middleware: security headers, auth cookie refresh, CSP nonce
  → route handler / server action
  → Zod parse (body, params, query)
  → auth: supabase.auth.getUser()
  → participant resolution (auth.uid → participant_id)
  → rate limit (hashed key + route)
  → application service
  → Supabase RPC or typed query
  → map domain errors to HTTP problem codes
  → response envelope + request id
```

Middleware does not perform authorization decisions beyond redirecting unauthenticated users away from app routes. Authorization is enforced again in the route/service and in RLS.

### 7.2 Authentication and session handling

- Use `@supabase/ssr` with cookie storage. Prefer httpOnly cookies; if the browser client needs to read the session, follow the library's supported pattern and document the trade-off.
- On the server, call `getUser()` to validate the JWT with Supabase. Do not trust `getSession()` alone for authorization.
- The middleware refreshes tokens on app routes and skips static assets.
- Anonymous sign-in happens only on `/enter` or recovery, never on a passive page load.
- If the auth user is missing but a Participant exists, the app shows recovery, not a new identity.
- On sign-out, clear the Supabase cookies and local participant cache. Warn that the recovery code is required to return.

### 7.3 Write path

All scoring-relevant writes go through PostgreSQL functions:

- `start_focus_session(...)`
- `heartbeat_focus_session(...)`
- `end_focus_session(...)` — finalises the session, computes the daily cumulative award, and writes the session, award, and daily score in one transaction
- `cancel_focus_session(...)`
- `ensure_participant(...)`
- `verify_recovery_code(...)`
- `create_recovery_reservation(...)`
- `redeem_recovery_code(...)`
- `rotate_recovery_code(...)`
- `change_alias(...)`
- `delete_participant(...)`
- `get_leaderboard(...)`
- `get_private_stats(...)`

Functions are owned by two definer roles: `app_identity` (identity, recovery, deletion — no access to session or score reads) and `app_competition` (sessions, scoring, leaderboard — no access to recovery tables). See `SECURITY.md` §4.4 for the role boundary and grants.

Why functions:

- Atomicity: start/end + score + cap must be one transaction.
- Concurrency: row locks and unique constraints are enforced in one place.
- RLS defence in depth: tables can be read-only to clients; functions validate ownership and inputs.
- Server authority: the client cannot write `duration_seconds`, `points_awarded`, or `status`.

The application layer still validates and maps errors. SQL is not a second business-rules layer for things that are easier and safer in TypeScript; it owns transactional invariants and the scoring formula.

### 7.4 Read path

- Private reads use the user-scoped Supabase client so RLS applies.
- Public leaderboard reads use a narrowly scoped RPC or a view that exposes only public fields. Prefer an RPC with a fixed return shape, parameter validation, and `search_path = ''`.
- Server Components can call the same query functions directly; route handlers are for client-driven JSON.
- Avoid N+1 queries. Leaderboard and stats queries aggregate in SQL.
- Use generated database types (`supabase gen types typescript`) checked into the repo once the schema exists.

### 7.5 Background work

MVP has no required background worker:

- Session expiry is lazy: evaluated on start, end, heartbeat, and read.
- Leaderboards are computed on read from indexed awards.
- Rate-limit buckets expire lazily and are cleaned opportunistically.
- If a scheduled cleanup is needed, use Supabase `pg_cron` (same database) rather than a new service. A Netlify Cron route is acceptable only if the deployment plan supports the required frequency.
- Any future job must be idempotent and safe to run twice.

### 7.6 Caching

- Private pages: `no-store`, no CDN caching.
- Public marketing/rules: static or ISR with a short revalidate.
- Public leaderboard: correctness first. MVP may compute per request; add a 15–30 second cache only after measuring. If cached, key by period + scope + category and invalidate/expire on a short TTL. Never cache a participant's private rank in a shared response.
- Theme CSS and fonts: immutable hashed assets, long cache.
- Do not use `unstable_cache` for anything containing a Participant identity unless the key includes it and the cache is request-scoped.

---

## 8. Database design

The following is a logical schema. It is not a migration. Column names are canonical; types are PostgreSQL.

### 8.1 Extensions and conventions

- `pgcrypto` for `gen_random_uuid()` if not built in.
- All timestamps are `timestamptz`, stored in UTC.
- All user-facing identifiers are UUIDs; no sequential IDs on public surfaces.
- Enumerations are `text` + `CHECK` constraints for evolvability (or Postgres enums if the team prefers; pick one and be consistent).
- Every table has `created_at`; mutable tables have `updated_at` maintained by trigger.
- `search_path = ''` on all `SECURITY DEFINER` functions; fully qualify objects.
- Revoke `EXECUTE` from `public` on all functions, then grant to the minimum role.

### 8.2 Tables

#### `participants`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `alias` | `text` | NOT NULL, 3–32 chars |
| `alias_key` | `text` | GENERATED ALWAYS AS `lower(alias)` STORED, UNIQUE |
| `theme_id` | `text` | NOT NULL default `'minimal'`, check in theme IDs |
| `timezone` | `text` | NOT NULL default `'UTC'`; validated by app |
| `status` | `text` | NOT NULL default `'active'`, check `active/suspended/deleted` |
| `alias_changed_at` | `timestamptz` | NULL |
| `recovery_code_set_at` | `timestamptz` | NULL |
| `created_at` | `timestamptz` | NOT NULL default `now()` |
| `updated_at` | `timestamptz` | NOT NULL default `now()` |
| `last_seen_at` | `timestamptz` | NULL |

Indexes: unique `alias_key`; `(status)`.

#### `auth_identities`

| Column | Type | Constraints |
|---|---|---|
| `auth_user_id` | `uuid` | PK, references `auth.users(id)` ON DELETE CASCADE |
| `participant_id` | `uuid` | NOT NULL, references `participants(id)` ON DELETE CASCADE |
| `created_at` | `timestamptz` | NOT NULL default `now()` |
| `last_seen_at` | `timestamptz` | NULL |
| `revoked_at` | `timestamptz` | NULL |

Indexes:
- Unique partial `(participant_id) WHERE revoked_at IS NULL` — one active auth identity per participant.
- `(participant_id)` for history.
- The PK ensures one participant per auth user.

Note: deleting an auth user cascades only the mapping. Application code must never delete a Participant because an anonymous auth user disappeared.

#### `recovery_credentials`

| Column | Type | Constraints |
|---|---|---|
| `participant_id` | `uuid` | PK, references `participants(id)` ON DELETE CASCADE |
| `code_lookup` | `bytea` | NOT NULL, UNIQUE |
| `secret_hash` | `bytea` | NOT NULL |
| `salt` | `bytea` | NOT NULL |
| `version` | `smallint` | NOT NULL default 1; increments on every rotation |
| `failed_attempts` | `smallint` | NOT NULL default 0 |
| `locked_until` | `timestamptz` | NULL |
| `created_at` | `timestamptz` | NOT NULL default `now()` |
| `rotated_at` | `timestamptz` | NULL |
| `used_at` | `timestamptz` | NULL |
| `redeem_started_at` | `timestamptz` | NULL; bind in progress |
| `redeem_expires_at` | `timestamptz` | NULL; 5 minutes after start |

No client grants. Access only through `SECURITY DEFINER` functions and the service role.

#### `recovery_reservations`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` (nonce identifier) |
| `participant_id` | `uuid` | NOT NULL, references participants ON DELETE CASCADE |
| `credential_version` | `smallint` | NOT NULL |
| `token_hash` | `bytea` | NOT NULL, UNIQUE (HMAC of the opaque nonce) |
| `status` | `text` | NOT NULL, check `pending/consumed/expired/cancelled` |
| `created_at` | `timestamptz` | NOT NULL default `now()` |
| `expires_at` | `timestamptz` | NOT NULL; 5 minutes |
| `consumed_at` | `timestamptz` | NULL |

Indexes: unique partial `(participant_id) WHERE status = 'pending'` — at most one outstanding reservation; `(expires_at)` for cleanup. Consumption is a single atomic `UPDATE ... WHERE status = 'pending' AND expires_at > now() RETURNING`; zero rows is a replay/expiry. No client grants; `app_identity` only.

#### `categories`

| Column | Type | Constraints |
|---|---|---|
| `id` | `text` | PK (`cp-dsa`, `open-source`, `ai-ml`, `speaking`) |
| `name` | `text` | NOT NULL |
| `description` | `text` | NOT NULL |
| `examples` | `text[]` | NOT NULL default `{}` |
| `exclusions` | `text[]` | NOT NULL default `{}` |
| `sort_order` | `smallint` | NOT NULL |
| `active` | `boolean` | NOT NULL default true |
| `created_at` | `timestamptz` | NOT NULL default `now()` |

Public `SELECT` allowed for active categories; writes service-only.

#### `focus_sessions`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `participant_id` | `uuid` | NOT NULL, references participants ON DELETE CASCADE |
| `category_id` | `text` | NOT NULL, references categories |
| `intent` | `text` | NULLABLE private session log, max 1000 chars; saved when session ends and returned only in private history |
| `status` | `text` | NOT NULL, check `active/completed/too_short/cancelled/expired/voided` |
| `started_at` | `timestamptz` | NOT NULL default `clock_timestamp()` |
| `ended_at` | `timestamptz` | NULL |
| `expires_at` | `timestamptz` | NOT NULL |
| `duration_seconds` | `integer` | NULL, check `>= 0` |
| `points_awarded` | `integer` | NOT NULL default 0, check `>= 0` |
| `scoring_version` | `integer` | NULL until completed; set at finalisation to the policy active at `ended_at` |
| `cap_applied` | `boolean` | NOT NULL default false |
| `anomaly_flags` | `text[]` | NOT NULL default `{}` |
| `client_request_id` | `uuid` | NOT NULL |
| `last_heartbeat_at` | `timestamptz` | NULL |
| `created_at` | `timestamptz` | NOT NULL default `now()` |
| `updated_at` | `timestamptz` | NOT NULL default `now()` |

Constraints and indexes:
- `UNIQUE (participant_id, client_request_id)` for start idempotency.
- Partial `UNIQUE (participant_id) WHERE status = 'active'` for one active session.
- `CHECK (ended_at IS NULL OR ended_at >= started_at)`.
- `CHECK (status <> 'completed' OR (ended_at IS NOT NULL AND duration_seconds IS NOT NULL))`.
- Index `(participant_id, started_at DESC)` for history.
- Index `(status, expires_at)` for lazy expiry.
- Index `(participant_id, status)` for active lookup.
- No index on `intent`; never search it publicly.

#### `focus_session_events`

| Column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | GENERATED ALWAYS AS IDENTITY, PK |
| `session_id` | `uuid` | NOT NULL, references focus_sessions ON DELETE CASCADE |
| `participant_id` | `uuid` | NOT NULL, references participants ON DELETE CASCADE |
| `event_type` | `text` | NOT NULL, check known types |
| `occurred_at` | `timestamptz` | NOT NULL default `now()` |
| `metadata` | `jsonb` | NOT NULL default `'{}'` |

Index `(session_id, occurred_at)`, `(participant_id, occurred_at DESC)`. Metadata must never include private session log text or secrets.

#### `score_awards`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `session_id` | `uuid` | NOT NULL, UNIQUE, references focus_sessions ON DELETE CASCADE |
| `participant_id` | `uuid` | NOT NULL, references participants ON DELETE CASCADE |
| `category_id` | `text` | NOT NULL, references categories |
| `score_date` | `date` | NOT NULL (UTC date of `ended_at`) |
| `points` | `integer` | NOT NULL, check `>= 0` |
| `raw_points` | `integer` | NOT NULL, check `>= 0` |
| `minutes` | `integer` | NOT NULL, check `>= 0` |
| `scoring_version` | `integer` | NOT NULL; policy active at the session's `ended_at` |
| `bonus_points` | `integer` | NOT NULL default 0; the once-daily 10, if applied |
| `cap_applied` | `boolean` | NOT NULL default false |
| `voided_at` | `timestamptz` | NULL; excluded from aggregates and cap accounting |
| `void_reason` | `text` | NULL |
| `created_at` | `timestamptz` | NOT NULL default `now()` |

Indexes:
- `(score_date, participant_id) WHERE voided_at IS NULL` for daily aggregation.
- `(score_date, category_id, participant_id)` for category boards.
- `(participant_id, score_date DESC)` for stats.
- `(participant_id, category_id, score_date)` for category stats.
- Unique `session_id` is the double-award guard.

#### `daily_scores` (derived read model)

| Column | Type | Constraints |
|---|---|---|
| `participant_id` | `uuid` | NOT NULL, references participants ON DELETE CASCADE |
| `score_date` | `date` | NOT NULL |
| `points` | `integer` | NOT NULL default 0 |
| `minutes` | `integer` | NOT NULL default 0 |
| `session_count` | `integer` | NOT NULL default 0 |
| `updated_at` | `timestamptz` | NOT NULL default `now()` |
| PK | `(participant_id, score_date)` | |

Updated in the same transaction as the award. It is rebuildable from `score_awards`; a rebuild script must be idempotent. `points` and `minutes` exclude `voided_at` rows. A void recomputes the affected `(participant_id, score_date)` row in the same transaction.

#### `scoring_policies`

| Column | Type | Constraints |
|---|---|---|
| `version` | `integer` | PK |
| `effective_from` | `timestamptz` | NOT NULL |
| `config` | `jsonb` | NOT NULL |
| `active` | `boolean` | NOT NULL default false |
| `created_at` | `timestamptz` | NOT NULL default `now()` |

Exactly one active policy at a time (partial unique index on `active WHERE active`). Public `SELECT` for transparency; writes service-only. The active policy can only change at a Monday 00:00 UTC boundary. v1 `config` uses daily cumulative minutes: 1 point per whole minute, 10 once per UTC day, 300 daily cap, 2,100 weekly cap, no per-session tail.

#### `rate_limit_buckets`

| Column | Type | Constraints |
|---|---|---|
| `key` | `text` | PK (HMAC of identity + route + window) |
| `window_start` | `timestamptz` | NOT NULL |
| `count` | `integer` | NOT NULL default 0 |
| `expires_at` | `timestamptz` | NOT NULL |
| `updated_at` | `timestamptz` | NOT NULL default `now()` |

Index `(expires_at)` for cleanup. No client grants.

#### `audit_events`

| Column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | GENERATED ALWAYS AS IDENTITY, PK |
| `actor_type` | `text` | NOT NULL, check `participant/admin/system` |
| `actor_participant_id` | `uuid` | NULL, references participants ON DELETE SET NULL |
| `action` | `text` | NOT NULL |
| `entity_type` | `text` | NOT NULL |
| `entity_id` | `uuid` | NULL |
| `metadata` | `jsonb` | NOT NULL default `'{}'` |
| `created_at` | `timestamptz` | NOT NULL default `now()` |

Indexes `(created_at DESC)`, `(entity_type, entity_id)`. Service-only. Metadata excludes secrets and intent.

### 8.3 Planned views / RPCs

- `get_leaderboard(p_period text, p_scope text, p_category text, p_limit int)` returns alias, score, position, and period/category label only. `SECURITY DEFINER`, owned by `app_competition`, validated inputs, `search_path = ''`, hard top-100 bound, no offset/search. Grant to `authenticated`; grant to `anon` only if O-002 approves a public board.
- `get_my_position(...)` returns the caller's position and score.
- `get_private_stats(p_from date, p_to date)` returns the caller's aggregates and paginated sessions, including session count and active days.
- Recovery RPCs: `verify_recovery_code`, `create_recovery_reservation`, `redeem_recovery_code`, `rotate_recovery_code`, owned by `app_identity`.
- Lifecycle RPCs listed in §7.3.
- A public `categories` select.
- No public view over `focus_sessions` or `score_awards`.

### 8.4 RLS summary

| Table | `anon` | `authenticated` | Service role |
|---|---|---|---|
| `participants` | none | select own via mapping; update only through RPC | full |
| `auth_identities` | none | none direct; functions only | full |
| `recovery_credentials` | none | none | full |
| `categories` | select active | select active | full |
| `focus_sessions` | none | select own; no direct writes | full |
| `focus_session_events` | none | select own via session | full |
| `score_awards` | none | select own | full |
| `daily_scores` | none | select own | full |
| `scoring_policies` | select active | select active | full |
| `rate_limit_buckets` | none | none | full |
| `audit_events` | none | none | full |

RLS details and test matrix are in `SECURITY.md`. The two definer roles `app_identity` and `app_competition` bypass RLS for their functions and own no tables; `app_identity` cannot select sessions/awards, and `app_competition` cannot read recovery tables. Clients are never members of either role.

### 8.5 Index and query budget

- Leaderboard daily overall: scan `score_awards` for one `score_date`, group by participant, order by sum. Index `(score_date, participant_id)` covers it. At 1M awards, a day is a small fraction of the table.
- Leaderboard weekly: range scan on `score_date`; index `(score_date, participant_id)`.
- Category boards: `(score_date, category_id, participant_id)`.
- Private stats: `(participant_id, score_date DESC)` and `(participant_id, started_at DESC)`.
- Avoid `SELECT *` on sessions for leaderboards; never join intent.
- Add covering indexes only after `EXPLAIN (ANALYZE, BUFFERS)` shows a need.

---

## 9. API boundaries

### 9.1 Conventions

- Base path: `/api/v1`.
- JSON only; UTF-8.
- Auth via Supabase httpOnly cookie. A missing/invalid session returns `401`.
- All mutations require an `Origin`/`Sec-Fetch-Site` check (SameSite is not the only defence).
- `Idempotency-Key` header or body `client_request_id` for start/end/recovery. Store or enforce uniqueness.
- Response envelope:

```json
{
  "data": { },
  "error": null,
  "requestId": "req_..."
}
```

Error envelope:

```json
{
  "data": null,
  "error": {
    "code": "SESSION_ALREADY_ACTIVE",
    "message": "You already have an active session.",
    "fieldErrors": null
  },
  "requestId": "req_..."
}
```

- Stable error codes; messages are safe for users. No SQL errors, stack traces, or internal IDs.
- HTTP status: 200/201 success, 204 no content, 400 validation, 401 unauthenticated, 403 forbidden, 404 not found/owned, 409 conflict, 422 business rule, 429 rate limit, 500 unexpected.
- Rate-limit responses include `Retry-After` and `X-RateLimit-*` where useful.
- All list endpoints are bounded (default 20, max 100) and cursor-paginated.

**Direct PostgREST access:** the publishable Supabase key is public, so a caller can invoke granted RPCs or readable tables without going through `/api/v1`. RLS and function grants are the authorization boundary. Rate limits for lifecycle, recovery, and alias changes must therefore be enforced in the database as well as at the route. The public leaderboard must have a hard result bound and either require auth or accept a database/edge rate limit. Audit function grants in CI.

### 9.2 Endpoint table

| Method | Path | Auth | Purpose | Key validation |
|---|---|---|---|---|
| POST | `/api/v1/identity` | none | Create anonymous identity + participant + alias + recovery code | `acceptRules`, optional theme; rate limit |
| POST | `/api/v1/recovery` | none/new anon | Redeem a recovery code and rebind | normalised code; rate limit; generic errors |
| POST | `/api/v1/recovery/rotate` | participant | Issue a new code, invalidate old | current code or authenticated session |
| GET | `/api/v1/sessions/active` | participant | Current active session, if any | none |
| POST | `/api/v1/sessions` | participant | Start a session | category id and client request id; no written intent required |
| POST | `/api/v1/sessions/:id/heartbeat` | owner | Sync server time / presence | id; rate limit |
| POST | `/api/v1/sessions/:id/end` | owner | Finalise and score | id; idempotency; ignores duration |
| POST | `/api/v1/sessions/:id/cancel` | owner | Cancel | id; active only |
| GET | `/api/v1/sessions` | participant | Private history | cursor, limit ≤ 50 |
| GET | `/api/v1/leaderboard` | public/optional | Daily/weekly board | period, scope, category, limit ≤ 100 |
| GET | `/api/v1/stats` | participant | Private aggregates | from/to, timezone for display |
| GET | `/api/v1/profile` | participant | Alias, theme, timezone, recovery status | none |
| PATCH | `/api/v1/profile` | participant | Alias, theme, timezone | Zod; cooldowns |
| DELETE | `/api/v1/profile` | participant | Delete participant and data | typed confirmation |
| GET | `/api/v1/health` | none | Liveness/readiness | no secrets |

### 9.3 Request/response sketches

**Start session**

```json
POST /api/v1/sessions
{
  "categoryId": "cp-dsa",
  "clientRequestId": "5f0c2c7e-..."
}
```

```json
{
  "data": {
    "id": "…",
    "status": "active",
    "categoryId": "cp-dsa",
    "startedAt": "2026-12-09T10:00:00.000Z",
    "expiresAt": "2026-12-09T13:05:00.000Z",
    "serverNow": "2026-12-09T10:00:00.120Z",
    "scoringVersion": 1
  },
  "error": null,
  "requestId": "req_…"
}
```

**End session**

```json
POST /api/v1/sessions/:id/end
{ "clientRequestId": "…" }
```

```json
{
  "data": {
    "id": "…",
    "status": "completed",
    "durationSeconds": 5400,
    "rawPoints": 100,
    "pointsAwarded": 100,
    "capApplied": false,
    "dailyPoints": 100,
    "dailyCap": 300,
    "scoringVersion": 1,
    "explanation": "90 minutes + 10 completion bonus."
  },
  "error": null,
  "requestId": "req_…"
}
```

**Leaderboard**

```json
GET /api/v1/leaderboard?period=daily&scope=overall&limit=100
```

```json
{
  "data": {
    "period": "daily",
    "startsAt": "2026-12-09T00:00:00.000Z",
    "endsAt": "2026-12-10T00:00:00.000Z",
    "scope": "overall",
    "categoryId": null,
    "entries": [
      { "position": 1, "alias": "Quiet-Otter-4821", "score": 300, "sessions": 4, "activeDays": 1 }
    ],
    "me": { "position": 42, "score": 120, "sessions": 2, "activeDays": 1 },
    "updatedAt": "2026-12-09T10:05:00.000Z"
  },
  "error": null,
  "requestId": "req_…"
}
```

`me` is omitted for signed-out readers. The public list never contains `participant_id`.

### 9.4 Server Actions

Server Actions are used for form-based mutations where progressive enhancement matters:

- Apply theme (signed in): `persistTheme`
- Change alias
- Change timezone
- Rotate recovery code
- Delete account

They must call the same application service as the API, validate with the same Zod schema, check the Origin header, and return typed results. Do not duplicate scoring or lifecycle logic in a Server Action.

---

## 10. Theme architecture

### 10.1 Layers

```text
Primitive tokens      raw palette, font families, spacing, radii, shadows
  ↓
Semantic tokens       bg, surface, text, border, accent, focus, state colours
  ↓
Component tokens      button-bg, card-border, leaderboard-row-hover, timer-numeral
  ↓
Components            consume only semantic/component tokens
```

- Primitive tokens are theme-private and may be named descriptively (`--nexus-cyan-400`).
- Semantic tokens are the contract: every theme must define every required semantic token.
- Components use semantic or component tokens; raw hex, raw font stacks, and raw shadows are forbidden outside theme files.
- Tailwind maps utilities to CSS variables (`bg-surface`, `text-muted`, etc.) so a theme switch changes utilities without rebuilding classes.

### 10.2 Runtime

- `data-theme` on `<html>` selects the token block.
- `data-theme` selects the visual world; `data-mode` selects its light or dark palette and native `color-scheme`.
- Both attributes are rendered server-side from cookies, so the first paint is correct.
- A pre-paint inline script (nonce) reads cookie/localStorage fallbacks and sets both attributes before CSS paints. It contains no user data.
- All theme blocks are bundled; switching is a token change, not a route change.
- Preview uses a scoped `data-preview-theme` on a wrapper or a temporary attribute; it never writes the preference.
- Apply writes the cookie (and the Participant record if authenticated) and updates the attribute without reload.
- The Light / Dark control writes the color-mode cookie/local preference immediately and updates the attribute without reload.
- Restore default writes `minimal` and `light`.
- Invalid IDs fall back to `minimal`; the invalid value is cleared.

### 10.3 Theme persistence precedence

1. Explicit Participant preference in the database (signed in).
2. Theme cookie/local preference (signed out or before entry).
3. Default `minimal`.

On entry, if the Participant has no stored preference, adopt the local preference once. Never overwrite an existing server preference with a stale local value.

### 10.4 Assets and fonts

- Self-host fonts through `next/font` or locally hosted files. No runtime Google Fonts requests.
- Subset fonts to Latin where the UI is English; UKIYO may need Japanese glyphs only if copy uses them. If not, use Latin subsets of a Japanese-designed face and document the choice.
- Theme artwork is original SVG/CSS or appropriately licensed assets with a recorded licence and attribution. No copied site assets, no scraped images.
- Textures are CSS or inline SVG with `pointer-events: none`, `aria-hidden="true"`, and a tokenised opacity budget. No animated grain.

### 10.5 Theme test contract

- Every theme/mode pairing has a visual regression snapshot at 320, 768, 1280, and 1920 widths.
- Every theme passes automated contrast checks and a manual keyboard pass.
- Every theme defines all tokens; a missing token fails the build/test, not just the render.
- Theme switching does not change DOM order, labels, or control behaviour.
- Reduced motion and forced-colours modes are tested per theme.

---

## 11. Testing strategy

### 11.1 Test pyramid

| Layer | Tool | Scope | Examples |
|---|---|---|---|
| Unit | Vitest | Pure domain | Scoring formula, cap allocation, alias generation, period math, token completeness, Zod schemas |
| Integration | Vitest + local Supabase | Database + RLS + RPC | Start/end transaction, double end, cap concurrency, recovery rebind, cross-participant access denial |
| Contract | Vitest | API schemas | Request/response shapes, error codes, auth requirements |
| E2E | Playwright | Browser journeys | Enter, start, end, leaderboard, theme, recovery, delete |
| Accessibility | axe + manual | Every theme and key page | Contrast, focus, labels, reduced motion |
| Visual | Playwright screenshots | Five themes × two modes × four widths | Timer, leaderboard, empty/error states |
| Performance | Lighthouse/WebPageTest + SQL EXPLAIN | Landing, app, leaderboard | LCP, INP, CLS, query plans |
| Security | Vitest + scripts | RLS, secrets, headers | Cross-tenant reads, service key absence, CSP, rate limits |

### 11.2 Required test cases

**Scoring**
- 29:00 and 29:59 → `too_short`, 0.
- 30:00 → 40; 31:00 → 41 (the 30-minute threshold is a step).
- 60:00 → 70; 120:00 → 130; 180:00 → 190.
- 180:01 within grace → completed, scored 190, flagged.
- 289 qualifying minutes → 299; 290 → 300; 300 → 300.
- 180 minutes continuous = 2×90 = 3×60 = 6×30 = 190. No partition incentive.
- Cap exactly 300; cap crossing partial; post-cap 0.
- A void excludes the award from aggregates and cap accounting; it frees cap for later same-day sessions only.
- Concurrent ends award once.
- Policy version is the policy active at `ended_at`; a session crossing Monday 00:00 uses the new version. A policy change does not alter a past session.

**Lifecycle**
- Start creates one active session.
- Second start returns conflict + existing session.
- End twice is idempotent.
- Cancel after end fails.
- Expiry before end → expired, 0.
- End exactly at expiry boundary.
- Heartbeat does not extend expiry.
- Cross-midnight session credited to end date and scored under the policy active at its end.
- Suspended account cannot self-delete; support-mediated deletion works; voluntary deletion leaves no private rows.

**Identity/recovery**
- Code format/checksum.
- Valid code creates a reservation, binds, and rotates.
- A second pending reservation for one Participant cancels the first.
- Expired, consumed, or replayed reservation fails; no second mapping.
- Wrong code does not reveal existence and does not sign out the current browser session.
- A failure before bind leaves the old session and cookies intact; a failure after bind leaves the new session usable and the old code valid until rotation.
- An abandoned bind expires after 5 minutes; the old code can rebind.
- Recovery on a browser with another participant preserves the old participant's server data.
- Deleted participant cannot recover.

**RLS and definer roles**
- Participant A cannot select B's sessions, awards, daily scores, or participant row.
- No direct insert/update/delete on sessions/awards for authenticated.
- Public leaderboard RPC returns alias, score, position, and period/category only; no session count, active days, or identifiers.
- `anon` cannot read participant data.
- `app_identity` cannot select sessions/awards/daily scores; `app_competition` cannot select recovery credentials, auth identities, or reservations.
- Neither definer role is a member of `authenticated`; `SET ROLE` from a client is denied.
- Service role is required for recovery credential access.

**Themes**
- All five themes export every required token.
- Invalid theme falls back.
- Theme persists across reload.
- No FOUC in server-rendered HTML.
- Reduced motion honoured.

### 11.3 Test data and clocks

- Domain functions accept an injected clock or explicit timestamps; tests never sleep for 30 minutes.
- Database functions accept a test-only `p_now` parameter in a test schema, or tests use SQL to set timestamps through a privileged fixture. Do not ship a public time-override parameter.
- Seed categories and two scoring policies (v1 active, v2 fixture for boundary tests).
- Use deterministic UUIDs and aliases in fixtures; avoid random test data that makes failures irreproducible.
- Clean the database between integration tests with truncation of domain tables, not by dropping the schema.

### 11.4 CI gates

1. `typecheck`
2. `lint`
3. `format --check`
4. `test:unit`
5. `test:integration` against local Supabase
6. `build`
7. `test:e2e` smoke (Chromium; full matrix nightly)
8. `test:a11y` on key pages
9. Secret scan (gitleaks or equivalent)
10. Dependency audit (no high/critical without an approved exception)

No deployment from a failing pipeline. Preview deployments require the same migrations and seed categories.

---

## 12. Deployment and environments

| Environment | App | Database/Auth | Purpose |
|---|---|---|---|
| Local | `next dev` | Supabase CLI local stack | Development and integration tests |
| Preview | Netlify preview | Separate Supabase project or isolated schema | PR review; never production data |
| Production | Netlify production | Supabase production | Live |

- Separate Supabase projects for preview and production. Do not share a database across environments.
- Environment variables validated at boot with Zod. Missing/invalid values fail fast with a safe message.
- Secrets: `SUPABASE_SECRET_KEY`/service role, recovery pepper, rate-limit pepper, cron secret (if used). Never `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_SUPABASE_URL` and the publishable key are the only public Supabase values.
- Domain: apex + `www` redirect; HSTS; no mixed content.
- Backups: daily in MVP; PITR before paid launch or significant scale.
- Migrations: forward-only in production, reviewed, with a rollback plan. Destructive migrations require a backup and explicit approval.
- Rollback: Netlify instant rollback for app; database rollback via migration plan or PITR. Never "fix forward" blindly on data loss.

### 12.1 Observability

- Structured JSON logs: request id, route, status, latency, error code, hashed participant reference. No intent, alias, recovery code, token, or raw IP.
- Metrics: request rate, error rate, p95 latency, session starts/completions, award failures, leaderboard query time, rate-limit hits, DB connections.
- Alerts: elevated 5xx, award transaction failures, leaderboard p95 regression, auth failures spike, DB storage/connection saturation.
- Health endpoint checks app process and a cheap DB query. It does not expose versions or secrets.
- Error tracking is opt-in and must scrub PII before enabling.

### 12.2 Scaling path (only when measured)

1. Add covering indexes and a `daily_scores` read model (already planned).
2. Cache public leaderboard responses for 15–30 seconds at the edge.
3. Add closed-period snapshot tables for history.
4. Add a read replica for leaderboards if read load saturates the primary.
5. Extract a read-only leaderboard service only if a monolith cannot meet the measured SLO.
6. Add Redis only if Postgres rate limiting or caching is measured as the bottleneck.

No step is taken pre-emptively.

---

## 13. Architectural risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Supabase anonymous session loss | Participant loses identity | Recovery code, clear warning, tested rebind flow |
| Service-role key leakage | Full data compromise | Server-only module, secret scanning, least privilege, no client import |
| RLS policy mistake | Cross-participant data leak | Deny-by-default, integration tests per table, security review |
| Client timer manipulation | Fake scores | Server timestamps only; client duration ignored |
| Cap race | Over-award | Participant row lock in the award transaction |
| Leaderboard query growth | Slow pages | Indexes, aggregates, bounded top-100, later snapshots/cache |
| Theme drift | Inconsistent UI, accessibility failures | Token contract, no raw values, visual/a11y tests per theme |
| Timezone confusion | Unfair boards, support load | UTC periods, explicit UI copy, IANA only for personal display |
| Sybil accounts | Polluted leaderboard | Rate limits, anomaly flags, manual review; no fingerprinting |
| Dependency creep | Attack surface, maintenance | Named requirement, review, lockfile, audit |
| No background worker | Expiry/cleanup gaps | Lazy expiry on all relevant reads/writes; idempotent transitions |
| Font/art licensing | Legal takedown | Original or licensed assets with recorded provenance |

---

## 14. What must be decided before scaffolding

1. Approve or change the provisional scoring constants and period rules.
2. Decide whether the leaderboard is public or participants-only.
3. Decide the age gate and launch jurisdiction(s).
4. Confirm the recovery model and whether a lost code is acceptable.
5. Confirm the alias policy and moderation owner.
6. Approve the visual direction for all five themes (names, typefaces, palettes) before building the token files.
7. Approve the data deletion policy for historical leaderboards.
8. Confirm the Supabase plan supports the expected anonymous MAU and backup requirements.
