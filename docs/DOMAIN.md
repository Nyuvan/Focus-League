# Focus League — Domain Model

**Status:** Task 01 deliverable. Pre-implementation.
**Purpose:** Define the language, entities, lifecycles, scoring rules, leaderboard calculations, edge cases, and invariants that every implementation must preserve.

This document is deliberately implementation-agnostic in language but concrete enough to design the database and application modules. Where a rule is not confirmed by the product brief, it is marked **PROVISIONAL**. The canonical decision list is in `DECISIONS.md`.

---

## 1. Ubiquitous language

Use these terms exactly in code, schemas, tests, UI copy, and discussions. Do not substitute "user" for `Participant`, "timer" for `Focus Session`, or "rank" for `Leaderboard Position` unless the context is explicitly a third-party concept.

### Identity

**Participant**
A person competing in Focus League, represented by a stable internal `participant_id`. A Participant owns sessions, scores, a private recovery credential, and a theme preference. A Participant is not an auth user. It survives auth-session loss through recovery.

*Avoid:* user, account, member, player.

**Alias**
The public, non-identifying name of a Participant, for example `Quiet-Otter-4821`. An Alias is unique (case-insensitive) and is the only identity shown on leaderboards.

*Avoid:* username, handle, nickname, display name.

**Auth Identity**
A Supabase anonymous auth user (`auth.users.id`) mapped to exactly one Participant while active. A Participant may have historical revoked Auth Identities after recovery. The mapping is the bridge between Supabase RLS and the domain.

*Avoid:* login, account, session (ambiguous).

**Recovery Credential**
A one-time, high-entropy secret that proves ownership of a Participant when the browser auth session is lost. Only a lookup hash and a slow hash are stored. It is never the Participant's password and never an email.

*Avoid:* password, backup code, token.

**Recovery Event**
An audit record of a recovery attempt or successful rebind. It contains no plaintext code and no raw IP address.

### Competition

**Category**
One of the four qualifying domains: `cp-dsa`, `open-source`, `ai-ml`, `speaking`. A Category has a public name, description, examples, exclusions, and an active flag. Categories are server-controlled; the client does not invent them.

**Session Intent**
A legacy optional private statement associated with a Focus Session. It is not collected by the current start flow, is not required for eligibility or scoring, and is never public.

*Avoid:* task, goal, note, description.

**Focus Session**
A continuous, server-timed block attached to one Participant and one Category. A Focus Session is the unit of competition. It has a lifecycle, a server-observed duration, and an optional score award. A written intent is not required.

*Avoid:* timer, pomodoro, work block, entry.

**Qualifying Session**
A Focus Session that satisfies every eligibility rule and therefore receives a score (which may be zero only because the daily cap was reached). A session can be completed but not qualifying if it is too short, expired, cancelled, or voided.

**Session Duration**
The whole seconds between the server's `started_at` and `ended_at`, floored. It is never supplied by the client.

**Session Result**
The participant-facing outcome of a finalised session: status, duration, raw points, awarded points, cap applied, scoring version, and a plain-language explanation.

**Daily Score**
The sum of points awarded to a Participant's sessions whose scoring date is a given UTC date. The daily cap applies to this sum.

**Score Award**
An immutable record that a finalised Focus Session earned a specific number of points under a specific Scoring Policy version. A session has at most one Score Award. Corrections are separate adjustment events, never silent edits.

**Daily Cap**
The maximum points a Participant can be awarded in one UTC day across all Categories. Proposed v1: 300 points.

**Active Day**
A UTC date on which a Participant has at least one Qualifying Session with awarded points > 0. Used in private statistics and as a display signal, not as a score multiplier.

**Leaderboard Period**
A bounded UTC interval for competition: a day or an ISO week.

**Leaderboard Scope**
The aggregation dimension: `overall` or a specific Category.

**Leaderboard Position**
The competition rank of a Participant within a Period and Scope. Ties share a position. A Participant with zero points is unranked.

**Leaderboard Entry**
The public row for a Participant: Alias, score, position, and period/category label. Session count and active days are private statistics and never appear in a public projection. The row contains no `participant_id`.

**Anomaly Flag**
A private operational marker attached to a session or participant when server-observed behaviour looks unusual (heartbeat gap, rapid start/end cycling, unusual concurrency). A flag is not proof of cheating and does not automatically void a session in v1.

**Void**
An explicit, audited administrative decision that a finalised session no longer counts. It creates an adjustment; it does not rewrite history silently.

**Suspension**
An explicit administrative state that prevents a Participant from starting or scoring new sessions. It does not delete data.

### Presentation

**Theme**
A complete visual world that supplies values for the shared design-token contract: NEXUS, SKETCHBOOK, FOREST, UKIYO, MINIMAL. A Theme changes typography, colour roles, surfaces, borders, radii, shadows, texture, states, and motion character. It does not change information architecture or interaction semantics.

**Theme Preference**
The Participant's selected Theme. Persisted on the Participant after entry; stored locally before entry. The default is MINIMAL.

**Design Token**
A named semantic value in the shared contract, for example `--color-surface` or `--font-display`. Components consume semantic tokens, never raw theme values.

### Operations

