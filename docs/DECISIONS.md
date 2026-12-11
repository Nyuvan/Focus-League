# Focus League — Decision Log

**Status:** Task 01 deliverable. Pre-implementation.
**Purpose:** Record what is confirmed, what is provisional, what remains open, and the trade-offs behind the architecture. This is the canonical decision register until a formal `docs/adr/` set is created.

Decision states:

- **CONFIRMED** — originated in the product brief. Changing it requires an explicit product decision.
- **PROVISIONAL** — a concrete default chosen to make the documentation implementable. It is not approved and must be reviewed before implementation.
- **OPEN** — no responsible default yet; needs a product/legal/technical owner.
- **REJECTED** — considered and deliberately not chosen for the MVP.

---

## 1. Confirmed decisions

| ID | Decision | Consequence |
|---|---|---|
| D-001 | The product is Focus League, an independent anonymous productivity competition. | Do not copy or depend on another repository or application. |
| D-002 | Responsive web application. | No native app in the MVP. Desktop and mobile share one codebase. |
| D-003 | Modular monolith architecture. | One Next.js deployable with explicit internal modules; no microservices. |
| D-004 | Proposed stack: Next.js, TypeScript, Tailwind CSS, Supabase PostgreSQL, Supabase Anonymous Auth, Vercel, Vitest, Playwright, Zod. | These are the default choices unless a demonstrated requirement forces a change. Hosting superseded 2026-12-11: Netlify (§1B). |
| D-005 | Identity is an automatically generated anonymous alias, optionally customisable. | No real name/email/phone required; alias is the public identity. |
| D-006 | Competition is a global leaderboard with category filters. | No private leagues or teams in the MVP. |
| D-007 | Recovery uses a private recovery code. | Lost code + lost session means unrecoverable data; must be warned. |
| D-008 | Leaderboards are daily and weekly. | Period semantics must be defined and shown in the UI. |
| D-009 | Personal statistics include session history, activity, and consistency. | Private by default; no public profile in the MVP. |
| D-010 | Scoring is transparent, server-calculated, versioned, with reasonable daily limits. | Public rules page; no client authority; no overwork reward. |
| D-011 | Five themes: NEXUS, SKETCHBOOK, FOREST, UKIYO, MINIMAL (default). | Themes change the whole interface via a shared token contract. |
| D-012 | Privacy is foundational. | No fingerprinting, no ad tech, data minimisation, deletion path. |
| D-013 | Server-authoritative session timing. | Client-submitted duration is never trusted. |
| D-014 | Supabase RLS is required. | Every private table has deny-by-default policies and tests. |
| D-015 | Service-role credentials never reach client code. | Server-only module, secret scanning, least privilege. |
| D-016 | Validate all API inputs. | Zod at the boundary; database functions validate again. |
| D-017 | Avoid unnecessary dependencies and infrastructure. | No Redis, queues, microservices, or AI APIs without a measured requirement. |
| D-018 | Account for timezone boundaries and interrupted sessions. | UTC competition periods; lazy expiry; reconnect flow. |
| D-019 | Four initial categories: competitive programming/DSA, open source/GSoC, AI/ML/technical projects, speaking/communication. | Category rules must include positive and negative examples. |
| D-020 | Ordinary assignments, event planning, and administrative busywork do not automatically qualify. | The participant selects a category; no written task explanation is required. Category rules state exclusions; selection is honour-declared in MVP. |
| D-021 | No reward for excessive working hours. | Daily cap plus daily cumulative scoring; no total-hours leaderboard. |
| D-022 | Do not scaffold Next.js, install packages, create source code, create migrations, deploy, or modify skills/OpenCode config in Task 01. | Task 01 is documentation only. |

---

## 1A. Owner-approved MVP defaults (2026-12-10)

The product owner approved the following defaults for the MVP. They supersede the PROVISIONAL/OPEN status of the listed IDs for MVP scope.

- **O-006 (resolved 2026-12-10):** category selection is the participant’s declaration. A written task explanation is not required to start or earn points. The timer starts immediately with the visible category selection; this supersedes the earlier required-intent language in D-020.

