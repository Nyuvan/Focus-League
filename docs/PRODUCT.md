# Focus League — Product Definition

**Status:** Task 01 deliverable. Pre-implementation.
**Owner:** Product architecture.
**Source of truth:** This document plus `DOMAIN.md`, `ARCHITECTURE.md`, `SECURITY.md`, `DESIGN.md`, and `DECISIONS.md`.

Decision labels used throughout the documentation set:

- **CONFIRMED** — stated in the project brief; do not reopen without an explicit product decision.
- **PROVISIONAL** — a concrete proposal needed to make the docs implementable. It is not confirmed and must be approved before implementation.
- **OPEN** — a real product question with no responsible default yet.

---

## 1. Product vision

Focus League is an anonymous productivity competition for people doing serious, goal-directed technical and communication work.

It gives a participant three things a plain timer cannot:

1. **A definition of what counts.** Time is league time when it is attached to a qualifying category; a written task explanation is never required.
2. **A fair, transparent comparison.** Scoring is server-calculated, capped, versioned, and visible. Nobody wins by leaving a timer running or by working unsustainable hours.
3. **An identity that is safe to compete under.** A participant can appear on a global leaderboard without exposing a real name, email address, school, employer, or social account.

The product should feel like a small, well-run competition — not a productivity influencer's dashboard, not a casino of streaks, and not a surveillance tool.

### One-sentence positioning

> Focus League turns honest, goal-directed focus sessions into a fair anonymous sport.

### What it is not

- It is **not** a Pomodoro timer with a leaderboard bolted on. A timer is a tool inside the competition; the competition is about qualifying work, consistency, and integrity.
- It is **not** a time-tracking or employee-monitoring product.
- It is **not** a social network. There are no public profiles, direct messages, follows, or feeds in the MVP.
- It is **not** a proof-of-work or surveillance system. The MVP trusts participant-selected categories, protects privacy, and uses server-side timing plus transparent rules. It does not use webcams, screen recording, browser fingerprinting, or keystroke logging.
- It is **not** a hustle culture product. The scoring model deliberately stops rewarding additional hours at a modest daily ceiling.

---

## 2. The problem

People who are learning competitive programming, contributing to open source, building AI/ML projects, or practising speaking need consistency more than they need another timer. Existing tools fail in predictable ways:

- **Timers measure presence, not progress.** A running clock does not distinguish deep practice from tab-hoarding or administrative busywork.
- **Habit apps reward streaks, not meaningful work.** A streak can be preserved by a token five-minute action.
- **Public leaderboards leak identity.** Real names, handles, schools, and employers create privacy and safety costs, especially for students.
- **Competitive productivity products reward overwork.** More hours always win, which is both unhealthy and easy to game.
- **Most tools are single-player.** There is no credible, low-stakes comparison against other people doing the same kind of work.

Focus League's insight is that a small number of **honest, category-specific, server-timed sessions** is a better competition unit than raw hours or an opaque "productivity score."

---

## 3. Differentiation

| Dimension | Typical timer / habit app | Focus League |
|---|---|---|
| Unit of competition | Minutes, streaks, tasks | Category-selected focus sessions with server-timed duration |
| Scope | Any activity | Four serious work categories; administrative busywork is excluded |
| Identity | Account, email, social profile | Anonymous alias by default; no PII required |
| Integrity | Client-side timer | Server-authoritative start/end; client duration never trusted |
| Incentive | More hours wins | Daily scoring cap; no advantage beyond the cap |
| Transparency | Opaque score or streak | Public scoring policy, versioned, with worked examples |
| Design | One generic dashboard | Five complete, user-selectable visual worlds |
| Privacy | Analytics-heavy growth stack | Data minimisation, no fingerprinting, no third-party ad tech |

The defensible product is not the timer. It is the **ruleset plus the trust model plus the identity model**.

---

## 4. Product principles

