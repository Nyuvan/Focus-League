# Focus League — Security and Privacy

**Status:** Task 01 deliverable. Pre-implementation.
**Scope:** Threat model, anonymous identity security, RLS, session integrity, rate limiting, recovery-code security, privacy boundaries, and the security tests that must exist before launch.

This document is a design contract. It does not replace a formal security review, penetration test, or legal privacy review before public launch.

---

## 1. Security principles

1. **Deny by default.** No table, function, route, or bucket is accessible unless explicitly granted.
2. **The server owns truth.** Time, scoring, caps, ranks, identity mapping, and recovery are server-side.
3. **The client is hostile.** Every request is untrusted, including requests from a real browser with a valid cookie.
4. **Least privilege.** The browser gets a publishable key and its own JWT. The service role exists only on the server and only where unavoidable.
5. **Defence in depth.** Auth checks, application authorization, database RLS, and function-level ownership checks all apply.
6. **Data minimisation.** If a field is not needed for the product or a legal obligation, do not collect it.
7. **No surveillance.** No fingerprinting, screen recording, webcam, keystroke logging, session replay, or cross-site tracking.
8. **Fail closed.** A missing scoring policy, missing mapping, invalid token, or ambiguous ownership results in denial, not a permissive fallback.
9. **Audit privileged action.** Voids, suspensions, recovery, deletions, and policy changes leave an audit record.
10. **Privacy is a product feature.** A leak is not only a security incident; it destroys the trust the product depends on.

---

## 2. Threat model

### 2.1 Assets

| Asset | Sensitivity | Why it matters |
|---|---|---|
| Participant identity mapping | High | Links a public alias to an auth identity and private history |
| Private session log | High | Can reveal interests, plans, employer, coursework, or personal context |
| Recovery credentials | Critical | Full account takeover if leaked |
| Auth session cookies/JWTs | Critical | Impersonation and data access |
| Service-role key | Critical | Bypasses RLS; full database compromise |
| Score and leaderboard integrity | High | The product's core fairness claim |
| Email/phone | None (not collected) | Not applicable |
| IP addresses | Medium | Personal data; only hashed, short-lived rate-limit keys |
| Operational logs | Medium | Can leak identifiers if not scrubbed |
| Theme preference | Low | Personalisation only |

### 2.2 Adversaries

- **Curious participant:** tries to read another participant's sessions, intent, or recovery data by changing IDs or query parameters.
- **Competitive cheater:** manipulates time, creates multiple accounts, scripts session starts/ends, or exploits the cap.
- **Scraper:** harvests aliases and scores, or enumerates participants.
- **Bot / spammer:** creates identities and sessions at scale.
- **Malicious browser extension or XSS:** steals cookies, tokens, or recovery codes.
- **Network attacker:** intercepts traffic or manipulates requests.
- **Insider / compromised operator:** accesses production data or service keys beyond need.
- **Supply-chain attacker:** compromises a dependency or build.
- **Denial-of-service attacker:** floods auth, session, recovery, or leaderboard endpoints.
- **Privacy attacker:** correlates aliases with real people using outside information or exposed private session notes.

### 2.3 Trust boundaries

```text
[Untrusted browser]
      │  HTTPS + cookies
      ▼
[Netlify edge / Next.js server]  ← trusted compute, but logs are sensitive
      │  TLS + JWT / service role
      ▼
[Supabase Auth]  ← issues identity
      │
      ▼
[PostgreSQL + RLS]  ← final enforcement
```

- The browser is untrusted.
- The Next.js server is trusted for orchestration but must not become a data lake.
- Supabase Auth is trusted for identity issuance, not authorization decisions about Participants.
- PostgreSQL is the final authorization boundary for participant data.
- The service role is trusted but tightly scoped and never exposed.

### 2.4 Out of scope for the MVP

- Nation-state attackers.
- Physical device compromise (malware, keylogger) beyond standard browser hygiene.
- Perfect Sybil resistance without surveillance. The MVP accepts a residual multi-account risk and mitigates with rate limits and review.
- Legal advice. Privacy compliance must be reviewed by counsel.

---

## 3. Anonymous identity security

### 3.1 Why anonymous auth

Supabase Anonymous Auth creates an authenticated user without email, phone, password, or OAuth. That gives RLS a stable `auth.uid()` while collecting no PII. It is the right primitive for this product, but it has important limits:

- An anonymous user is a real auth user and counts toward auth usage/billing.
- The session lives in browser storage/cookies. Clearing storage or changing devices loses the session.
- There is no built-in "sign in again" without linking an identity or a custom recovery mechanism.
- Anonymous users can be created at scale, so rate limits and abuse controls matter.
- Supabase may clean up anonymous users depending on project settings; the Participant must not depend on the auth user surviving forever.

### 3.2 Participant vs auth user

The domain identity is the **Participant**, not the auth user. `auth_identities` maps `auth.uid()` to `participant_id`. This separation is the core security design:

- Losing an auth session does not delete the Participant.
- Recovery rebinds a new auth user to the same Participant.
- RLS resolves `auth.uid()` to a Participant through a `SECURITY DEFINER` function, never through client-supplied metadata.
- Deleting an auth user cascades only the mapping, not the Participant.

Do not put `participant_id`, role, or entitlement in `user_metadata` and trust it. User metadata is user-editable. Use the database mapping.

### 3.3 Identity creation controls