| ID | Approved decision |
|---|---|
| O-002 | Leaderboards are participants-only (signed-out visitors cannot read boards). |
| O-004, O-005 | Competition periods are UTC: daily UTC calendar day and current ISO week (Monday–Sunday UTC). Sessions credit to the UTC period of `ended_at` (P-011). |
| O-003 | Scoring constants (M4): 30-minute minimum, 180-minute maximum, 10-point once-daily bonus, flat 1 point per whole minute on daily cumulative qualifying minutes, 300 daily cap, 2,100 weekly cap. The 30-minute threshold is a step (P-049). |
| P-012, P-013 | Ties share a rank; tied aliases order alphabetically. Boards show the top 100 and fetch the participant's own row separately. |
| P-031 | Public board fields are alias, score, rank, category, and period only. Session count and active days stay private. |
| O-007, P-023–P-029 | Recovery-code-only identity. Participant is separate from the Supabase auth user (P-023); generated alias `Adjective-Noun-NNNN` (P-024); recovery verifies first, then a single-use reservation binds a fresh anonymous auth identity and rotates the credential (P-028); lost code + lost session is unrecoverable (P-029). |
| O-018 | Recovery-code hashing follows the documented approach: HMAC-SHA-256 lookup + scrypt (`N=2^15, r=8, p=1`, 32 bytes, per-code salt). No new hashing dependency. |
| O-026, P-047 | One pending recovery reservation per Participant, 256-bit nonce stored hashed, bound to credential version, 5-minute expiry, atomic consumption with replay rejection. |
| P-048 | Two `SECURITY DEFINER` roles (`app_identity`, `app_competition`), `NOLOGIN`/`BYPASSRLS`, owning no tables and never granted to clients. |
| O-009, P-014 | Sessions under 30 minutes are recorded as `too_short` with 0 points, not blocked at start. |
| P-030, P-051, O-025 | Deletion is immediate after typed-alias confirmation (no voluntary cooling-off period). Suspended accounts cannot self-delete for at most 30 days; support-mediated deletion remains available. Only a random-reference deletion audit record is retained for 90 days. |

| 2026-12-10 owner update | Recovery codes and recovery screens are removed from the MVP. New participants use a browser-bound anonymous identity; clearing site data or changing devices loses access. No recovery credential is created or exposed. Existing recovery rows are retained, and client execution of recovery RPCs is revoked. This supersedes O-007 and P-023–P-029 for the MVP. |

Still open and gating **public launch** (not the current preview milestones): O-001 age gate and launch jurisdictions, O-017 recovery pepper rotation strategy (MVP uses one versioned, environment-scoped pepper), O-020 retention periods, and O-011/O-013 moderation and historical-snapshot semantics. Historical boards are outside the MVP.

## 1B. Milestone 1A operational decisions (2026-12-11)

Repository hygiene, security headers, and reproducible development. No scoring, session, or authentication behaviour changed.

| ID | Decision |
|---|---|
| 1A-001 | Hosting is **Netlify** (live at `https://focus-league.netlify.app`). This supersedes Vercel in D-004, ARCHITECTURE.md, and SECURITY.md. Build settings and security headers live in `netlify.toml`; environment variables remain manual Netlify settings. |
| 1A-002 | Package manager is **npm** with the committed `package-lock.json` (`npm ci`). No pnpm/yarn lockfile exists. |
| 1A-003 | `supabase/.temp/` (local CLI state containing generated local credentials) is untracked and ignored. Git history was **not** rewritten; whether those credentials need rotation depends on whether they were ever reused outside the local stack — verification is a Phase 1B gate (HANDOFF.md). |
| 1A-004 | CSP ships **report-only** first (`netlify.toml`). Enforcement requires a nonce/hash strategy for the inline theme-init script in `src/app/layout.tsx`; that is a Phase 1B approval. |
| 1A-005 | Historical migrations were **not** modified in 1A. The migration-order repair (roles/`participants` created after their first use) is proposed in HANDOFF.md and gated for Phase 1B. |
| 1A-006 | `npm run lint` currently aliases `tsc --noEmit` because no ESLint dependency exists in the lockfile and 1A adds no dependencies. Adding ESLint is a separate dependency approval. |

## 1C. Phase 1B decisions (2026-12-11)

Investigation-driven; no production database was touched and no remote migration was executed.