1. **Meaningful work over motion.** A session belongs to one participant-selected work category. Starting never requires a written task description.
2. **Consistency over endurance.** Daily and weekly boards reward showing up across days, not one 14-hour marathon. The scoring ceiling is a product feature.
3. **Anonymous by default, not anonymous as a gimmick.** No real name, email, phone, school, or employer is required. The alias is the public identity.
4. **Server authority.** The server owns time, scoring, caps, and leaderboard placement. The client is a view.
5. **Transparent rules.** A participant can read exactly how points are earned and why a session did or did not count.
6. **Privacy is a constraint, not a setting.** No fingerprinting, no third-party ad pixels, no unnecessary personal data. The smallest data set that makes the product work wins.
7. **Themes are complete worlds.** A theme changes typography, surfaces, borders, motion, and component states — not just the background colour.
8. **Accessibility is non-negotiable.** Every theme must preserve contrast, focus visibility, readable type, touch targets, and reduced-motion behaviour.
9. **No dark patterns.** No fake urgency, no loss-framed streak threats, no pay-to-win, no attention traps.
10. **Boring where it matters.** A modular monolith, Postgres, and a small dependency surface beat a distributed system with no demonstrated need.

---

## 5. Target users

### Primary personas

**The placement/prep student (competitive programming and DSA).**
Practises problem sets, contests, and upsolving. Wants structure, comparison with peers, and a way to show consistent practice without posting their real name or college.

**The open-source contributor / GSoC aspirant.**
Works through issues, pull requests, code review, and proposals. Needs sessions to include reading and reviewing code, not only writing it. Does not want an employer or maintainer identity attached to a productivity board.

**The AI/ML builder.**
Runs experiments, reads papers, implements models, debugs pipelines, and builds technical projects. Has long, irregular sessions and needs a scoring model that does not reward an unhealthy all-nighter.

**The speaker / communication practiser.**
Rehearses talks, records and reviews themselves, practises pronunciation or debate, and prepares explanations. This category exists so "communication practice" is treated as serious work rather than a soft extra.

### Secondary personas

- Career switchers and self-taught developers.
- University societies running informal focus challenges.
- People who want external accountability but refuse public social profiles.

### Explicit non-users for the MVP

- Teams needing manager dashboards or employee monitoring.
- Schools needing verified attendance or graded coursework tracking.
- Users under the provisional minimum age (see §12).
- Anyone expecting financial prizes or crypto rewards.

---

## 6. Jobs to be done

- "When I sit down to practise, help me declare what I am doing and keep an honest clock, so the time I log means something."
- "When I finish, show me that the session counted and how it was scored, without asking me to trust a number I cannot inspect."
- "When I want competition, show me where I stand against people doing the same kind of work, without exposing who I am."
- "When I miss a day, let me return without shame or a punitive streak mechanic."
- "When I change devices or clear my browser, give me a private way back into my identity."
- "When I use the product for months, let the interface feel like mine by choosing a visual world that fits how I think."

---

## 7. User journeys

> **Current MVP identity:** users enter with an anonymous alias and no recovery code. Their profile stays in the current browser; clearing site data or switching devices means starting again. This owner decision supersedes earlier recovery-code journey text below.


### Journey A — First entry

1. Visitor reads the public landing page and the competition rules. No account is created just by browsing.
2. Visitor selects **Enter the league**. The app creates an anonymous Supabase identity and a `Participant` with a generated alias such as `Quiet-Otter-4821`.
3. The onboarding screen explains, in plain language: the alias is public, category choice is self-declared, the timer is server-authoritative, and the session rules.
4. The participant chooses a theme (or keeps MINIMAL), previews it live, and applies it.
5. The participant is issued a **recovery code** once, with a clear warning: this is the only way back if the browser session is lost. The code is displayed, copyable, and never shown again.
6. The participant lands on the dashboard with an empty state and a single primary action: start a qualifying session.

**Acceptance:** no email, name, phone, or password is requested. The recovery code is shown before the participant can start a scored session. The alias is not derived from any real-world identifier.

### Journey B — A qualifying session