**Scoring Policy**
A versioned, server-side configuration and algorithm that determines points. It is public and transparent. A Focus Session records the policy version active at its start.

**Audit Event**
An append-only operational record of a privileged or integrity-relevant action. It contains actor type, action, entity reference, and minimal metadata. It never contains recovery codes, auth tokens, or intent text.

**Rate Limit Bucket**
A short-lived counter keyed by a hashed identity and route, used to throttle abuse without storing raw IP addresses.

---

## 2. Entity relationships

```mermaid
erDiagram
    PARTICIPANT ||--o{ AUTH_IDENTITY : "has active/revoked"
    PARTICIPANT ||--|| RECOVERY_CREDENTIAL : "owns"
    PARTICIPANT ||--o{ FOCUS_SESSION : "starts"
    PARTICIPANT ||--o{ SCORE_AWARD : "earns"
    PARTICIPANT ||--o{ DAILY_SCORE : "aggregates"
    CATEGORY ||--o{ FOCUS_SESSION : "classifies"
    CATEGORY ||--o{ SCORE_AWARD : "attributes"
    FOCUS_SESSION ||--o{ FOCUS_SESSION_EVENT : "emits"
    FOCUS_SESSION ||--o| SCORE_AWARD : "produces"
    PARTICIPANT ||--o{ AUDIT_EVENT : "may be actor/subject"
    SCORING_POLICY ||--o{ FOCUS_SESSION : "governs"
```

### Ownership rules

- A `Participant` is the aggregate root for identity, sessions, scores, and preferences.
- An `AuthIdentity` is a mapping, not an owner. Deleting an auth user must not delete the Participant's history; recovery is the supported path after auth loss. Database foreign keys from `auth_identities.auth_user_id` to `auth.users(id)` may cascade only the mapping, never the Participant.
- A `FocusSession` belongs to exactly one Participant and one Category.
- A `ScoreAward` belongs to exactly one FocusSession and is immutable.
- A `DailyScore` is a derived aggregate per Participant per UTC date. It may be recomputed from Score Awards; it is a read optimisation, not a second source of truth.
- `LeaderboardEntry` is a projection, not a stored entity in the MVP. If historical snapshots are added later, they store an alias snapshot and no private identifiers.

---

## 3. Participant identity and recovery

### 3.1 Identity creation

1. A visitor chooses **Enter the league**. No auth user is created on passive page load.
2. The server creates a Supabase anonymous auth user.
3. In one transaction, the server creates a `Participant` and an active `AuthIdentity` mapping.
4. The server generates an Alias and a Recovery Credential.
5. The plaintext Recovery Credential is returned once and rendered with a copy control and a warning. Only hashes are stored.
6. If any step fails, the transaction rolls back and the client receives a retryable error. An orphan auth user is acceptable; it can be cleaned up by a maintenance task, but no Participant is left half-created.

### 3.2 Alias rules

**PROVISIONAL:**

- Generated format: `Adjective-Noun-NNNN`, ASCII letters and digits, for example `Quiet-Otter-4821`.
- Length: 3–32 characters; generated aliases target 12–24.
- Allowed custom characters: ASCII letters, digits, hyphen, underscore, and single spaces. No emoji, URLs, email addresses, or Unicode confusables in v1.
- Case-insensitive uniqueness. Display preserves the participant's capitalisation.
- Reserved words and staff-impersonation patterns are rejected: `admin`, `moderator`, `focusleague`, `support`, `system`, and obvious variants.
- A blocklist screens slurs, hate terms, and sexual content. The blocklist is server-side and not enumerable from the client.
- Changes: **OPEN**; provisional limit is one change per 7 days, plus the initial generated alias. The UI explains the cooldown.
- An Alias is public. The UI warns participants not to use a real name, school, employer, email, or phone number.

### 3.3 Recovery credential format

> **Superseded for the MVP on 2026-12-10:** recovery codes, recovery reservations, and code rotation are no longer part of the participant experience. New identities are browser-bound; clearing site data or moving to another device loses access. Existing recovery rows are retained, but recovery RPCs are revoked and new credentials are not issued. The following recovery details are historical design context only.


**PROVISIONAL:**

- Prefix `FL1-` for versioning.
- 25 characters from Crockford Base32 (excluding `I`, `L`, `O`, `U` to reduce confusion), displayed in five groups of five: `FL1-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`.
- Entropy: 24 payload characters × 5 = 120 bits (the 25th character is a checksum). Generated with a cryptographically secure random source.
- Normalisation: uppercase, strip spaces and hyphens, map ambiguous characters according to Crockford rules, then validate the checksum. Include a checksum character so obvious typos fail before a database lookup.
- A lookup value is `HMAC-SHA-256(server_pepper, normalised_code)`, stored as `bytea` with a unique constraint.
- A secret hash is `scrypt(normalised_code, salt, N=2^15, r=8, p=1, 32 bytes)`, stored with its salt. The server compares in constant time.
- The pepper is server-only, environment-scoped, and rotatable. Rotation requires a migration path for existing lookup values; because the plaintext code is not stored, a pepper rotation invalidates old codes unless a keyed re-wrap strategy is designed. **OPEN:** decide whether to support pepper rotation in MVP or accept that a pepper compromise requires reissuing all codes.
- The plaintext code is never logged, never sent to analytics, and never stored in a cookie or localStorage.