| ID | Decision |
|---|---|
| 1B-001 | Migration repair is **one new idempotent prerequisites migration** (`20261209000000_prerequisites.sql`) placed first: it creates the two definer roles, the `session_user` membership grants, schema CREATE grants, and `public.participants` (verbatim copy) — exactly the objects the later migrations assumed. Squashing and editing/reordering applied migrations are rejected. Verified on a fresh local `supabase db reset` (8/8 migrations, RLS/permission checks pass). Applying it remotely is gated on the inventory/backup procedure and a Supabase branch test (HANDOFF.md). |
| 1B-002 | ESLint is **deferred**: `eslint-config-next@16.5.1` declares peer `typescript >=4.8.4 <6.1.0`, but this project is on TypeScript 7. Adopting it today would require a TypeScript downgrade or `--legacy-peer-deps`. `lint` stays as the `tsc --noEmit` alias; revisit when the config supports TS 7. Do not downgrade TypeScript for linting. |
| 1B-003 | CSP enforcement is **deferred**; report-only stays. The theme-init script is a constant string (hashable), but Next.js inline scripts still need a middleware-generated nonce propagated per request. That is implementable (root layout already reads cookies, so routes are dynamic), but must not enforce until verified in a real browser (Stage 6). |
| 1B-004 | `/rules` is **publicly indexable**: it is static content with no participant data, so its metadata overrides the `(app)` layout `noindex`. All other `(app)`/`(auth)` pages remain `noindex`. |
| 1B-005 | The exposed local-stack credentials in git history are an **owner verification gate**, not an assumed-safe fact. Recommendation (HANDOFF.md): rotate iff a hosted credential matches; do not rewrite history for proven-local-only keys. No rotation or rewrite was performed in 1B. |

## 1D. Website implementation (2026-12-11, owner task)