1. The category is already selected and visible; the participant may change it.
2. One tap starts the session. No explanation or confirmation is required.
3. The server creates an `active` Focus Session and returns the authoritative start time and expiry.
4. The timer displays server-derived elapsed time. The client may send heartbeats for presence and reconnect UX; it never sends a duration that the server trusts.
5. The participant ends the session. The server computes duration from its own timestamps, validates the minimum/maximum, applies the scoring policy, applies the daily cap, and finalises the session.
6. The result screen shows duration, points awarded, whether the cap applied, the scoring version, and the current daily total.
7. The participant can start another session after the active session is closed.

**Acceptance:** closing the tab does not stop the server clock. A repeated end request is idempotent and cannot award points twice. A session ended below the minimum is recorded but scores zero. A session not ended before expiry is recorded as expired and scores zero.

### Journey C — Leaderboard

1. Participant opens the leaderboard. The default view is today, overall, top 100.
2. Participant switches between daily and weekly, and filters by category.
3. The participant sees alias, score, and rank. Session count and active days are private statistics and are not shown publicly. No intent text, exact session times, or recovery data is public.
4. The participant's own row is pinned if they are outside the top 100, with their rank.
5. A rules link explains the period boundaries (UTC), caps, and tie behaviour.

### Journey D — Recovery

1. Participant loses the browser session (new device, cleared storage, expired session).
2. They open **Recover identity** and enter the recovery code.
3. The server verifies the code with rate limiting and a uniform error response. On success, the current anonymous auth identity is bound to the recovered participant, old auth mappings are revoked, and the old code is invalidated.
4. A new recovery code is issued once and shown. The participant is warned to store it.
5. The participant's sessions, scores, alias, and theme preference are present.

**Acceptance:** an invalid code never reveals whether a participant exists. A used code cannot be reused. Recovery does not expose the participant's private intent history to anyone else. If the current browser already has a different participant, recovery must not silently destroy that participant's data; the flow explains that the current anonymous identity will be replaced and that its own recovery code still owns its data.

### Journey E — Theme selection

1. Participant opens **Appearance**.
2. Five theme cards show a live miniature of real interface components — timer, leaderboard row, primary button, category chip — not just colour swatches.
3. Selecting **Preview** applies the theme to the whole app without persisting it. **Apply** persists it. **Restore default** returns to MINIMAL.
4. The choice survives reloads and is stored on the participant record after entry; before entry it is stored locally and adopted on entry if the participant has no explicit server preference.
5. Every theme preserves the same navigation, information hierarchy, component behaviour, and accessibility contract.

---

## 8. Functional requirements