### 3.4 Recovery flow

Recovery is a three-phase atomic protocol: **verify → bind & rotate → idempotent session delivery**.

1. The participant enters a code on the recovery page. Their current browser session, if any, remains active.
2. The server normalises and checksums the code. Invalid format returns the same generic error and consumes a rate-limit token.
3. The server fetches the credential by lookup and verifies the slow hash in constant time. A wrong code increments a hashed-IP attempt bucket.
4. On success, the server creates a **recovery reservation**: a random 256-bit nonce, stored as a hash, bound to `participant_id`, the credential's current `version`, and an expiry of 5 minutes. At most one pending reservation exists per Participant; creating a new one cancels any previous pending reservation.
5. The server creates a fresh anonymous auth user through a dedicated server-side Supabase client with in-memory storage, without touching browser cookies.
6. The server calls `redeem_recovery_code(nonce)`: in **one atomic transaction**, it:
   - Consumes the reservation with a single `UPDATE ... WHERE status = 'pending' AND expires_at > now()` (zero rows means invalid, expired, or replayed);
   - Re-checks the credential `version` the reservation was issued against;
   - Revokes the Participant's old Auth Identity and binds the new Auth Identity;
   - Sets the credential's redeem window (5 minutes) and writes Recovery Event and Audit Event.
   No plaintext code or session token is stored in the reservation row.
7. The server writes the new session cookies. The old browser session remains valid until this point.
8. The new session then rotates the credential (`rotate_recovery_code`): version increments, lookup/hash/salt are replaced, and the new plaintext code is returned once. The old code is invalid from that commit. If the rotation response is lost, the still-valid new session retries rotation from Settings; the old code remains valid until rotation commits, and a bind-in-progress block prevents new verifications during the redeem window.
9. After the 5-minute redeem window expires, the pending bind lapses: the old code remains valid and can be verified again for a new reservation, revoking any orphan mapping. Replays with expired, unknown, or consumed reservations fail closed. A failure before step 6 commit leaves the old session and code intact; no phase can sign a participant out on a typo.

### 3.5 Recovery invariants

- A Recovery Credential belongs to exactly one Participant. It is invalidated atomically upon successful bind; once a bind commits, the old code can never be reused, preventing replay and account takeover.
- A Recovery Reservation is single-use, bound to one Participant and one credential `version`, expires after 5 minutes, and supports idempotent re-delivery of session cookies if delivery is interrupted.
- A Participant has at most one active Auth Identity at a time.
- An Auth Identity is never shared between Participants.
- The old browser session remains valid until the new mapping transaction commits. A failed verification or bind never signs the participant out.
- A recovery never exposes another Participant's private data, even if the browser previously held a different identity.
- If the browser's current Participant has unsynced local state, recovery warns that the current anonymous identity will be replaced once the bind commits. Its server-side data remains owned by its own recovery code; it is not deleted.
- Losing both the browser session and the recovery code means the Participant's data is unrecoverable by design. This is stated before entry and again when the code is issued.

### 3.6 Account deletion

**PROVISIONAL:** deletion hard-deletes the Participant and cascades Auth Identities, Recovery Credential, Recovery Reservations, Focus Sessions, Score Awards, Daily Scores, and private preferences. Public leaderboard projections are recomputed without the Participant. If historical snapshots exist, they must be purged or anonymised within 30 days. The privacy notice must state this before deletion.

Deletion is irreversible. The confirmation requires typing the Alias (not a generic "delete"). A cooling-off period remains **OPEN**; provisional default is immediate deletion with a typed confirmation, because retaining data against the user's request is a privacy cost.

**Suspended accounts:** self-service deletion is blocked while `status = 'suspended'` or the account is under review. The UI directs the participant to support. Support may delete after recording the case. The block lasts at most 30 days, after which self-service deletion is available. This prevents immediate delete-and-re-enter evasion while preserving a deletion path. A voluntary deletion followed by re-entry creates a new Participant with no history; that is allowed and is not treated as evasion.

**Minimum retention:** only a deletion audit record with a random reference — no Participant ID, alias, auth ID, IP, or recovery code — is kept for 90 days. Backups follow the provider restore cycle and are disclosed in the privacy notice. Rate-limit buckets expire within 48 hours; no suspension marker or IP hash survives deletion.

---

## 4. Focus Session lifecycle

### 4.1 States

| State | Meaning | Scored? | Terminal? |
|---|---|---|---|
| `active` | Started; the server clock is running; the participant may end or cancel. | No (not yet) | No |
| `completed` | Ended by the participant within the allowed window. A Score Award is created. | Yes, possibly 0 due to cap | Yes |
| `too_short` | Ended before the minimum duration. | No | Yes |
| `cancelled` | Explicitly abandoned by the participant before completion. | No | Yes |
| `expired` | Not ended before `expires_at`; closed by the server. | No | Yes |
| `voided` | A completed session was later voided by an administrator. | No (award reversed/adjusted) | Yes |

A completed session that hits the daily cap remains `completed` with `points_awarded = 0` and `cap_applied = true`. `completed` does not imply points > 0.