| ID | Decision |
|---|---|
| 1D-001 | The leaderboard is implemented against the existing `score_awards`/`participants` tables (read-only, server-side, participants-only): periods today / current ISO week / **all-time** (owner-requested in this task, superseding the §1A historical-boards exclusion for this view), overall + category scopes, top 100 plus the caller's own row, ties share rank with alias-ascending display order. Only alias, rank, points and credited focus minutes are exposed. No schema change. |
| 1D-002 | Stats summaries (points, qualifying minutes/sessions, active days, 14-day activity) are computed from the participant's existing private history and labelled as such; signed-out and load-failed states are distinguished from genuine zeros. No new data collection. |
| 1D-003 | Design direction "The Quiet Competition" is realised inside the confirmed five-theme token system (MINIMAL dark is the deep-charcoal/ivory/coral world); no sixth theme, no new dependencies, no GSAP. Motion is CSS transform/opacity with the existing reduced-motion coverage. |
| 1D-004 | The leaderboard also shows each participant's total credited focus time (`42h 30m`). It is summed server-side from the same `score_awards.duration_minutes` rows as points, under the same period, category and eligibility filters, so it already reflects the 180-minute per-session cap; the daily cap limits points, not recorded time. Ranking stays points-first with existing shared ranks; time is the prominent secondary column. Client timer durations are never read for this. |
| 1D-005 | AFTERSCHOOL.EXE is added as a sixth theme (owner task, superseding 1D-003's "no sixth theme" for this theme only): refined Win95-style chrome built from tokens — bevel primitives (`--bevel-hi/lo/inset`), Silkscreen display type, VT323 timer numerals, a gradient title bar on the timer window, segmented progress, and a championship board header. Both appearances ship; no new dependency (fonts via `next/font`), no animation added, reduced motion unchanged. Persistence widened by forward migration `20261212000000_afterschool_theme.sql` (theme allowlist in constraint + both creation RPCs); applied locally, hosted push still gated by §1B.2. The optional pixel mascot was skipped; pixel scenery is CSS gradients only. |

---

## 2. Provisional decisions

These are the defaults used throughout the docs. Each has a "revisit if" trigger.

### Product and rules

| ID | Provisional decision | Rationale | Revisit if |
|---|---|---|---|
| P-001 | Minimum qualifying session: 30 minutes. | Long enough to represent meaningful work; short enough for daily consistency. | Users consistently report 25-minute deep-work blocks, or too many sessions fail the threshold. |
| P-002 | Maximum scored session: 180 minutes. | Covers deep work without encouraging marathons. | Evidence that legitimate work regularly exceeds 3 hours without breaks. |
| P-003 | End grace: 5 minutes after the 180-minute maximum. | Avoids punishing a late click; the extra time is not scored. | Abuse of the grace window is observed. |
| P-004 | Completion bonus: 10 points, awarded once per UTC day on the first qualifying session. | Rewards finishing a declared block without allowing bonus farming by splitting sessions. | The once-daily bonus feels unrewarding for a single session; revisit the presentation, not the integrity. |
| P-005 | Minute rate: a flat 1 point per whole minute, no tail. Points are computed on the UTC day's cumulative qualifying minutes, not per session. | Transparent, partition-independent, and removes the per-session tail that made fragmentation profitable. | Real data shows the flat rate over-rewards long days; consider lowering the cap, not reintroducing a per-session tail. |
| P-006 | Daily cap: 300 points per participant, across all categories; reached at 290 qualifying minutes. | Bounds overwork at roughly 4h50m of scored time; 289 = 299, 290 = 300, 300 = 300. | The cap makes the board boring or excludes legitimate serious users. |
| P-007 | Weekly score: sum of daily awarded points; natural max 2,100. | Consistent with the daily model; no separate weekly formula. | A rolling 7-day window proves more engaging. |
| P-008 | No category multiplier. | Avoids claiming one serious domain is worth more. | A clear fairness/participation problem emerges per category. |
| P-009 | Competition periods use UTC; personal stats display in the participant's IANA timezone. | One global clock; avoids fragmented boards. | The product becomes region-specific or users strongly reject UTC. |
| P-010 | Daily period is the UTC calendar day; weekly is the ISO week (Monday–Sunday UTC). | Standard, deterministic, DST-safe. | A rolling week is preferred. |
| P-011 | A session is credited to the period in which it ends, and scored under the policy active at `ended_at`. | Simple; the award and the board always share one policy; avoids retroactively changing closed boards. | Midnight-crossing sessions create a perceived unfairness. |
| P-012 | Ties share a competition rank; display order within a tie is alias ascending. | Fair and avoids rewarding hours as a tie-break. | Users find shared ranks confusing or the display order feels arbitrary. |
| P-013 | Top 100 plus the signed-in participant's own row. | Bounded query; enough competition context. | The community wants full pagination/search. |
| P-014 | Sessions below the minimum are recorded as `too_short` with 0 points, not blocked at start. | Preserves an honest record and avoids a punitive start gate. | Too-short sessions create noise or are used to farm activity. |
| P-015 | No pause in the MVP. | The session is wall-clock continuous; pausing complicates fairness and server authority. | Users need medical/accessibility breaks; consider a "break" state with excluded time. |
| P-016 | One active session per participant. | Prevents parallel farming and simplifies the timer. | Legitimate multi-device use requires a more complex model. |
| P-017 | A session not ended before expiry scores zero. | Prevents "leave it running" cheating. | Network outages cause unacceptable loss; add a heartbeat-based recovery window. |
| P-018 | Honour-declared category selection; no written task explanation or proof in the MVP. | Privacy and low friction; verification is expensive and invasive. | Cheating becomes material or the product needs verified claims. |
| P-019 | Anomaly flags do not automatically void a session. | Avoids punishing honest users for network/tab behaviour. | A clear abuse pattern needs an automated rule. |
| P-020 | Scoring policy changes only at Monday 00:00 UTC; the effective boundary is inclusive (`effective_from <= ended_at`). | Keeps a weekly period on one policy and matches the policy to the end-credited award. | A critical bug requires an out-of-band correction. |
| P-021 | Minimum age 16 (attestation; legal review required). | Reduces child-consent complexity while serving students. | Legal review requires 18 or a verifiable parental-consent flow. |
| P-022 | No prizes or payments in the MVP. | Avoids gambling, tax, and cheating incentives. | A sponsor or prize model is approved with new rules. |

### Identity and recovery

| ID | Provisional decision | Rationale | Revisit if |
|---|---|---|---|
| P-023 | Participant is a durable domain entity separate from the Supabase auth user. | Recovery and auth-user cleanup must not destroy history. | A different identity provider makes the mapping unnecessary. |
| P-024 | Alias format `Adjective-Noun-NNNN`, ASCII, case-insensitive unique. | Readable, shareable, low collision, no PII. | Collisions or impersonation become a problem; consider a longer discriminator. |
| P-025 | Custom alias allowed with a 7-day cooldown and moderation. | Gives ownership without enabling constant evasion. | Harassment/impersonation requires stricter or no customisation. |
| P-026 | Recovery code: `FL1-` + 25 Crockford Base32 chars with checksum. | 125 bits, typo-resistant, human-transcribable. | Usability testing shows transcription errors or length complaints. |
| P-027 | Recovery code stored as HMAC lookup + scrypt hash + per-code salt. | No plaintext; slow verification; database leak resistant. | Argon2id is approved and preferred. |
| P-028 | Recovery verifies the code first (read-only), then issues a single-use reservation, binds a fresh anonymous auth user, and rotates the credential. The old browser session stays valid until the bind commits. | Prevents a typo from signing the user out, enables replay detection, and keeps a lost-session bind recoverable for 5 minutes. | A smoother same-session rebind is possible without weakening replay protection. |
| P-029 | A lost code + lost session is unrecoverable. | Privacy: no email/phone fallback exists. | Users demand account continuity enough to justify an optional email/OAuth link. |
| P-030 | Account deletion is immediate after typed confirmation, except suspended accounts (blocked for at most 30 days, support-mediated). | Respects the user's request without allowing delete-and-re-enter evasion during a review. | Abuse/rollback needs require a cooling-off period for voluntary deletion too. |
| P-031 | Public leaderboard shows alias, score, position, and period/category label only. Session count and active days are private statistics. | Minimises exposure and blocks longitudinal work-pattern profiles; intent and timestamps stay private. | Users want richer opt-in profiles (O-016). |

### Architecture and data

| ID | Provisional decision | Rationale | Revisit if |
|---|---|---|---|
| P-032 | All scoring-relevant writes go through PostgreSQL `SECURITY DEFINER` functions owned by two definer roles: `app_identity` and `app_competition`. | Atomicity, concurrency, and RLS defence in depth, while isolating recovery data from the session/leaderboard path. | Functions become unmaintainable, or the role split blocks a required transaction. |
| P-033 | No ORM; use Supabase generated types + SQL/RPC. | Fewer dependencies; transparent queries; RLS-friendly. | Query complexity or type drift becomes a real cost. |
| P-034 | No background worker in the MVP; lazy expiry and on-demand leaderboard aggregation. | Avoids infrastructure; correct at MVP scale. | Cleanup/expiry latency or leaderboard load demands a job. |
| P-035 | Postgres-backed rate limiting; no Redis. | One less service; adequate at MVP scale. | Contention or latency makes rate limiting a bottleneck. |
| P-036 | All five theme stylesheets bundled; no lazy theme loading. | Prevents FOUC and network dependency on switch. | CSS budget or font payload becomes too large. |
| P-037 | Theme preference stored in a cookie and on the Participant; server renders `data-theme`. | No flash; survives reload; works without JS. | Cookie complexity or privacy review requires local-only storage. |
| P-038 | Public leaderboard live query in MVP; snapshots are P1. | Simpler; current period only. | Historical boards or query latency require snapshots. |
| P-039 | Preview deployments use a separate Supabase project. | No production data exposure. | Cost makes a shared staging project necessary with strict isolation. |
| P-040 | Error tracking and third-party analytics are deferred. | Privacy and dependency minimalism. | Operational blindness causes incidents; add with scrubbing. |

### Design

| ID | Provisional decision | Rationale | Revisit if |
|---|---|---|---|
| P-041 | MINIMAL is the default theme. | Calm, accessible baseline; editorial identity. | Data shows another theme is a better first impression. |
| P-042 | Resolved 2026-12-10: every theme supports light and dark appearance; NEXUS defaults dark, others light. | Gives users a comfortable reading environment without replacing each theme's visual identity. | Revisit palette contrast or mode-specific texture if visual review finds a mismatch. |
| P-043 | Timer numerals use mono/tabular figures even in SKETCHBOOK/UKIYO. | Trust and no reflow; handwriting is for headings, not the clock. | A display face with reliable tabular figures tests better. |
| P-044 | Category colours are theme-native with text labels. | Fits each world; avoids a universal palette that clashes. | Cross-theme category recognition suffers. |
| P-045 | UKIYO uses original geometric wave/cloud motifs; no imperial symbols or faux calligraphy. | Respectful, original, avoids pastiche. | A licensed artist collaboration changes the art direction. |
| P-046 | Theme preview applies globally with a sticky Apply/Cancel bar. | Honest preview of the whole interface. | Users lose their place or preview causes accidental persistence. |

### Task 04 refinements

These rows record corrections approved in direction during the Task 03 audit. They remain **PROVISIONAL** until the product owner confirms them.

| ID | Provisional decision | Rationale | Revisit if |
|---|---|---|---|
| P-047 | A recovery bind uses one pending reservation per Participant: 256-bit nonce stored hashed, bound to Participant and credential `version`, 5-minute expiry, atomic consumption, replay rejection. | Makes bind idempotent and replay-safe; bounds abandoned reservations without invalidating the code. | A different recovery transport needs a longer or shorter window. |
| P-048 | Two definer roles (`app_identity`, `app_competition`) replace one shared `app_rpc` role. Both are `NOLOGIN`, `BYPASSRLS`, own no tables, and are never granted to clients. | Isolates recovery secrets from the high-traffic leaderboard/session path without the nesting cost of three roles. | A transaction genuinely needs both privilege sets, or operations cannot manage two roles. |
| P-049 | The 30-minute threshold is a step, documented publicly: 29:59 = 0, 30:00 = 40, 31:00 = 41. | The minimum is a gate, not a slope; hiding the discontinuity would make scores feel arbitrary. | Product decides a continuous ramp is worth the farming risk. |
| P-050 | A void is an explicit `voided_at` adjustment excluded from aggregates and cap accounting; it frees cap for later same-day sessions only and never retroactively awards capped sessions. | Keeps awards immutable and cap allocation deterministic under correction. | Corrected sessions must be re-scored, which needs a full recompute design. |
| P-051 | A suspended account cannot self-delete for at most 30 days; support-mediated deletion remains available. Only a random-reference deletion audit record is retained for 90 days. | Prevents immediate delete-and-re-enter evasion while preserving a deletion path and data minimisation. | Suspension is automated and needs a different appeal path. |

---

## 3. Open questions

| ID | Question | Why it matters | Suggested owner | Needed by |
|---|---|---|---|---|
| O-001 | Minimum age and launch jurisdictions? | Legal compliance, privacy notice, age gate. | Product + legal | Before public launch |
| O-002 | Is the leaderboard public to signed-out visitors or participants-only? Recommendation: participants-only until scraping and caching are understood. | Scraping, growth, privacy, caching. | Product | Before API design |
| O-003 | Exact scoring constants: approve 30-minute minimum, 180-minute maximum, 300 daily cap, 10 once-daily bonus, flat 1 point/minute, 2,100 weekly cap. | Core fairness and product feel. | Product | Before scoring implementation |
| O-004 | UTC vs local competition periods? | Fairness and user comprehension. | Product | Before leaderboard implementation |
| O-005 | Current ISO week vs rolling 7 days? | Board behaviour and retention. | Product | Before leaderboard implementation |
| O-007 | Is recovery-by-code sufficient, or is optional email/OAuth linking required? | Cross-device continuity vs anonymity. | Product + security | Before identity implementation |
| O-008 | Alias change frequency and Unicode policy? | Impersonation, harassment, usability. | Product + moderation | Before alias implementation |
| O-010 | Are post-session reflections stored? Encrypted? Exportable? | Sensitive data surface. | Product + security | Before P1 |
| O-011 | Deletion semantics for historical leaderboard snapshots? | Privacy vs historical integrity. | Product + legal | Before snapshots |
| O-012 | Private leagues/teams in the product roadmap? | Domain model and navigation. | Product | Before P1 planning |
| O-013 | Who moderates anomalies and alias reports? What SLA? | Operational feasibility. | Operations | Before launch |
| O-014 | Monetisation model, if any? | Fairness and privacy constraints. | Product | Before P2 |
| O-015 | Should first visit respect `prefers-color-scheme` by choosing NEXUS? | Default theme identity. | Design | Before theme implementation |
| O-016 | Public opt-in profiles later? Which fields? | Privacy and social surface. | Product | Before P2 |
| O-017 | Recovery pepper rotation strategy? | Security operations. | Security | Before launch |
| O-018 | Argon2id vs scrypt for recovery hashing? | Dependency vs security target. | Security | Before identity implementation |
| O-019 | CAPTCHA/Turnstile for identity creation? | Abuse vs privacy/third-party processing. | Security + product | Before public launch |
| O-020 | Audit/log retention periods? | Privacy compliance and incident response. | Security + legal | Before launch |
| O-021 | Admin console vs audited SQL runbooks at launch? | Operational risk. | Engineering | Before launch |
| O-022 | Data export at launch or P1? | Privacy rights and support load. | Product + legal | Before launch |
| O-023 | Do we need a formal threat model review/pen test before launch? | Public trust and safety. | Security | Before launch |
| O-024 | Which Supabase region and backup tier? | Latency, cost, compliance. | Engineering | Before infrastructure |
| O-025 | Should voluntary (non-suspended) deletion have a cooling-off period? | Reversibility vs immediate data removal. | Product + legal | Before launch |
| O-026 | Is the one-pending-reservation recovery window (5 minutes) long enough across slow devices? | Recovery completion rate vs replay window. | Security + product | Before identity implementation |

---

## 4. Technical trade-offs

### T-001 — Supabase anonymous auth vs custom anonymous auth

**Chosen:** Supabase Anonymous Auth plus a Participant mapping and a recovery code.

**Why:** It provides authenticated JWTs and RLS without collecting PII, and it is part of the confirmed stack. A custom auth system would add password/session/token code and a larger security surface.

**Cost:** Anonymous auth users can be lost with browser storage; there is no built-in credential to sign back in; users count toward auth usage. The recovery flow is custom and must be carefully built.

**Rejected alternative:** Custom cookie sessions with a server-side session table. More control, but more code and more ways to get auth wrong.

### T-002 — Participant mapping vs using `auth.uid()` as the owner

**Chosen:** A durable `participants` table with `auth_identities` mapping.

**Why:** Recovery and auth-user cleanup must not delete session history. It also allows future OAuth linking without changing ownership.

**Cost:** Every RLS policy and query needs a mapping lookup; one more join/function. Recursive-policy mistakes are possible; test thoroughly.

**Rejected alternative:** Store `participant_id = auth.uid()` directly on rows. Simpler, but recovery becomes a mass update and auth cleanup can orphan data.

### T-003 — PostgreSQL functions vs server-side service-role writes

**Chosen:** Lifecycle and scoring in `SECURITY DEFINER` SQL functions, called by the server.

**Why:** Atomicity, row locks, cap enforcement, and RLS defence in depth. The service role can be reserved for recovery/admin.

**Cost:** SQL is harder to unit test and review; logic is split between TypeScript and SQL. Mitigate with a pure TS scoring policy for tests and SQL fixtures for transaction behaviour.

**Rejected alternative:** All writes via the service role in Next.js route handlers. Easier TypeScript, but bypasses RLS and makes authorization depend entirely on application code.

### T-004 — Live leaderboard vs snapshots in MVP

**Chosen:** Live aggregation over `score_awards` with indexes; current day/week only.

**Why:** Simpler, no cron, no stale snapshot bugs, enough for MVP scale.

**Cost:** Query cost grows with data; history is P1. Add `daily_scores` and snapshots when measurements demand it.

**Rejected alternative:** Materialized views refreshed every minute. Adds refresh scheduling and staleness without proven need.

### T-005 — Postgres rate limiting vs Redis

**Chosen:** Postgres fixed-window/token-bucket table.

**Why:** No new infrastructure; atomic upsert; adequate for MVP.

**Cost:** Write contention and latency at high scale; cleanup needed. Move to Redis or edge rate limiting only after measurement.

### T-006 — All themes bundled vs lazy-loaded

**Chosen:** All five theme blocks in one stylesheet.

**Why:** Instant switching, no flash, no network dependency; CSS is small.

**Cost:** Slightly larger initial CSS. Fonts are the real payload and can be loaded per active theme.

### T-007 — No ORM vs Prisma/Drizzle

**Chosen:** Supabase generated types + SQL/RPC.

**Why:** Fewer dependencies, transparent RLS, direct access to Postgres features (locks, `SECURITY DEFINER`, partial indexes).

**Cost:** More handwritten SQL and type generation discipline. A schema change requires regenerating types and updating queries.

### T-008 — Honour system vs verification

**Chosen:** Honour-declared category selection; server-enforced time and scoring. No written task description is collected in the current flow.

**Why:** Privacy and low friction; verification via screenshots/GitHub would be invasive and still gameable.

**Cost:** The leaderboard is not proof of work. The product must communicate that honestly and monitor abuse.

### T-009 — UTC competition vs local-day competition

**Chosen:** UTC periods for the global board; local timezone only for personal display.

**Why:** One fair clock; avoids fragmented boards and DST complexity.

**Cost:** A user near the date line may see the "day" end at an odd local hour. Clear UI copy is required.

### T-010 — Fixed-mode themes vs light/dark variants

**Chosen (updated 2026-12-10):** Every theme supports both light and dark appearance. NEXUS defaults to dark; the others default to light. The appearance preference is separate from the visual theme and persists across the app.

**Why:** Users can choose the reading environment that suits them without losing a theme's identity.

**Cost:** Ten theme/mode combinations require contrast and visual checks; semantic tokens keep them consistent.

### T-011 — No pause vs pause support

**Chosen:** No pause; wall-clock continuous sessions.

**Why:** Server authority and fairness; pausing creates ambiguity about what counts.

**Cost:** A user who must step away loses the session or lets it run. Accessibility/medical needs may force a break model later.

### T-012 — Lazy expiry vs scheduled job

**Chosen:** Lazy expiry on start/end/heartbeat/read.

**Why:** No worker/cron dependency; correct for the participant who returns.

**Cost:** Expired rows may sit unclosed until touched; global hygiene is delayed. Add a periodic cleanup only if needed.

---

## 5. Rejected options

| ID | Option | Why rejected for MVP |
|---|---|---|
| R-001 | Microservices for auth, scoring, leaderboard | No measured need; distributed transactions and ops cost. |
| R-002 | Redis for sessions/rate limits/leaderboards | Postgres is sufficient; extra infra and failure mode. |
| R-003 | AI classification of intent/category | Privacy, cost, opacity, and no proven need; users declare intent. |
| R-004 | Browser fingerprinting / device attestation for Sybil resistance | Violates privacy principles; creates a tracking surface. |
| R-005 | Screen recording / webcam / keystroke verification | Surveillance; inaccessible; disproportionate. |
| R-006 | Email/password accounts at launch | Adds PII, breach surface, and friction; not required for anonymity. |
| R-007 | OAuth-only identity | Exposes a real identity and excludes privacy-first users. |
| R-008 | Public profiles at launch | Increases harassment and correlation risk; private stats first. |
| R-009 | Streak multipliers / loss-framed streaks | Rewards token activity and punishes normal life; against product principles. |
| R-010 | Total-hours leaderboard | Rewards overwork; directly contradicts the brief. |
| R-011 | Progress rings / decorative charts | Decoration standing in for content; timer has a functional linear rule instead. |
| R-012 | One global visual theme with colour presets | The brief requires five complete worlds, not recolours. |
| R-013 | Client-side scoring for instant feedback | Cannot be trusted; result comes from the server. |
| R-014 | Prisma/Drizzle ORM | Extra dependency; SQL/RPC is clearer for RLS and locks. |
| R-015 | Materialized views refreshed by cron at launch | Adds ops and staleness without measured need. |
| R-016 | Private leagues/teams at launch | Expands the domain and moderation surface; validate the global board first. |
| R-017 | Cash prizes / crypto | Gambling, legal, cheating, and fairness risks. |
| R-018 | Third-party analytics/session replay | Privacy violation; not needed to operate the MVP. |

---

## 6. Decision process

### How a decision moves

1. **Proposal:** state the decision, the alternatives, and the evidence.
2. **Owner:** product, design, security, or engineering names an owner.
3. **Review:** affected owners review; security and privacy review data changes.
4. **Record:** update this file with the state, date, and rationale.
5. **Implement:** code/tests reference the decision ID where useful.
6. **Revise:** a changed decision gets a new entry and marks the old one superseded; do not silently edit history.

### When to create a formal ADR

Create `docs/adr/NNNN-slug.md` only when all three are true:

- The decision is hard to reverse.
- A future reader would wonder why it was made.
- There were genuine alternatives and a real trade-off.

The seven Task 01 documents are the source of truth until implementation begins. After that, use short ADRs for architecture decisions and keep this file as the index/summary.

### Decision review gates

- **Gate A — Product approval:** P-001 to P-022, O-001 to O-016.
- **Gate B — Security approval:** P-023 to P-031, O-017 to O-023.
- **Gate C — Architecture approval:** P-032 to P-040, T-001 to T-012.
- **Gate D — Design approval:** P-041 to P-046 and the five theme directions in `DESIGN.md`.
- **Gate E — Build approval:** all gates above, plus a signed-off milestone plan.

No implementation begins before Gate E.