- Create an auth user only on an explicit **Enter the league** action, not on landing-page load. This reduces bot-created users and avoids tracking visitors.
- Rate-limit identity creation by hashed IP and a global circuit breaker.
- Do not issue a recovery code until the Participant row and mapping commit successfully.
- If recovery-code issuance fails, do not leave a Participant who can score but cannot recover. Either retry or mark the identity incomplete and block scoring until a code is issued.
- Return the alias and recovery code in a response that is not cached (`Cache-Control: no-store`).
- Never log the recovery code or include it in a URL.

### 3.4 Session theft

- Prefer httpOnly, Secure, SameSite=Lax cookies managed by `@supabase/ssr`.
- Do not store auth tokens in `localStorage` if cookie storage is supported.
- Use a strict CSP to reduce XSS. No third-party scripts in the MVP.
- Do not render user-controlled HTML. React escapes text by default. `dangerouslySetInnerHTML` is forbidden for intent, alias, and theme content.
- On recovery, revoke old auth mappings and, where supported, revoke the old auth user's refresh tokens.
- Provide a visible "sign out" that clears cookies and warns that the recovery code is required to return.
- Do not implement "remember me" beyond the Supabase session; there is no password to remember.

### 3.5 Alias security

- Aliases are public. Warning copy must say: do not use your real name, school, employer, email, or phone number.
- Reject URLs, email addresses, phone-number patterns, and reserved staff names.
- Use ASCII-only aliases in v1 to reduce homoglyph impersonation.
- Case-insensitive uniqueness prevents `QuietOtter` vs `quietotter` confusion.
- A blocklist screens slurs and hate terms server-side. Do not ship the full list to the client.
- Alias changes are rate-limited and audited. A changed alias does not rewrite historical snapshots unless a deletion request requires it.
- There is no verified badge in the MVP. Do not imply verification.

---

## 4. Row Level Security requirements

### 4.1 Non-negotiables

1. `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on every table in the `public` schema that contains participant data. (For table owners, `FORCE` prevents accidental bypass.)
2. Every policy is scoped `TO authenticated` or `TO anon` explicitly. Do not rely on default roles.
3. No `USING (true)` policy on a table containing private data.
4. No direct `INSERT`, `UPDATE`, or `DELETE` grants to `authenticated` on `focus_sessions`, `score_awards`, `daily_scores`, `recovery_credentials`, `auth_identities`, `rate_limit_buckets`, or `audit_events`.
5. Reads of private rows are limited to the owner via the auth mapping.
6. `SECURITY DEFINER` functions set `search_path = ''`, fully qualify every object, validate inputs, and check ownership.
7. Revoke `EXECUTE` on all functions from `PUBLIC`; grant only the required roles.
8. The service role is never used in a request path where the user-scoped client can do the job.
9. Definer roles are `NOLOGIN`, `NOINHERIT`, own no tables, and are never granted to `authenticated` or `anon`.
10. `BYPASSRLS` is granted only to the two definer roles in §4.4, never to a client role.

### 4.2 Ownership resolution

Create one helper, owned by `app_identity`:

```sql
create or replace function app.current_participant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ai.participant_id
  from public.auth_identities ai
  where ai.auth_user_id = (select auth.uid())
    and ai.revoked_at is null
  limit 1;