### 4.2 State machine

```mermaid
stateDiagram-v2
    [*] --> active: start (server creates)
    active --> completed: end (duration >= min)
    active --> too_short: end (duration < min)
    active --> cancelled: cancel
    active --> expired: now > expires_at
    completed --> voided: admin void (audited)
    too_short --> [*]
    cancelled --> [*]
    expired --> [*]
    completed --> [*]
    voided --> [*]
```

Illegal transitions are rejected, not silently ignored:

- `completed` → `completed` is idempotent and returns the same result; it does not create a second award.
- `completed` → `cancelled` is forbidden.
- `expired` → `completed` is forbidden; a late end request cannot resurrect an expired session.
- `voided` → anything is forbidden. A correction is a new adjustment, not a state reversal.

### 4.3 Start

**Input:** category ID and optional client request ID. A private session log of up to 1000 characters may be entered during the timer and is saved when the session ends.

**Server behaviour (one transaction):**

1. Authenticate the request and resolve the active Participant from `auth.uid()`.
2. Reject if the Participant is suspended or deleted.
3. Reject if the Category is inactive or unknown.
4. Session notes are optional, limited to 1000 characters, and stored only on the private session record when the session ends. They are never included in events or public views.
5. Expire any stale `active` session for this Participant whose `expires_at < now()`. This is lazy expiry and removes the need for a global cron in the MVP.
6. Enforce one active session with a partial unique index and a row lock.
7. Create the session with `started_at = clock_timestamp()`, `expires_at = started_at + 180 minutes + 5 minutes grace`, and status `active`. `scoring_version` stays null until finalisation, when it is set to the policy active at `ended_at`.
8. Insert a `started` event.
9. Return the session ID, server time, start time, expiry, and rules summary.

**Idempotency:** `(participant_id, client_request_id)` is unique. A retry with the same ID returns the existing session rather than creating a second one.

**Rate limit:** proposed 10 starts/hour and 30 starts/day per Participant, plus a per-IP-hash cap. Starting and immediately cancelling repeatedly is flagged.

### 4.4 Heartbeat

**Input:** session ID. **Output:** server time, elapsed seconds, remaining seconds, status.

- Updates `last_heartbeat_at` and optionally appends a sampled event (not every heartbeat, to avoid write amplification).
- Never extends `expires_at`.
- Never changes duration or score.
- A gap greater than 10 minutes between heartbeats adds `heartbeat_gap` to `anomaly_flags`. This is a signal, not an automatic void.
- Heartbeats are rate-limited (for example 2/minute/session) and are safe to omit; the timer still derives elapsed time from `started_at`.

### 4.5 End

**Input:** session ID, optional client request ID. No duration is accepted. If a client sends a duration, it is ignored and logged only as a schema violation (never trusted).

**Server behaviour (one transaction):**

1. Lock the session row `FOR UPDATE`.
2. If status is already terminal, return the existing result (idempotent).
3. If status is `active` and `now() > expires_at`, transition to `expired`, insert an event, and return "expired".
4. Compute `duration_seconds = floor(ended_at - started_at)` using server timestamps.
5. If `duration_seconds < 1800`, transition to `too_short`, insert an event, and return 0 points.
6. Otherwise transition to `completed`, set `ended_at`, clamp the scored duration to `min(duration_seconds, 10800)` if the end arrived within the 5-minute grace, and ask the scoring module to award points.
7. Scoring locks the Participant row, sums the day's awarded points, computes the raw session points under the session's Scoring Policy version, awards `min(raw, 300 - already_awarded)`, records `cap_applied`, and inserts a Score Award and a Daily Score update.
   - `duration_seconds` stores the **effective** (clamped) duration used for scoring. The actual elapsed time remains derivable from `started_at` and `ended_at`; it is not trusted as a score input.
8. Insert a `completed` event and a `score_awarded` event with the awarded points (no private session log text).
9. Return the Session Result.

**Idempotency:** a repeated end returns the stored result. The unique `score_awards.session_id` constraint is the final guard against double awards.

### 4.6 Cancel

Allowed only from `active`. Sets status `cancelled`, `ended_at = now()`, `points_awarded = 0`, inserts an event. No score award. A cancel after expiry returns `expired`, not `cancelled`.

### 4.7 Expiry

- `expires_at = started_at + max_duration + grace`.
- Expiry is evaluated lazily on start, end, heartbeat, session read, and leaderboard/stat read for the participant. A global cron is not required for correctness.
- If a background job exists later, it may close expired sessions for hygiene, but the state transition must be idempotent.
- An expired session never scores, even if the participant later claims they worked the whole time. The product rule is: end before expiry.

### 4.8 Reconnect and multiple tabs

- The server is the source of truth. Any tab with the same Auth Identity can read the active session and end it.
- Starting a second session while one is active returns the active session with a `409 active_session_exists` code and its details, so the UI can offer "Return to session" rather than creating a duplicate.
- Multiple tabs may both call end; the row lock and idempotent terminal state ensure one award.
- A second device with the same recovered identity can see the active session, but recovery revokes old auth mappings; this is intentional. Cross-device simultaneous use is not a goal.

---

## 5. Scoring concepts

### 5.1 Scoring Policy