Priority: **M** = MVP, **P1** = next, **P2** = later.

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-001 | A visitor can enter the league without email, phone, password, or real name. | M | Supabase anonymous auth; participant created on entry, not on page load. |
| FR-002 | The system generates a unique anonymous alias and allows limited customisation. | M | Alias is the only public identity. |
| FR-003 | The participant receives a one-time private recovery code. | M | Shown once; hashed at rest. |
| FR-004 | A participant can recover an identity with a valid recovery code. | M | Rotates the code and rebinds the auth identity. |
| FR-005 | A participant can choose one of four qualifying categories. | M | Category list is server-controlled. |
| FR-006 | A participant can start a category-selected session without writing a task description. | M | Keep setup to one tap; scoring remains server-authoritative. |
| FR-007 | Session timing is server-authoritative. | M | Client-submitted duration is never accepted. |
| FR-008 | A participant can end, cancel, or recover from an interrupted session. | M | No pause in MVP. |
| FR-009 | The system scores qualifying sessions with a versioned, transparent policy. | M | Integer points; daily cap. |
| FR-010 | The system enforces a daily scoring cap per participant. | M | Prevents overwork rewards. |
| FR-011 | The system publishes a daily leaderboard. | M | Current UTC day. |
| FR-012 | The system publishes a weekly leaderboard. | M | Current ISO week, UTC. |
| FR-013 | Leaderboards can be filtered by category. | M | Overall plus four categories. |
| FR-014 | A participant can see private personal statistics. | M | Session history, minutes, points, active days, category split. |
| FR-015 | A participant can preview, apply, restore, and persist a theme. | M | Five themes; no FOUC. |
| FR-016 | The interface is responsive from 320 to 1920 CSS pixels. | M | No desktop-only interactions. |
| FR-017 | The interface meets WCAG 2.2 AA in every theme. | M | Contrast, focus, keyboard, reduced motion, targets. |
| FR-018 | The participant can delete their data. | M | Hard delete of private data; public leaderboard implications documented. Suspended accounts use a support-mediated deletion path for at most 30 days. |
| FR-019 | A public rules page explains categories, scoring, caps, periods, and conduct. | M | Same policy version as the server. |
| FR-020 | Sensitive actions are rate-limited and abuse-resistant. | M | Auth, start, end, recovery, alias changes. |
| FR-021 | The service exposes health and operational signals without PII. | M | No public debug data. |
| FR-022 | The system handles interrupted sessions and timezone boundaries correctly. | M | Expiry, UTC buckets, DST-safe display. |
| FR-023 | A participant can read their own session history. | M | Private; paginated. |
| FR-024 | Optional private reflection after a session. | P1 | If stored, encrypted or minimised; never public. |
| FR-025 | Historical daily/weekly leaderboards. | P1 | Requires snapshots or indexed period queries. |
| FR-026 | Public opt-in profile with aggregate stats. | P2 | Private by default; never required. |
| FR-027 | Private leagues or teams. | P2 | The name "League" suggests this; not MVP. |
| FR-028 | OAuth/email linking for cross-device continuity. | P2 | Conflicts with anonymity unless carefully optional. |
| FR-029 | Verified proof integrations (GitHub, Codeforces, etc.). | P2 | Only with a clear privacy model. |
| FR-030 | Notifications and reminders. | P2 | No push/email in MVP. |
| FR-031 | Localisation. | P2 | English-only MVP; copy structured for translation. |
| FR-032 | Moderation reports and alias disputes. | P1 | Needed as soon as public aliases exist. |
---

## 9. Competition model and rules

These rules are part of the product, not implementation detail. The in-app rules page must render the active scoring policy from the same source used by the server.

### 9.1 Eligibility

- **PROVISIONAL:** participants must be at least 16 years old. The product collects no birth date in the MVP; the age gate is an attestation. Legal review may raise this to 18 in some jurisdictions.
- One participant per person. Multiple anonymous accounts used to occupy multiple leaderboard positions are prohibited. The MVP cannot perfectly enforce this without surveillance or fingerprinting, so it relies on rate limits, anomaly signals, and manual review rather than invasive detection.
- No bots, scripts, or automated session generation.
- No harassment, impersonation, hate, or disclosure of another person's private information through an alias or intent.

### 9.2 What counts as a qualifying session

A session qualifies when all of the following are true:

1. It is attached to one active category.
2. No written task explanation is required. The selected category is the participant’s self-declaration.
3. The server observes a continuous wall-clock duration of at least **30 minutes** and at most **180 minutes**.
4. The participant ends it before the server expiry.
5. The participant is not suspended and the category is active.
6. The session has not been voided by an administrator for a documented integrity reason.

**PROVISIONAL:** the 30-minute minimum, 180-minute maximum, and 5-minute post-maximum end grace are product defaults, not confirmed decisions.

A session is **not** disqualified merely because it is associated with a course, employer, or event. The test is the nature of the work. An algorithms assignment that genuinely exercises competitive-programming skill can qualify; formatting an event spreadsheet cannot. Category descriptions explain what qualifies. The app does not collect a written task description or claim to verify the work.

### 9.3 Categories