$$;
```

- `REVOKE ALL ON FUNCTION app.current_participant_id() FROM PUBLIC`; grant execute to `authenticated` and `app_competition`. Never grant it to `anon`.
- Return `NULL` when there is no active mapping.
- Never accept a participant ID from the client as proof of identity.
- Policies compare `participant_id = app.current_participant_id()`.
- The helper reads `auth_identities` because its owner, `app_identity`, has `BYPASSRLS` and `SELECT` on that table. The caller does not need either privilege.

Be careful with performance: wrap `auth.uid()` in a subquery (`(select auth.uid())`) so Postgres can cache it, and index `auth_identities.auth_user_id` (the primary key covers it).

### 4.3 Table policy matrix

| Table | Policy | Command | Role | Rule |
|---|---|---|---|---|
| `participants` | read own | SELECT | authenticated | `id = app.current_participant_id()` |
| `participants` | no direct write | INSERT/UPDATE/DELETE | authenticated | denied; use RPC |
| `auth_identities` | no direct access | ALL | authenticated | denied; functions only |
| `recovery_credentials` | no direct access | ALL | authenticated | denied; functions/service only |
| `categories` | read active | SELECT | anon, authenticated | `active = true` |
| `focus_sessions` | read own | SELECT | authenticated | `participant_id = app.current_participant_id()` |
| `focus_sessions` | no direct write | INSERT/UPDATE/DELETE | authenticated | denied; RPC only |
| `focus_session_events` | read own | SELECT | authenticated | `participant_id = app.current_participant_id()` |
| `focus_session_events` | no direct write | INSERT/UPDATE/DELETE | authenticated | denied; RPC only |
| `score_awards` | read own | SELECT | authenticated | `participant_id = app.current_participant_id()` |
| `score_awards` | no direct write | INSERT/UPDATE/DELETE | authenticated | denied; RPC only |
| `daily_scores` | read own | SELECT | authenticated | `participant_id = app.current_participant_id()` |
| `daily_scores` | no direct write | INSERT/UPDATE/DELETE | authenticated | denied; RPC only |
| `scoring_policies` | read active | SELECT | anon, authenticated | `active = true` |
| `rate_limit_buckets` | no access | ALL | anon, authenticated | denied |
| `audit_events` | no access | ALL | anon, authenticated | denied |

`anon` has no access to `participants`, sessions, awards, or recovery. If the leaderboard is public, it goes through a fixed-shape RPC with its own validation and a hard result bound; do not open a broad table policy to make it work.

This matrix describes the client roles only. The definer roles `app_identity` and `app_competition` bypass RLS for the functions they own; their table grants and boundaries are in §4.4.

### 4.4 Security-definer function rules

**Role model (Task 04).** One shared `app_rpc` role is not sufficiently isolated: every function would carry `BYPASSRLS` plus the union of all table grants, so a bug in the public leaderboard function could read recovery hashes. Three roles (identity, session, scoring) over-split the design: `end_focus_session` must finalise the session and award points in one transaction, so session and scoring would need nested definer calls without a meaningful privilege reduction.

Use **two** definer roles. Both are `NOLOGIN`, `NOINHERIT`, `BYPASSRLS`, own no tables, and are not members of `authenticated`.

| Role | Owns | Table grants | Must not access |
|---|---|---|---|
| `app_identity` | `current_participant_id`, `ensure_participant`, `verify_recovery_code`, `create_recovery_reservation`, `redeem_recovery_code`, `rotate_recovery_code`, `change_alias`, `delete_participant` | `participants` (ALL), `auth_identities` (ALL), `recovery_credentials` (ALL), `recovery_reservations` (ALL), `audit_events` (INSERT), `rate_limit_buckets` (ALL), `DELETE` only on `focus_sessions`, `focus_session_events`, `score_awards`, `daily_scores` | `SELECT` on sessions, events, awards, daily scores |
| `app_competition` | `start_focus_session`, `heartbeat_focus_session`, `end_focus_session`, `cancel_focus_session`, `get_leaderboard`, `get_my_position`, `get_private_stats` | `participants` (SELECT, UPDATE `last_seen_at`), `focus_sessions` (ALL), `focus_session_events` (ALL), `score_awards` (ALL), `daily_scores` (ALL), `categories` (SELECT), `scoring_policies` (SELECT), `audit_events` (INSERT), `rate_limit_buckets` (ALL), EXECUTE on `current_participant_id` | `recovery_credentials`, `auth_identities`, `recovery_reservations` |

**Combined privilege boundary.** `app_identity` can read and write all recovery data and mapping data, and can delete competition rows, but cannot read sessions or scores. `app_competition` can read all participants' sessions and awards and write scores, but cannot read recovery data or auth mappings. `BYPASSRLS` means each role's functions bypass row policies; the table grants above are the real limit. A SQL-injection or logic bug is contained to its role's tables, not the whole database.

**Why not one or three.** One role gives every function the union above, including recovery access through the leaderboard path. Three roles split session from scoring, but the score is written inside the end-session transaction; a nested definer call would switch owners without reducing the tables either function needs. Two roles isolate the highest-value secret (recovery) from the highest-traffic path (sessions/leaderboard) at the lowest complexity.

Every function that touches private data must also:

- Be owned by `app_identity` or `app_competition` as mapped above, not by the migration role or `postgres`.
- Set an empty `search_path`.
- Fully qualify schema and table names.
- Validate `auth.uid()` and ownership inside the function. Because the definer bypasses RLS, every caller-scoped function must filter by `app.current_participant_id()` itself.
- Validate all parameters (category exists and active, intent length, period enum, limit bounds, reservation nonce format).
- Return only the columns the caller is allowed to see.
- Avoid dynamic SQL. If dynamic SQL is unavoidable, use `quote_ident` and an allowlist.
- Be idempotent where the API is idempotent.
- Write an audit event for privileged actions.
- Not leak existence through different error messages (use a uniform `not_found` where appropriate).
- Be `REVOKE`d from `PUBLIC` and `anon`; grant `EXECUTE` only to `authenticated` (the public board may also grant `anon` if O-002 approves it).

`REVOKE app_identity, app_competition FROM authenticated;` so no client can `SET ROLE` into a definer role. `current_participant_id()` is the only function both roles execute; it is owned by `app_identity` and granted to `app_competition`.

### 4.5 Public leaderboard projection

The public leaderboard must not expose:

- `participant_id` or `auth_user_id`
- Exact session timestamps
- Intent text
- Recovery status
- Anomaly flags
- Suspension reason
- Daily cap details beyond the public score
- Email, IP, or user agent

Return only alias, score, position, and the period/category label. Session count and active days are private statistics; they must not appear on the public board. If the board is participants-only, require a valid auth session and still return only those fields.

### 4.6 RLS test matrix

For every table, test at least:

1. Participant A can select A's rows.
2. Participant A cannot select B's rows (returns zero rows, not an error that reveals existence).
3. Participant A cannot insert/update/delete directly.
4. `anon` cannot select private rows.
5. A revoked auth identity loses access immediately.
6. A recovered participant's new auth identity can select old history.
7. The old auth identity is denied after recovery.
8. A service-role query can read all rows (test-only).
9. A function called with another participant's session ID returns not-found/forbidden uniformly.
10. A public RPC cannot be coerced into returning private columns via parameters.
11. `SET ROLE app_identity; SELECT ... FROM focus_sessions` is denied; `SET ROLE app_competition; SELECT ... FROM recovery_credentials` is denied.
12. `app_identity` can delete a Participant and all child rows but cannot select sessions or awards; `app_competition` cannot delete a Participant.
13. `authenticated` and `anon` cannot `SET ROLE` to `app_identity` or `app_competition`.
14. `current_participant_id()` works for `authenticated` and from `app_competition`, and is denied to `anon`.
15. The public board returns only alias, score, position, and period/category; it returns no session count, active days, timestamps, or identifiers.
16. Recovery reservations: a second pending reservation for one Participant cancels the first; an expired or consumed nonce is rejected; a replay cannot create a second mapping.

Use `SET LOCAL role` / `request.jwt.claims` in integration tests to simulate users. Do not test RLS only through the UI.

---

## 5. Session manipulation risks

### 5.1 What the client can try

- Submit a fake duration or end time.
- Start a session and leave it running for days.
- Call end repeatedly to double-award.
- Call end and cancel concurrently.
- Create many sessions to bypass one-active or the daily cap.
- Manipulate the local clock.
- Replay an old request.
- Use another participant's session ID.
- Script starts/ends rapidly.
- Open many tabs or devices.
- Use the API directly, outside the UI.

### 5.2 Controls

| Risk | Control |
|---|---|
| Fake duration | Server sets `started_at`/`ended_at`; client duration is ignored and rejected by schema. |
| Left-running session | `expires_at`; expired sessions score zero. |
| Double award | Row lock + terminal-state idempotency + unique `score_awards.session_id`. |
| Concurrent end/cancel | `SELECT ... FOR UPDATE` on the session; first terminal transition wins. |
| Cap bypass | Participant row lock serialises awards; cap checked in the same transaction. |
| Multiple active | Partial unique index `(participant_id) WHERE status='active'`. |
| Local clock | Server returns `server_now`; display only. |
| Replay | `client_request_id` uniqueness for start; end is naturally idempotent. |
| IDOR | Ownership check in RPC + RLS; uniform 404. |
| Rapid cycling | Rate limits + `rapid_start` anomaly flag. |
| Multi-tab | Row lock; one award; UI reconciles. |
| Direct API | Same auth, validation, rate limits, and server authority as the UI. |

### 5.3 What the server deliberately does not do

- It does not trust heartbeats as proof of work.
- It does not capture screenshots, keystrokes, or browser focus.
- It does not require a webcam.
- It does not fingerprint the device.
- It does not promise that a declared session was honest.

The integrity claim is: **the clock and the score are server-authoritative; the work category is honour-declared.** Do not market it as verified work.

### 5.4 Anomaly flags

Flags are private and non-punitive in v1:

- `heartbeat_gap`: >10 minutes between heartbeats.
- `no_heartbeat`: session ended without any heartbeat (may be normal).
- `rapid_start`: several starts/cancels in a short window.
- `over_max`: end arrived in the grace window beyond the maximum.
- `concurrent_tabs`: same session heartbeats from conflicting client IDs (only if a non-identifying tab ID is used).
- `cap_hit`: not suspicious by itself; useful aggregate signal.

Do not store IP addresses or user agents in flags. Flags should be reviewable without becoming a shadow profile.

### 5.5 Voids and suspensions

- A void is an audited action with a reason code, actor type, and timestamp. It excludes the award from aggregates.
- A suspension prevents new session starts and scoring. Its reason is private.
- The participant sees a neutral status ("Your account is suspended. Contact support.") without exposing reviewer identity.
- Appeals are a P1 process; the MVP needs a support contact.
- Never silently change a participant's score. Corrections are visible or at least auditable.

---

## 6. Rate limiting

### 6.1 Goals

- Stop trivial abuse and accidental loops.
- Protect auth, recovery, session, and leaderboard endpoints.
- Avoid a new infrastructure dependency (no Redis in MVP).
- Avoid storing raw IP addresses.

### 6.2 Design

A Postgres-backed fixed-window or token-bucket table:

```text
key = HMAC-SHA-256(daily_pepper, identity + ":" + route + ":" + window)
```

- `identity` is the Participant ID for authenticated actions, otherwise a salted hash of the client IP.
- `daily_pepper` is server-only and rotated daily; old buckets expire.
- The function `consume_rate_limit(key, limit, window_seconds)` performs an atomic upsert/increment and returns allowed/remaining/reset.
- Buckets expire lazily; a maintenance query deletes expired rows.
- If the rate-limit store is unavailable, fail closed for sensitive actions (auth, recovery, session writes) and degrade gracefully for public reads with a conservative in-memory fallback per instance.
- Do not use the raw `x-forwarded-for` value as a key. Use the platform-provided client IP, hash it, and never log it.

### 6.3 The direct PostgREST path

The Supabase publishable key is public. A determined caller can invoke any granted RPC or readable table directly through PostgREST, bypassing Next.js route-level rate limits and validation. Therefore:

- RLS and function grants are the real authorization boundary; Next.js checks are convenience and defence in depth.
- Sensitive lifecycle RPCs must enforce per-Participant limits inside the database (or via a database rate-limit function), not only in the route handler.
- Recovery functions must enforce `failed_attempts`/`locked_until` in the database, so direct calls cannot bypass lockout.
- The public leaderboard RPC must be either participants-only, or granted to `anon` with a hard result bound (top 100, no offset, no search). If it is public, accept that a scraper can call it directly: Postgres cannot hash a client IP on the PostgREST path, so a database IP rate limit is not enforceable. Edge rate limiting applies only to the Netlify route and is bypassable. Do not claim a control that does not exist; treat this as load mitigation and public-data acceptance.
- Never grant a sensitive function to `anon`. Audit `pg_proc` grants and table grants in CI.
- Set statement timeouts and bounded result limits on all exposed read functions.

### 6.4 Proposed limits (PROVISIONAL)

| Action | Limit | Key |
|---|---|---|
| Anonymous identity creation | 5/hour, 20/day | IP hash |
| Session start | 10/hour, 30/day | Participant + IP hash |
| Session end | 20/hour | Participant |
| Heartbeat | 2/minute per session | Participant + session |
| Recovery attempt | 5/hour, 20/day | IP hash + code lookup prefix |
| Recovery code rotation | 3/day | Participant |
| Alias change | 3/day plus 7-day cooldown | Participant |
| Leaderboard read | 60/minute | IP hash (public) |
| Private stats read | 60/minute | Participant |
| Account deletion | 3/day | Participant |
| Report/abuse (P1) | 10/day | Participant |

Supabase Auth also has built-in auth rate limits. Keep them enabled; do not duplicate them in a way that locks out legitimate users.

### 6.4 Response behaviour

- Return `429` with `Retry-After` and a human message.
- Do not reveal whether an identity exists.
- Log only the route, a key prefix, and the limit hit. No raw IP, alias, or code.
- Add a global circuit breaker for identity creation if abuse spikes; surface it to operations.

---

## 7. Recovery-code security

> **Superseded for the MVP on 2026-12-10:** recovery codes are no longer issued or usable. New identity is browser-bound anonymous auth; clearing site data loses access. Legacy recovery rows are retained for now, and recovery RPC execution is revoked. The following controls describe the retired design only.


### 7.1 Requirements

- At least 125 bits of entropy.
- A checksum so typos fail before a database lookup.
- A lookup value that is not the code and is unique.
- A slow hash for verification, with a per-credential salt.
- Constant-time comparison.
- One-time bind: a credential can complete one bind per reservation, and rotation invalidates it. A bind whose new session is lost can be retried after the 5-minute pending window.
- Rate limiting of verification attempts. A wrong code has no credential row to lock, so attempts are counted in a hashed-IP bucket; the credential's `failed_attempts` only covers the rare matched-lookup/failed-slow-hash case.
- A bind-in-progress block: while `redeem_started_at` is set and unexpired, new verifications return the same generic error.
- Uniform errors that do not reveal whether a code, participant, reservation, or lockout exists.
- Never log, analyse, or transmit the plaintext to a third party.
- Display once, with a copy control and a warning that it cannot be shown again.
- Allow rotation from an authenticated session without knowing the old code (the session is proof of ownership).

### 7.2 Storage

```text
code_lookup = HMAC-SHA-256(pepper, normalised_code)
secret_hash = scrypt(normalised_code, salt, N=2^15, r=8, p=1, 32)
```

- Store `code_lookup`, `secret_hash`, `salt`, `version`, `failed_attempts`, `locked_until`, `created_at`, `rotated_at`, `used_at`, `redeem_started_at`, `redeem_expires_at`.
- The `version` increments on every rotation. A reservation records the version it was issued against; a rotation between issue and bind invalidates the reservation.
- Do not store the plaintext, a reversible encryption, or a fast unsalted hash.

**Recovery reservations** (`recovery_reservations`): a random 256-bit nonce stored as a hash, `participant_id`, `credential_version`, `status` (`pending`/`consumed`/`expired`/`cancelled`), `created_at`, `expires_at` (5 minutes), `consumed_at`. A partial unique index enforces at most one `pending` reservation per Participant. A new reservation cancels the previous pending one. Consumption is a single atomic `UPDATE ... WHERE status = 'pending' AND expires_at > now() ... RETURNING`; a replay or expired row updates zero rows and returns the generic error. Expired rows are cleaned lazily; the code remains valid for a new reservation.
- The pepper is separate from the database and from the service-role key. A database-only leak should not make codes instantly crackable; a code leak should not expose the database.
- **OPEN:** pepper rotation. Because plaintext is not stored, rotating the pepper invalidates all lookup values. Options: (a) accept and reissue all codes through a forced recovery flow, (b) store a second encrypted lookup under a key-encryption key, or (c) use a keyed hash with a versioned pepper and keep old peppers available until all codes rotate. Decide before launch.

### 7.3 Redemption sequence

1. Normalise and checksum locally. On failure, consume a rate-limit token and return a generic error.
2. Compute the lookup; fetch the credential; verify the slow hash in constant time. On failure, increment the hashed-IP attempt bucket and return the same generic error. Do not touch the browser session.
3. On success, create the reservation atomically: one pending reservation per Participant (cancel any previous pending one), 5-minute expiry, nonce stored hashed, bound to `participant_id` and the credential's current `version`.
4. Create a fresh anonymous auth user through a dedicated server-side Supabase client with in-memory storage. Do not use the request's cookie-bound client, and do not clear or overwrite the request's cookies. Hold the new user's access token server-side.
5. Call `redeem_recovery_code(nonce)` authenticated as the new user. One transaction:
   - Consume the reservation with `UPDATE ... WHERE status = 'pending' AND expires_at > now()`; zero rows means invalid/expired/replayed.
   - Re-check the Participant binding and credential `version`.
   - Revoke any active Auth Identity for the new auth user, then revoke the Participant's old Auth Identity and insert the new mapping.
   - Set `redeem_started_at` and `redeem_expires_at` (5 minutes); write Recovery Event + Audit Event.
6. Commit, then write the new session cookies to the response. The old browser session and cookies remain valid until this point.
7. The new session calls `rotate_recovery_code`: increment `version`, replace `code_lookup`/`secret_hash`/`salt`, clear the pending bind, and return the new plaintext code once. The old code is invalid on commit.
8. If the rotation response is lost, retry from the new session. If the bind committed but the new session was lost, the pending bind expires after 5 minutes; the old code can then rebind, revoking the orphan mapping.
9. Revoke the old auth user's refresh tokens in the server layer after commit, best effort. Do not attempt an HTTP call to the GoTrue admin API from inside the database transaction.
10. Never return the participant's private history in the recovery response; redirect to the dashboard after the new session is established.

**Failure behaviour:** a failure before step 6 leaves the old session and cookies untouched and the old code valid. A failure between 6 and 7 leaves the new session active and the old code valid until rotation; retry rotation. A failure at 6 (cookie write) leaves the new mapping in place but the browser without the new session; after the 5-minute pending window, retry with the old code. No phase can sign a logged-in user out on a typo.

### 7.4 Abuse scenarios

- **Phishing:** the UI warns that Focus League will never ask for the code in chat or email. There is no email. The code is only entered on the official recovery page.
- **Shoulder surfing:** the code is masked by default with a reveal control; the warning advises storing it in a password manager or offline.
- **Screenshot/clipboard:** the code is shown once; the UI cannot prevent screenshots. The warning is explicit.
- **Brute force:** 125 bits plus hashed-IP rate limits make online guessing infeasible. Do not describe the credential-level lockout as a wrong-code control; it cannot fire when the lookup misses.
- **Reservation replay:** the nonce is unique and stored hashed; consumption is atomic and bound to the credential version. A replayed or expired reservation returns the generic error and changes nothing.
- **Multiple outstanding tokens:** a partial unique index allows one pending reservation per Participant; a new verification cancels the previous one. A bind-in-progress blocks new verifications until rotation or expiry.
- **Abandoned bind:** the pending window is 5 minutes; the old code remains valid until rotation, so a lost session is recoverable by retrying.
- **Database leak:** slow hashes + pepper make offline cracking expensive. Argon2id is preferable if a dependency is approved; Node's built-in scrypt is the no-dependency default.
- **Insider:** recovery credentials are not readable through the app; service-role access is audited and restricted. `app_competition` has no access to recovery tables; only `app_identity` does.

---

## 8. Privacy boundaries

### 8.1 Data collected

| Data | Purpose | Public? | Retention |
|---|---|---|---|
| Alias | Public identity | Yes | Until deletion |
| Auth user ID | Identity mapping | No | Until mapping revoked/deleted |
| Participant ID | Internal key | No | Until deletion |
| Theme preference | Personalisation | No | Until deletion |
| Timezone | Personal stats display | No | Until deletion |
| Session category | Scoring/leaderboard | Category is public only in aggregate/filter | Until deletion |
| Private session log | Session notes | **Never** | Until deletion |
| Session timestamps/duration | Scoring/anti-abuse | Aggregate only | Until deletion |
| Score awards | Leaderboard/stats | Public score/rank | Until deletion or void |
| Recovery hashes | Account recovery | No | Until rotation/deletion |
| IP hash | Rate limiting | No | Short-lived (≤ 24–48 h) |
| Audit events | Integrity/security | No | 90 days (provisional) |
| Error logs | Operations | No | 30 days (provisional) |

### 8.2 Not collected

- Real name, email, phone, address, birth date.
- School, employer, government ID.
- Precise geolocation.
- Contacts, calendar, files, microphone, camera.
- Browser fingerprint, canvas fingerprint, fonts list, installed extensions.
- Cross-site browsing history.
- Advertising identifiers.
- Payment data in the MVP.

### 8.3 Cookies and local storage

- Supabase auth cookies: necessary, httpOnly/secure where supported, SameSite=Lax.
- Theme preference: a small first-party cookie and/or localStorage. Not used for tracking.
- No advertising or analytics cookies in the MVP.
- A cookie notice is still required in some jurisdictions; keep the surface minimal and document it.
- Clearing site data loses the auth session; the recovery code is the way back.

### 8.4 Leaderboard privacy

- The alias is public by design. Warn before customisation.
- The public board shows only alias, score, position, and period/category label. Do not show session count, active days, exact session times, intent, or category history.
- Session count and active days are private statistics; they enable a longitudinal work-pattern profile of a persistent alias.
- Do not allow searching by real name (none exists).
- Do not expose `participant_id` in URLs, JSON, or HTML.
- Treat alias + score as public data, but do not build a profile page around it in the MVP.
- A participant can delete their data; derived public projections must be removed/recomputed.
- Public top-100 data can still be scraped, screenshot, and correlated with outside information. The control is access cost and load, not secrecy.

### 8.5 Logging

- Log request ID, route, status, latency, error code, and a hashed participant reference.
- Never log: intent, alias, recovery code, auth token, cookie, raw IP, full request body, or authorization header.
- Scrub query strings that might contain a code.
- Set log retention and access controls.
- If error tracking is added, configure `beforeSend` to remove PII and disable request-body capture.

### 8.6 Data subject rights

The MVP should support:

- **Access/export:** a private JSON export of the participant's data (P1; can be manual at launch).
- **Deletion:** hard delete of private data; public projections removed. Self-service deletion is blocked while an account is suspended or under review for at most 30 days; support-mediated deletion remains available. Only a random-reference deletion audit record (no Participant ID, alias, auth ID, IP, or code) is retained for 90 days.
- **Correction:** alias/timezone changes; score corrections via support/audit.
- **Objection:** no marketing processing exists in the MVP.
- **Portability:** the export is machine-readable.

Legal review must confirm the applicable jurisdictions (GDPR, UK GDPR, CCPA/CPRA, etc.) and the minimum age.

### 8.7 Retention (PROVISIONAL)

- Participant data: until deletion.
- Recovery reservations: 5 minutes; expired rows purged within 24 hours.
- Pending recovery bind: 5 minutes.
- Rate-limit buckets: ≤ 48 hours.
- Audit events: 90 days, then aggregate/anonymise. A deletion audit record contains only a random reference and timestamp.
- Application logs: 30 days.
- Backups: provider default; document the window. Deletion from backups follows the provider's restore cycle; state this in the privacy notice.
- Anomaly flags: 90 days or until review, whichever is shorter.

### 8.8 International transfers

- Supabase and Netlify regions must be chosen and documented.
- If serving the EU/UK, confirm the data processing agreement and transfer mechanism.
- Avoid unnecessary third-party processors in the MVP.

---

## 9. Application security controls

### 9.1 Security headers

Set at the edge/middleware and in `next.config` where appropriate:

```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-<random>' 'strict-dynamic'; style-src 'self' 'nonce-<random>'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
```

Notes:

- A nonce-based CSP is required for the pre-paint theme script. Avoid `unsafe-inline` for scripts.
- If a style requires inline CSS variables for theme preview, use a nonce or a CSSOM property rather than `unsafe-inline`.
- Verify the CSP with the browser console and automated tests; a broken CSP that blocks the app is a release blocker.
- Implementation status (2026-12-11, Phase 1B): headers ship via `netlify.toml` with CSP in **report-only** mode. Enforcing the nonce policy above requires middleware nonce generation plus propagation to the pre-paint theme script, verified in a real browser before enforcement. The theme script text is constant (so it is hashable), but Next.js inline scripts still need the per-request nonce; do not enforce with `'unsafe-inline'` gaps untested.
- Do not add third-party domains to `connect-src` without a privacy review.

### 9.2 CSRF

- SameSite=Lax cookies plus explicit `Origin`/`Sec-Fetch-Site` validation on every non-GET route and Server Action.
- Do not rely on a custom header alone; a same-origin script can set one.
- Server Actions have framework protections; verify them and keep the origin check.
- Reject cross-site form posts and JSON requests with a missing/incorrect origin.

### 9.3 XSS

- React escapes text. Never use `dangerouslySetInnerHTML` for participant content.
- Sanitise any future Markdown with a strict allowlist and no raw HTML.
- Theme artwork is authored/static; do not render participant-supplied SVG.
- Avoid `eval`, `new Function`, and dynamic script injection.
- Set `Content-Type: application/json` on API responses and `X-Content-Type-Options: nosniff`.

### 9.4 IDOR and authorization

- Every session/stat/recovery route checks ownership in the application **and** the database.
- Use UUIDs, but do not treat unguessable IDs as authorization.
- Return 404 for another participant's resource rather than 403 where existence is sensitive.
- Do not expose internal sequential IDs.
- Test with two participants in integration and E2E.

### 9.5 SQL injection

- Use parameterised queries/RPC arguments.
- No string interpolation of user input into SQL.
- Validate enum-like parameters against allowlists.
- `SECURITY DEFINER` functions must not accept a schema/table name from the client.
- Run a database linter/advisor if available.

### 9.6 Open redirects

- Allowlist post-login/post-recovery destinations (`/dashboard`, `/focus/...`, `/settings`).
- Reject absolute URLs and protocol-relative URLs.
- Never redirect to a `returnTo` value without validation.

### 9.7 Secrets

- `SUPABASE_SECRET_KEY`/service role, recovery pepper, rate-limit pepper, and any cron secret are server-only.
- Never prefix a secret with `NEXT_PUBLIC_`.
- Validate env at boot; fail closed.
- Use separate secrets per environment.
- Rotate on suspected exposure; revoke old keys.
- Enable secret scanning in CI and GitHub.
- Do not commit `.env` files. Provide `.env.example` with names and placeholders only.
- Do not print secrets in error messages, logs, or build output.
- Exposure record (2026-12-11): local Supabase CLI credentials under `supabase/.temp/` were previously committed and pushed (commit `657f5f1`). They were untracked and ignored in Phase 1A; history was **not** rewritten. The file classifies as local-stack generated material (Docker-internal URLs), but hosted credentials must be compared by the owner before assuming no rotation is needed — safe comparison checklist and rotation triggers are in `HANDOFF.md`. If any hosted credential matches, rotate it (JWT secret, service-role and publishable keys, DB password) and update every environment that referenced it.

### 9.8 Dependencies

- Minimal dependency surface.
- Lockfile committed.
- Dependabot/Renovate for security updates.
- `npm audit` in CI; no high/critical without an approved, time-boxed exception.
- Review install scripts and new transitive dependencies.
- Pin GitHub Actions by commit SHA where possible.
- Generate an SBOM before public launch (P1).

### 9.9 File uploads

None in the MVP. If theme artwork or avatars are added later, require type/size validation, image re-encoding, malware scanning, and a separate storage bucket with strict policies. Do not serve user uploads from the app origin without a CSP and content-disposition review.

---

## 10. Operational security

### 10.1 Access

- Production database access is limited to named operators with MFA.
- Service-role keys are stored in Netlify/Supabase secret managers, not in a password manager shared note.
- No production data in local or preview environments.
- Admin actions (void, suspend, delete) require an authenticated operator and an audit record. The MVP may implement these as SQL runbooks rather than a UI, but the audit requirement remains.
- Break-glass access is logged and reviewed.

### 10.2 Backups and recovery

- Daily automated backups in MVP.
- Test a restore before launch.
- PITR before paid launch or significant user data.
- Document RPO/RTO and the deletion-in-backups policy.
- Encrypt backups at rest (provider default) and restrict access.

### 10.3 Incident response

1. Contain: revoke keys, disable the affected route/feature, rotate secrets.
2. Assess: scope, data categories, participants affected, integrity impact.
3. Eradicate: patch, migrate, invalidate sessions.
4. Recover: restore, verify RLS, monitor.
5. Notify: follow legal requirements and the privacy notice; do not hide a breach.
6. Review: blameless post-mortem, add regression tests, update docs.

Keep an incident log with timestamps and decisions, but do not copy private data into it.

### 10.4 Monitoring and alerts

- Spike in 401/403/429.
- Spike in recovery failures.
- Award transaction errors or cap anomalies.
- Leaderboard query latency.
- Database connection saturation.
- Unusual identity creation volume.
- CSP violation reports (if collected) with privacy-preserving aggregation.

Alerts must not include intent, alias, code, or token values.

---

## 11. Security acceptance criteria

The MVP is not launch-ready until all of the following are true:

- [ ] RLS enabled and forced on every private table; policy tests pass for two participants and `anon`.
- [ ] Two definer roles (`app_identity`, `app_competition`) are `NOLOGIN`/`BYPASSRLS`, own no tables, and are not granted to clients. `app_identity` cannot select sessions/awards; `app_competition` cannot read recovery tables.
- [ ] No direct writes to sessions/awards for `authenticated`; all lifecycle writes go through reviewed RPCs.
- [ ] Service-role key is absent from the client bundle, source maps, logs, and error reports.
- [ ] Client-submitted duration is ignored; server timestamps are the only source.
- [ ] Double end, concurrent end, cap race, and expiry race tests pass.
- [ ] Recovery code is high-entropy, hashed, rate-limited, and rotates after a verified bind.
- [ ] Recovery uses a single-use reservation: one pending per Participant, 5-minute expiry, Participant and credential-version binding, atomic consumption, replay rejection, and no browser sign-out before commit.
- [ ] Scoring tests pass for 29/30/31 minutes and 289/290/300 minutes; continuous and fragmented 180-minute days both score 190.
- [ ] Recovery does not reveal whether a code/participant/reservation exists.
- [ ] Suspended accounts cannot self-delete for up to 30 days; support-mediated deletion remains available.
- [ ] Security headers and CSP pass automated checks; no `unsafe-eval`; script nonce works.
- [ ] CSRF origin checks are enforced on all mutations.
- [ ] Rate limits are active on identity, session, recovery, alias, and leaderboard routes.
- [ ] Logs contain no intent, alias, recovery code, token, cookie, or raw IP.
- [ ] No fingerprinting, session replay, ad pixel, or third-party analytics is present.
- [ ] Deletion removes private rows and public projections.
- [ ] Backups and a restore drill are documented.
- [ ] A privacy notice and terms draft exist and are reviewed.
- [ ] A penetration test or independent security review has been completed before public launch (recommended; required for a public launch with real users).

---

## 12. Residual risks accepted in the MVP

1. **Sybil identities.** A determined person can create multiple anonymous accounts. Rate limits and manual review reduce casual abuse but do not eliminate it. Fingerprinting would harm privacy; do not adopt it without a explicit product decision.
2. **Honour-declared categories.** A participant can log non-qualifying work with a plausible intent. The MVP does not verify the work. The product must not claim verified productivity.
3. **Recovery code loss.** A lost code plus lost session means data is unrecoverable. This is a deliberate privacy trade-off, not a bug.
4. **No email/phone.** Cross-device continuity depends on the code. Adding email later changes the privacy model.
5. **Anonymous auth lifecycle.** Supabase may clean up anonymous users; the Participant mapping must survive, and recovery must work. Monitor auth-user deletion behaviour.
6. **Shared devices.** A recovery code or active session on a shared device can be used by another person. The UI warns; the user is responsible for signing out.
7. **Legal age/compliance.** The age gate and privacy notice need legal review; the engineering controls are necessary but not sufficient.

---

## 13. Open security decisions

1. Recovery pepper rotation strategy. **Deferred to pre-launch** (owner-approved MVP defaults, 2026-12-10): MVP uses one versioned, environment-scoped pepper; a rotation strategy must be decided before public launch.
2. Recovery hashing: **decided** (owner-approved MVP defaults, 2026-12-10) — scrypt (no dependency), parameters in §7.2.
3. Whether the leaderboard is public to signed-out visitors; if yes, add scraping controls and a public rate limit.
4. Whether to add Cloudflare Turnstile or another CAPTCHA for identity creation. It adds a third-party processor and a privacy cost; prefer rate limits first.
5. Whether to enable Supabase CAPTCHA for anonymous auth.
6. Audit log retention and who can read it.
7. Whether a support contact can verify ownership without a recovery code (answer should be no).
8. Whether to add error tracking (Sentry) with scrubbing, or rely on provider logs for the MVP.
9. Whether to implement a formal admin console or use audited SQL runbooks at launch.
10. Whether voluntary deletion should have a short cooling-off period. Suspended-account deletion is settled: blocked for at most 30 days, support-mediated.
11. Whether the public leaderboard requires authentication (O-002). If it remains anon, scraping is accepted; if auth-only, per-identity limits and suspension become available.