A Scoring Policy is a versioned configuration plus a deterministic algorithm. It is public. The server is the only executor. A Focus Session records the version that was active when it started; a policy change never retroactively rescales an existing session.

Proposed v1 configuration (revised in Task 04):

```json
{
  "version": 1,
  "scoring_basis": "daily cumulative minutes on the UTC end date",
  "minimum_duration_seconds": 1800,
  "maximum_duration_seconds": 10800,
  "end_grace_seconds": 300,
  "completion_bonus_per_day": 10,
  "minute_rate": "one point per whole minute",
  "daily_cap_points": 300,
  "weekly_cap_points": 2100,
  "rounding": "integer whole minutes",
  "threshold_discontinuity": "29:59 = 0; 30:00 = 40; 31:00 = 41"
}
```

### 5.2 Formula

Points are **daily cumulative**, not per session. This is what removes the fragmentation incentive: splitting the same daily minutes into separate sessions cannot increase the day's total.

Let `m = floor(effective_duration_seconds / 60)` for this session, and `q` = the sum of `m` for the Participant's completed, non-voided sessions whose `score_date` is the UTC date of this session's end.

```
day_raw(q) = 0 if q = 0 else min(q + 10, 300)
session_award = day_raw(q_before + m) - day_raw(q_before)
raw_session = m + (10 if q_before = 0 else 0)
```

- `m` uses whole minutes; 30:59 is 30 minutes for scoring. Duration display may show seconds.
- **30-minute threshold:** a session with `m < 30` is `too_short`, awards 0, and is not included in `q`. The threshold is a gate, so 29:59 = 0 and 30:00 = 40. A session of 30:00–30:59 is `m = 30` and awards 40 (the 30 points plus the once-daily 10); 31:00 awards 41.
- The 10-point completion bonus is awarded once per UTC day, on the first qualifying session, not once per session.
- `too_short`, `cancelled`, `expired`, and `voided` award 0 and are excluded from `q`.
- The cap is applied to the daily total after the bonus and before the session award is written.
- `cap_applied = session_award < raw_session`.
- Points are integers in v1. A 180-minute session is 190; any split into qualifying sessions totalling 180 minutes is also 190.
- Voided awards are excluded from `q` and from the leaderboard. A void triggers an atomic, deterministic recalculation of all remaining qualifying sessions for that UTC day in finalisation order, reconciling `score_awards` with `daily_scores`.

### 5.3 Why this shape

- **Flat 1 point per whole minute** is transparent: the participant can predict the result. There is no per-session tail to reset.
- **One 10-point completion bonus per UTC day** rewards showing up and finishing a declared block, but cannot be farmed by splitting: the second session of the day earns minutes only.
- **Daily cumulative accounting** makes continuous and fragmented work mathematically identical. Any partition of the same `q` into sessions of at least 30 minutes yields the same day total: 180 minutes = 190 whether it is 1×180, 2×90, 3×60, or 6×30.
- **Daily cap:** 300 points is reached at 290 qualifying minutes (289 = 299, 290 = 300, 300 = 300). The cap, not a punitive tail, limits overwork. A participant cannot gain league advantage by working longer than about 4 hours 50 minutes of scored time in one UTC day.
- **Consistency:** the daily bonus and the daily cap reward returning on multiple days. There is no streak multiplier and no penalty for missing a day.
- **No category multiplier:** the league does not adjudicate which of four serious domains is "harder."

### 5.4 Versioning

- A new Scoring Policy version takes effect at a **Monday 00:00 UTC** boundary, never mid-day or mid-week. This keeps a leaderboard period on one policy.
- **A session is scored under the policy active at its `ended_at`.** `scoring_version` is assigned at finalisation, not start. The boundary is inclusive: `effective_from <= ended_at` means the new policy applies.
- A session started before the boundary and ended after it uses the new policy and is credited to the end date's UTC day/week. The award and the board therefore always share one policy.
- The public rules page shows the active version and the effective date.
- Historical sessions retain their original version and result. No silent recalculation.
- A bug fix that would change past scores requires an explicit adjustment event and an audit record; it is not a policy version change.

### 5.5 Corrections and voids

- Score Awards are immutable in standard operation. A void is an explicit administrative or anomaly adjustment.
- **Deterministic Recalculation:** When a session is voided, it is executed inside a single transaction with an exclusive row lock on `daily_scores` for that `(participant_id, score_date)`.
- The target session and award are updated with `voided_at` and `void_reason`.
- The system queries all remaining non-voided completed sessions for that participant and UTC date ordered deterministically by `ended_at ASC, id ASC`.
- The daily cumulative formula is re-evaluated sequentially:
  - First remaining session receives `m` points plus the once-daily 10-point bonus (up to daily cap 300).
  - Subsequent sessions receive the delta of cumulative minutes (up to daily cap 300).