| ID | Public name | Qualifying examples | Explicitly not qualifying |
|---|---|---|---|
| `cp-dsa` | Competitive programming & DSA | Solving problems, implementing data structures and algorithms, contest participation, upsolving, reading an editorial and implementing the idea | Passive video watching, copying solutions without engagement, general course administration |
| `open-source` | Open source & GSoC preparation | Reading a codebase to make a change, implementing a pull request, code review, issue triage, documentation for an open-source project, GSoC proposal and coding work | Browsing GitHub recreationally, managing unrelated personal repos as busywork, event planning for a club |
| `ai-ml` | AI/ML & technical projects | Implementing models, running and analysing experiments, data pipelines, debugging, reproducing a paper, building a technical project | Watching tutorials passively, prompt-only tinkering with no goal, administrative project management |
| `speaking` | Speaking & communication practice | Rehearsing a talk, recording and reviewing delivery, pronunciation drills, debate preparation, deliberate explanation practice | Meetings, social chatting, writing routine emails, event logistics |

Category descriptions in the UI must include at least one positive and one negative example. Category selection is a participant declaration, not an automatic classifier; a written explanation is optional and not required by this flow.

### 9.4 Session rules

- One active session per participant at a time.
- No pause in the MVP. The clock is wall-clock time. A participant who needs a break ends the session; a session that is left running is still running.
- A session that is not ended before expiry is **expired** and scores zero. This prevents "start it and walk away" from earning points.
- A session below the minimum is recorded as **too short** and scores zero. It still appears in private history so the participant can see the attempt.
- A session may be cancelled by the participant; it scores zero.
- Closing the tab, losing the network, or changing devices does not stop the server clock. The participant can reconnect to an active session from the same identity.
- Heartbeats are a presence and reconnect aid, not a duration source. Missing heartbeats may raise an anomaly flag but do not by themselves void a session in v1.

### 9.5 Scoring (Policy v1 — PROVISIONAL)

The scoring policy is public, versioned, and stored server-side. The numbers below are the proposed v1 defaults. They must be approved before implementation.

Points are calculated on the participant's **UTC day cumulative qualifying minutes**, not session by session. This makes a continuous session and any split into qualifying sessions worth exactly the same.

- **Minimum session:** 30:00. A session below the minimum is `too_short` and scores 0. The threshold is a step, not a slope: 29:59 = 0, 30:00 = 40, 31:00 = 41.
- **Minute points:** 1 point per whole minute, with no diminishing tail.
- **Completion bonus:** 10 points, awarded once per UTC day on the first qualifying session.
- **Day formula:** `day_points = min(qualifying_minutes + 10, 300)`, where `qualifying_minutes` is the sum of whole minutes from completed, non-voided sessions on that UTC end date.
- **Session award:** the increase in the day total caused by this session. With no prior minutes, a 30-minute session awards 40; the next 30 minutes awards 30.
- **Daily cap:** 300 points per participant per UTC day, across all categories. 289 qualifying minutes = 299; 290 = 300; 300 = 300.
- **Weekly score:** sum of the participant's daily awarded points in the UTC week. Natural weekly maximum: 2,100.
- **No category multiplier** in v1. All four categories are worth the same per minute. This avoids dubious claims that one kind of serious work is intrinsically more valuable.
- **No streak multiplier.** Consistency is shown in private statistics, but it does not multiply points.
- **Rounding:** integer whole minutes and integer points only.
- **Cap allocation:** points are awarded in the order sessions finish. The session that crosses the daily cap receives the remaining points; later sessions receive zero for that day and are marked as capped. This is deterministic and visible in the session result.
- **Voids:** a voided session is excluded from the day's qualifying minutes and from the board. A void frees cap for later sessions that same UTC day only; it never retroactively awards earlier capped sessions.

Worked examples:

| Day | Calculation | Points |
|---|---|---|
| One 29-minute session | below minimum | 0 |
| One 30-minute session | 10 + 30 | 40 |
| One 31-minute session | 10 + 31 | 41 |
| One 60-minute session | 10 + 60 | 70 |
| One 120-minute session | 10 + 120 | 130 |
| One 180-minute session | 10 + 180 | 190 |
| 2 × 90 minutes | 10 + 180 | 190 |
| 6 × 30 minutes | 10 + 180 | 190 |
| 289 qualifying minutes | 10 + 289, capped | 299 |
| 290 qualifying minutes | 10 + 290, capped | 300 |
| 300 qualifying minutes | 10 + 300, capped | 300 |
| Seven perfect days | 7 × 300 | 2,100 |

The cap, not a punitive tail, is the anti-overwork mechanism. A participant cannot gain league advantage by working more than about 4 hours 50 minutes of scored time in a UTC day. Additional sessions may still be logged privately, but they earn zero. Splitting a day into short sessions cannot increase the day total, and splitting below 30 minutes earns nothing at all.

### 9.6 Leaderboard periods

- **Daily:** 00:00:00 to 23:59:59.999 **UTC**.
- **Weekly:** Monday 00:00:00 to Sunday 23:59:59.999 **UTC** (ISO week).
- A session is credited to the UTC date/week in which it **ends**. A session that crosses midnight belongs to the day it finishes. This is simple, transparent, and avoids retroactively changing a closed board.
- **PROVISIONAL:** periods are UTC rather than participant-local. Global competition requires one clock. Personal statistics are displayed in the participant's chosen IANA timezone, with a note that league periods use UTC.
- Current-period boards are live from finalised scores. Historical boards are P1.

### 9.7 Ranking and ties

- Rank is competition rank: `1 + number of participants with a strictly higher score` in the selected period and scope. Tied participants share a rank (for example 1, 2, 2, 4).
- Display order within a tie is deterministic (alias ascending) but does not imply a higher rank.
- A participant with zero points is **unranked** and does not appear in the top list. Their own row can still show "Unranked — complete a qualifying session to enter."
- Category leaderboards use the sum of points awarded to sessions in that category during the period, after daily cap allocation.
- Overall leaderboards use the sum across all categories.
- **PROVISIONAL:** top 100 plus the signed-in participant's own row. Pagination beyond the top 100 is P1.

### 9.8 Conduct and integrity

- Sessions are honour-declared. The MVP does not record screens, keystrokes, or browsing.
- The server enforces timing, caps, one-active-session, and idempotency.
- Anomaly flags (heartbeat gaps, rapid start/end cycling, multiple tabs, abnormal session patterns) are private operational signals. They do not automatically shame or void a participant.
- An administrator may void a session with an audit record. The participant sees "voided" and the reason category, not the reviewer's identity.
- Repeated abuse can lead to suspension. Suspension is a product action, not an automatic scoring rule.
- There are no prizes in the MVP. If prizes are added later, eligibility, tax, and cheating rules must be redesigned before launch.

---

## 10. MVP scope versus later

### MVP (must ship)

- Anonymous entry, generated alias, optional alias customisation with moderation.
- Recovery code issue, redeem, rotate; clear loss warning.
- Four categories with rules; no written intent required.
- Server-authoritative session start, heartbeat, end, cancel, expiry, reconnect.
- Scoring policy v1, daily cap, immutable awards, session result explanation.
- Daily and weekly leaderboards, overall and category filters, ties, own rank.
- Private personal statistics: history, total minutes, points, active days, category split.
- Five complete themes, live preview, apply, restore, persist, no FOUC.
- Responsive app shell, empty/loading/error states, accessible forms and dialogs.
- Public rules page and privacy notice.
- RLS on every table, server-only secrets, rate limits, input validation, security headers.
- Account/data deletion.
- Automated tests for scoring, lifecycle, RLS, recovery, themes, and key journeys.

### P1 (after MVP validation)

- Historical leaderboards and period snapshots.
- Private reflection/notes after a session.
- Moderation reports and alias disputes.
- Leaderboard pagination and search by alias.
- Basic operational admin console (void session, suspend participant, inspect flags).
- Data export.
- Optional email/OAuth linking with explicit privacy trade-offs.
- Theme accessibility and visual regression automation across all five themes.

### P2 (only with demonstrated demand)