- For every altered session, `score_awards` (`points`, `bonus_points`, `cap_applied`) is updated, and an `audit_events` row (`type = 'award_recalculated'`) is written.
- `daily_scores` is updated to match the recomputed day total.
- **Invariant:** `sum(score_awards.points WHERE voided_at IS NULL AND participant_id = P AND score_date = D) == daily_scores.points`.
- **Test case:** A participant completes a 60-minute session (awarded 70) and later a 180-minute session (awarded 180, total 250). If the 60-minute session is voided, recalculation promotes the 180-minute session to the first qualifying session of the day: it receives the 10-point bonus + 180 minutes = 190 points. The remaining daily score is exactly 190.
- If a void occurs after a period closed, the period is marked `recomputed` with an audit trail; historical displays must show the correction policy. **OPEN:** MVP may defer post-close corrections and restrict voids to the current period.
- A void cannot create points beyond policy rules, and a voided session cannot be re-awarded.

---

## 6. Leaderboard calculation

### 6.1 Period boundaries

All boundaries are UTC and half-open: `[start, end)`.

- Daily: `date_trunc('day', ended_at AT TIME ZONE 'UTC')`.
- Weekly: `date_trunc('week', ended_at AT TIME ZONE 'UTC')` (PostgreSQL weeks start Monday).
- A session belongs to the period containing its `ended_at`, not its `started_at`.
- DST never changes a competition boundary because the competition clock is UTC. Personal statistics may display local dates.

### 6.2 Aggregation

For a Period and Scope:

```
score(participant) = sum(score_awards.points)
  where award.score_date is within period
    and award.voided_at is null
    and (scope = overall or award.category_id = scope)
```

- Only awards attached to `completed`, non-voided sessions count.
- `too_short`, `cancelled`, and `expired` sessions never appear.
- A completed session with `points_awarded = 0` (cap) contributes 0 and may be excluded from display counts; it still exists in private history.
- Qualifying session count = count of completed, non-voided sessions with duration ≥ minimum. Capped sessions count as qualifying even if awarded 0. This is a private statistic.
- Active days = distinct UTC `score_date` with awarded points > 0. This is a private statistic.

### 6.3 Rank

```
position(participant) = 1 + count(distinct participants with score > participant_score)
```

- Ties share a position.
- The displayed order within a tie is alias ascending; this is presentation only.
- A participant with score 0 is unranked and omitted from the top list.
- The top list is limited to 100 in the MVP. The signed-in participant's own row is fetched separately if outside the list.

### 6.4 Public fields

Allowed in a public leaderboard projection:

- Alias
- Score
- Position
- Category (when filtered) and period label

Session count and active days are **private statistics**, not public fields. They let a third party build a longitudinal work-pattern profile of a persistent alias. They remain visible on the participant's own `/stats` page.

Never allowed:

- `participant_id`, `auth_user_id`, email, IP, exact timestamps, private session log text, recovery data, anomaly flags, suspension reason.
- Session count, active days, category history, or any per-day activity series on the public board.

### 6.5 Snapshot vs live

- MVP: live aggregate query over `score_awards` with appropriate indexes. Current day/week only.
- P1: closed-period snapshots for history and stable archives. A snapshot stores the alias at close time and no private identifiers.
- If a participant changes their alias, current boards show the new alias; a closed snapshot keeps the alias at close unless a deletion request requires removal.

### 6.6 Staleness and consistency

- A leaderboard read may be a few seconds stale. The UI displays "updated just now" only if the server supplies a timestamp; never fabricate freshness.
- A participant's own score after ending a session must be read-after-write consistent. The end response returns the new daily total; the leaderboard may lag.
- No client-side rank calculation. The server returns rank and score.

---

## 7. Edge cases

### 7.1 Time and boundaries

- **Session crosses UTC midnight:** credited to the end date. A 23:30–00:30 session counts entirely on the new day.
- **Session crosses Sunday midnight:** credited to the new ISO week.
- **DST transition:** irrelevant to competition buckets; personal display must use the IANA timezone and not a fixed offset.
- **Leap seconds:** ignored; Postgres timestamps and Unix time do not model them.
- **Clock skew:** the server's database clock is authoritative. Client clocks are display-only. The API returns `server_now` so the UI can show drift.
- **Long request / transaction:** use `clock_timestamp()` for start/end to avoid transaction-start timestamps.
- **Expiry race:** end and expiry can race. The row lock decides; whichever transaction commits first wins. A late end after expiry returns `expired`.
- **Policy boundary:** a session is scored under the policy active at its `ended_at`. A session that starts before Monday 00:00 UTC and ends after uses the new version and is credited to the end date's period. A session ending exactly at the boundary uses the new version (`effective_from <= ended_at`). No mid-session switch.

### 7.2 Sessions

- **Double end:** idempotent; one award.
- **End with no start:** 404/403 without revealing whether the ID exists.
- **End another participant's session:** rejected by ownership check and RLS; uniform 404.
- **Start while active:** returns the active session with a conflict code; does not create a second.
- **Start spam:** rate-limited; repeated cancels flagged.
- **Tab closed:** server clock continues; session can be ended later before expiry; otherwise expires.
- **Network loss:** reconnect and read the session; heartbeats are optional.
- **Device sleep:** wall-clock duration includes sleep. The session may expire. This is intentional; a sleeping laptop is not focus time.
- **Duration exactly 30:00:** qualifies. **29:59:** too short.
- **Duration exactly 180:00:** qualifies at max. **180:01–185:00:** completed, scored as 180 minutes, flagged `over_max` if desired. **>185:00:** expired (unless the end transaction won the race before expiry).
- **System clock changed on client:** no effect.
- **Manual API call to end:** allowed for the owner, subject to auth and rate limits; the result is the same.
- **Session created but response lost:** client retry with the same request ID returns the session. Without an ID, a duplicate start is blocked by the active-session constraint and returns the existing session.