- Private leagues, teams, and friend groups.
- Public opt-in profiles.
- Verified proof integrations.
- Seasons, badges, and non-cash recognition.
- Notifications and reminders.
- Localisation.
- Native apps.
- Paid plans or sponsorship (must not change the fairness of scoring).

### Explicitly out of scope

- Microservices, Redis, message queues, and AI APIs without a measured requirement.
- Screen recording, webcam monitoring, browser fingerprinting, or keystroke logging.
- Employee monitoring or classroom surveillance.
- Chat, feeds, follows, or direct messages.
- Cryptocurrency, cash prizes, or gambling mechanics.

---

## 11. Non-functional requirements

### Security and privacy

- Server-authoritative session timing and scoring; the client cannot write scores or durations.
- Row Level Security enabled on every table; least-privilege grants.
- No service-role key in any client bundle, log, or error report.
- All API inputs validated with Zod at the boundary; all database functions validate again.
- Rate limits on identity creation, session starts/ends, recovery, alias changes, and leaderboard reads.
- No browser fingerprinting, third-party ad pixels, session replay, or cross-site tracking.
- Private data (intent, exact timestamps, recovery hashes, auth IDs) never appears on a public leaderboard.
- Security headers, nonce-based CSP, secure cookies, origin checks, and no open redirects.
- Privacy notice, deletion path, and documented retention.

### Performance

- Landing page LCP ≤ 2.5 s on a mid-tier mobile device on a fast 4G profile.
- Interaction INP ≤ 200 ms for timer controls and theme switching.
- CLS ≤ 0.1; no layout shift when fonts, leaderboard rows, or theme tokens load.
- Leaderboard top-100 query p95 ≤ 150 ms at MVP scale (target 10k participants, 1M sessions).
- Session start/end API p95 ≤ 300 ms excluding network.
- Theme switch applies within one frame after the CSS is loaded; no full reload.
- All five theme stylesheets are small enough to load together (budget: ≤ 60 KB uncompressed total for theme CSS, fonts excluded).

### Accessibility

- WCAG 2.2 AA in every theme and every state.
- Full keyboard operation, visible focus, logical focus order, skip link.
- Body text ≥ 4.5:1; large text and UI boundaries ≥ 3:1.
- No information conveyed by colour alone.
- `prefers-reduced-motion` honoured everywhere.
- Touch targets ≥ 44 × 44 CSS px.
- Works at 200% zoom and 320 px width without horizontal scrolling.
- Form labels, error association, `aria-live` for timer state changes, and screen-reader-friendly timer announcements (not every second).

### Reliability and data integrity

- Session finalisation is idempotent and transactional.
- A repeated request cannot double-award points.
- Scores are immutable after finalisation; corrections are explicit void/adjustment events.
- UTC timestamps stored as `timestamptz`; database time is authoritative.
- Daily caps are enforced under concurrency by locking the participant row.
- Backups: Supabase daily backups in MVP; PITR before scale or paid launch.
- Target availability 99.5% monthly for the MVP, excluding announced maintenance.
- RPO 24 hours / RTO 4 hours in MVP; improve with PITR.

### Maintainability

- Modular monolith with explicit module boundaries and dependency direction.
- TypeScript strict mode; no `any` in domain code.
- Domain logic testable without a browser or network.
- One scoring implementation, not a client copy and a server copy.
- Documentation is updated with behaviour changes.
- No dependency without a named requirement and an owner.

### Compatibility

- Current and previous major versions of Chrome, Firefox, Safari, and Edge.
- iOS Safari and Android Chrome current versions.
- Graceful degradation for browsers without JavaScript on marketing and rules pages; the timer requires JavaScript but the server remains authoritative.

---

## 12. Success metrics

Metrics must be aggregate and privacy-preserving. No individual-level advertising profiles, no cross-site tracking.

**Activation**
- % of visitors who enter the league.
- % of entrants who start a first session within 24 hours.
- % of entrants who complete a first qualifying session within 7 days.

**Integrity**
- % of started sessions that end as completed / too short / cancelled / expired.
- Cap-hit rate (should be meaningful but not dominant).
- Recovery success rate and recovery failure rate.
- Rate-limit and anomaly-flag rates.

**Retention**
- 7-day and 28-day return rate for participants with at least one qualifying session.
- Median qualifying sessions per active week.
- Active-day distribution (to detect overwork incentives).

**Competition health**
- Leaderboard participation: participants with >0 points / participants with a session.
- Category distribution.
- Tie frequency and top-100 score distribution.
- Theme adoption and theme-switch rate (aggregate).

**Quality**
- Core Web Vitals p75.
- Error rate by route.
- Accessibility audit pass rate per theme.
- Support/recovery complaints per 1,000 participants.

Do **not** optimise for total hours, session length, or daily active time. Those are anti-goals.

---

## 13. Unresolved product decisions

These require a product owner decision before implementation. The corresponding provisional defaults are in `DECISIONS.md`.

1. **Age gate and jurisdiction.** Is the minimum 16, 18, or 13 with parental consent? Which launch jurisdictions?
2. **Leaderboard visibility.** Is the global board public to signed-out visitors, or only to participants? Public improves transparency and growth; participants-only reduces scraping.
3. **Period timezone.** Confirm UTC for competition, with local-time personal statistics. A local-day board would fragment the global competition.
4. **Scoring constants.** Confirm the 30-minute minimum (a step), 180-minute maximum, 300-point daily cap, once-daily 10-point bonus, flat 1 point per minute, and 2,100 weekly cap.
5. **Weekly definition.** Confirm current ISO week (Monday–Sunday UTC) rather than a rolling 7-day window.
6. **Category enforcement.** Category selection is honour-declared for MVP; no written task explanation or automated proof is collected.
7. **Identity model.** Is recovery-by-code sufficient, or must cross-device continuity be possible without storing a code? The latter likely requires an email/OAuth option.
8. **Alias policy.** How often can an alias change? Are Unicode aliases allowed? How are impersonation and confusables handled?
9. **Sub-minimum sessions.** Should sessions under 30 minutes be blocked, allowed-but-unscored, or treated as a separate "warm-up" record?
10. **Reflections.** Should post-session notes be stored at all? If yes, are they encrypted, exportable, and deletable separately?
11. **Deletion vs leaderboard history.** When a participant deletes their data, should historical leaderboard rows be removed, anonymised, or retained as aggregate facts? This affects the privacy notice.
12. **Private leagues.** Is "League" only a metaphor for the global board, or does the MVP need small private groups?
13. **Moderation.** Who reviews anomaly flags and alias reports at launch? What is the response SLA?
14. **Monetisation.** None in MVP. If added, it must not sell scoring advantage or personal data.
15. **Default theme.** MINIMAL is proposed as default. Should first visit respect `prefers-color-scheme` by choosing NEXUS for dark preference? That may surprise users and weaken theme identity.
16. **Public statistics.** Should a participant be able to opt into a public profile later, and which fields would be public?

---

## 14. Non-goals and product guardrails

- Never reward more than the daily cap, regardless of hours worked.
- Never expose a participant's intent, exact session times, recovery data, or auth identifiers publicly.
- Never require a real name, email, phone, school, or employer to compete.
- Never use a theme to hide or alter the rules, scores, or safety-critical states.
- Never introduce a dependency, service, or AI feature that does not have a demonstrated product requirement.
- Never ship a theme that fails the accessibility contract, even if it looks better.
- Never use streak loss, countdown pressure, or public shame to drive retention.
- Never claim that a session was verified when it was only declared.

---

## 15. Related documents

- `DOMAIN.md` — entities, lifecycle, scoring concepts, edge cases, invariants.
- `ARCHITECTURE.md` — modules, stack, database, APIs, themes, testing.
- `SECURITY.md` — threat model, RLS, recovery, rate limits, privacy.
- `DESIGN.md` — five themes, token contract, accessibility, motion.
- `DECISIONS.md` — confirmed, provisional, open, and trade-offs.
- `AGENTS.md` — permanent implementation rules for AI agents and humans.