### 7.3 Scoring

- **Daily cap reached exactly:** the next session gets 0 and `cap_applied = true`.
- **Cap crossing:** the session gets the remainder; the raw/awarded difference is visible. At 289 qualifying minutes the day is 299; the next minute reaches 300; at 300 minutes the day stays 300.
- **Threshold discontinuity:** 29:59 is `too_short` and 0; 30:00 is 40; 31:00 is 41. One second changes the outcome by 40 points. This is intentional: the minimum is a gate, not a slope. The UI states the minimum before start and shows "too short" in the result.
- **Continuous vs fragmented:** 180 minutes = 190 whether it is 1×180, 2×90, 3×60, or 6×30. A partition into sessions shorter than 30 minutes is not scored at all.
- **Concurrent ends:** the Participant row lock serialises awards; the second sees the first's points.
- **Policy version missing:** fail closed; do not award; alert operations.
- **Negative/NaN duration:** impossible from server timestamps, but validate anyway.
- **Score overflow:** use `integer` with a check; 300/day and 2,100/week are far below limits.
- **Void after cap:** a void in the current UTC day locks `daily_scores`, marks `voided_at`, and deterministically recalculates remaining non-voided sessions in `ended_at ASC` order. Awards and `daily_scores` reconcile identically to having run only the remaining sessions (e.g., 60 min + 180 min with the 60 min voided yields exactly 190).
- **Participant suspended mid-session:** the session may complete but scoring is blocked or voided per the suspension policy. Provisional: suspension prevents new starts; an already-active session can complete and score once, then no new sessions.

### 7.4 Identity and recovery

- **Recovery code typo:** checksum fails fast; same generic error; the current browser session is not touched.
- **Recovery code reused:** once a bind commits, the old code is permanently invalidated; replay returns an error. Duplicate outstanding reservations are prevented: one pending reservation per Participant.
- **Recovery reservation expired:** marked `expired`; the code remains valid; the participant can request a new verification.
- **Lost cookie delivery:** if the bind committed but cookie delivery failed, the client retries `redeem_recovery_code` using the reservation secret within 5 minutes. The server idempotently returns the session cookies and rotated credential without rebinding.
- **Recovery while another active session exists for the recovered Participant:** the session remains; the new auth identity can see and end it. Old auth mappings are revoked.
- **Recovery on a browser with another Participant:** the current Participant's data is preserved server-side; the browser switches to the recovered Participant. The UI explains this before confirmation.
- **Recovery code lost:** unrecoverable by design. Support cannot recover it without violating privacy.
- **Auth user deleted by Supabase cleanup:** the Participant remains; recovery can rebind. A maintenance task should not delete Participants just because an anonymous auth user was cleaned up.
- **Same alias race:** unique index; retry generation.
- **Alias change during a period:** current board uses the new alias; snapshots use close-time alias.
- **Participant deletion during a period:** remove from projections; recompute. Historical snapshot policy is **OPEN**.

### 7.5 Leaderboard

- **No participants with points:** empty state with a rules link; no fake rows.
- **All scores tied:** everyone shares rank 1; display order by alias.
- **Category with no activity:** empty state specific to the category.
- **Participant outside top 100:** own row pinned with rank; no need to fetch 10,000 rows.
- **Alias collision after customisation:** rejected; aliases are unique.
- **Score correction after close:** P1; must be auditable, never silent.
- **Clock/timezone confusion:** UI states "League periods use UTC" next to the period selector; personal stats show local time with a timezone label.

### 7.6 Themes

- **Theme CSS fails to load:** fall back to MINIMAL tokens; do not render unstyled raw HTML.
- **Invalid stored theme ID:** fall back to MINIMAL and clear the invalid preference.
- **Theme set before entry:** store locally; adopt on entry only if the Participant has no explicit server preference. Do not overwrite an existing preference.
- **Theme switch during an active session:** allowed; the server timer is unaffected.
- **Reduced motion:** all themes honour it; no theme may opt out.
- **High contrast / forced colours:** layout and states remain usable; test Windows High Contrast and `forced-colors`.
- **Font load failure:** metric-compatible fallback; no layout collapse; timer numerals remain tabular.

---

## 8. Invariants

These must hold at every commit boundary. Tests should assert them.

### Identity

1. Every Participant has exactly one unique Alias key.
2. Every Participant has at most one active Auth Identity.
3. Every Auth Identity maps to exactly one Participant.
4. Every Participant has exactly one active Recovery Credential (or explicitly none during a failed issuance; the UI must not allow scoring until issued).
5. A Recovery Credential can complete at most one bind per reservation; rotation invalidates it. A recovery reservation is single-use, bound to one Participant and one credential version, expires in 5 minutes, and is consumed atomically. At most one pending reservation exists per Participant.
6. A recovery never transfers data between Participants silently. A failed verification or bind never clears the existing browser session.
7. A deleted Participant leaves no private rows, auth mappings, or recovery reservations; only a random-reference deletion audit record remains.

### Sessions

8. A Participant has at most one `active` Focus Session.
9. `started_at` is set by the server; the client cannot supply it.
10. `ended_at >= started_at` for every terminal state except `cancelled`/`expired` where it is still set at closure.
11. `duration_seconds` is derived from server timestamps, never from a client field.
12. `0 <= duration_seconds <= 10,800` for completed sessions; too-short sessions are < 1,800.
13. A terminal session never changes state except `completed → voided`.
14. A session has at most one Score Award.
15. A Score Award is immutable.
16. A repeated end request returns the same result and cannot create a second award.
17. A session records the Scoring Policy version active at its `ended_at`, not the version at start.
18. A session's Category must exist and be active at start; deactivating a Category does not invalidate past sessions.

### Scoring

19. Awarded points are integers ≥ 0.
20. A completed session's points follow the daily cumulative policy exactly: 1 point per whole minute, plus one 10-point bonus per UTC day, capped at 300. A 180-minute day is 190 regardless of how the 180 minutes are partitioned into qualifying sessions.
21. A Participant's daily awarded points never exceed 300 under v1. 289 qualifying minutes = 299; 290 = 300; 300 = 300.
22. A Participant's weekly awarded points never exceed 2,100 under v1, absent corrections.
23. Cap allocation is deterministic and based on finalisation order. A void frees cap for later same-day sessions only; it never retroactively awards capped sessions.
24. A policy change never changes a past session's recorded result. The version is the policy active at `ended_at`.
25. A void is an explicit adjustment with an audit record and `voided_at`, not a silent delete, and is excluded from aggregates and cap accounting.

### Leaderboard

26. A Leaderboard Position is derived from finalised Score Awards only.
27. Ties share a position.
28. A public projection contains only alias, score, position, and period/category label. It contains no participant ID, session count, active days, timestamps, intent, or recovery data.
29. A participant with zero points is unranked.
30. A leaderboard query cannot leak another Participant's private data through filters, sorting, or error messages.

### Themes

31. Every Theme defines every required token in the shared contract.
32. Components consume semantic tokens, never raw theme values.
33. Every Theme meets the accessibility contract in every component state.
34. Theme selection never changes permissions, scoring, data visibility, or navigation semantics.
35. A missing or invalid theme falls back to MINIMAL without a broken render.

---

## 9. Domain events

The MVP is not event-sourced. These events are still useful as audit records, analytics boundaries, and future integration points. They are named in past tense and carry minimal metadata.

| Event | When | Payload (minimal) |
|---|---|---|
| `ParticipantRegistered` | Participant + alias created | participant_id, alias (internal), created_at |
| `RecoveryCodeIssued` | Initial or rotated code | participant_id, version, issued_at (never the code) |
| `RecoveryCompleted` | Code successfully redeemed | participant_id, old_auth_user_id (hashed/redacted), new_auth_user_id (redacted), at |
| `SessionStarted` | Active session created | session_id, participant_id, category_id, started_at |
| `SessionHeartbeat` | Sampled heartbeat | session_id, at, gap_seconds |
| `SessionCompleted` | End within window | session_id, duration_seconds, scoring_version |
| `SessionTooShort` | End below minimum | session_id, duration_seconds |
| `SessionCancelled` | Participant cancels | session_id, at |
| `SessionExpired` | Expiry evaluated | session_id, at |
| `ScoreAwarded` | Award written | session_id, points, raw_points, cap_applied, score_date |
| `SessionVoided` | Admin void | session_id, reason_code, actor_type |
| `AliasChanged` | Alias updated | participant_id, old_alias_key, new_alias_key |
| `ThemeChanged` | Preference persisted | participant_id, from_theme, to_theme |
| `ParticipantDeleted` | Deletion completed | participant_id, at |
| `RateLimitTriggered` | Limit exceeded | route, key_hash_prefix, at (no raw identity) |

Events must not contain private session log text, recovery codes, auth tokens, raw IP addresses, or email addresses (none exist).

---

## 10. Open domain questions

1. Final approval of the revised v1 constants: 30-minute minimum (a step), 180-minute maximum, 300 daily cap, once-daily 10-point bonus, flat 1 point per minute, 2,100 weekly cap. The half-rate tail is no longer proposed.
2. Whether sub-minimum sessions should be blocked at start or allowed and recorded.
3. Weekly definition: ISO week vs rolling seven days.
4. Whether sessions can pause; the current model says no.
5. Whether historical (post-period-close) voids and full recomputes are in MVP or P1. Current-period voids and cap accounting are settled.
6. Whether alias changes should be allowed at all after onboarding.
7. Whether a Participant can merge two anonymous identities (for example after accidentally creating a second one). Merge is a significant privacy and integrity surface; not MVP.
8. Whether the public leaderboard is visible to signed-out visitors or authenticated participants only (O-002).
8. Whether recovery should support a second factor or a printed backup phrase.
9. Whether private leagues require a new aggregate (`League`, `Membership`, `LeagueSession`) or can reuse Participants and sessions with a scope.
10. Retention periods for audit events, rate-limit buckets, and anomaly flags.
