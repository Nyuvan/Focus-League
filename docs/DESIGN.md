# Focus League — Design System and Theme Specification

**Status:** Task 01 deliverable. Pre-implementation.
**Purpose:** Define the six visual worlds, the shared token contract, typography, layout, accessibility, motion, and component rules so every theme is a complete interface rather than a recolour.

This document is normative for implementation. Components that bypass the token contract are defects, even if they look correct in one theme.

---

## 1. Design intent

Focus League is a competition interface used in short, repeated sessions. The design must do four jobs at once:

1. **Make starting easy.** Show a category selection and one start button; never require a written explanation.
2. **Make the timer trustworthy.** The clock is the largest, calmest thing on the screen. It does not fidget, gamify, or pressure.
3. **Make the result legible.** The participant sees exactly why a session scored what it did.
4. **Make competition human-sized.** A leaderboard is a table of aliases, not a wall of surveillance or a casino.

The six themes are six complete worlds for the same product. They may change the emotional temperature, typography, surfaces, borders, texture, and motion character. They must not change navigation, information hierarchy, permissions, scoring, labels, or interaction semantics.

### Design principles

- **One idea per screen.** The timer screen is the timer. The leaderboard screen is the board. Do not stack dashboards on dashboards.
- **The clock is the hero.** No hero-metric template, no fake statistics, no decorative charts around it.
- **Rules are visible where they matter.** The session screen links to the scoring rule; the leaderboard states its UTC period.
- **Restraint beats decoration.** Every theme earns its texture and motion; none is ambient noise.
- **Every state is designed.** Default, hover, focus, active, disabled, loading, error, success, empty.
- **Accessibility is the floor, not a theme variant.** A theme that fails contrast is not shippable.
- **No generic AI patterns.** No eyebrow labels, no identical icon-card grids, no purple-blue gradients, no glass panels as decoration, no emoji as icons, no fake testimonials or metrics.
- **The brief wins.** SKETCHBOOK is deliberately hand-drawn and UKIYO is deliberately print-inspired. Those choices are not "slop" when executed with authored geometry, real hierarchy, and restraint.

---

## 2. The six themes

| Theme | Default appearance | One-line world | Emotional target | Default? |
|---|---|---|---|---|
| **MINIMAL** | Light | An editorial performance journal | Clear, quiet, credible | Yes |
| **NEXUS** | Dark | A technical flight deck for deep work | Precise, electric, focused | No |
| **SKETCHBOOK** | Light | A working notebook with ink and paper | Playful, human, unpretentious | No |
| **FOREST** | Light | A calm field journal | Grounded, patient, natural | No |
| **UKIYO** | Light | A woodblock-print study | Considered, artistic, still | No |
| **AFTERSCHOOL.EXE** | Light | A nostalgic desktop after class: lavender windows, beveled controls, pixel type | Playful, nostalgic, crisp | No |

Each visual world supports both light and dark appearance. NEXUS defaults to dark; the other themes default to light. The appearance preference is independent of the theme choice and applies consistently across the whole app. Each theme/mode pairing keeps that theme's type and accent character while using purpose-built, readable surface tokens.

### What every theme must share

- The same route structure and navigation labels.
- The same timer, start/end/cancel semantics.
- The same scoring explanation and rule links.
- The same leaderboard columns and rank logic.
- The same form labels, error copy, and confirmation requirements.
- The same keyboard behaviour and focus order.
- The same accessible names and live-region announcements.
- The same token names; only values differ.

### What a theme may change

- Colour roles and category accent expression.
- Display/body/mono typefaces and type scale character.
- Surface treatment, border weight, radii, elevation.
- Texture family (within the budget in §6).
- Motion duration/easing character (within the reduced-motion contract).
- Illustration/motif language (original geometry only).
- Component shape (for example button radius), as long as hit targets and states remain.

---

## 3. Shared token contract

Tokens are layered:

```text
Primitive (theme-private)  →  Semantic (required contract)  →  Component (optional aliases)  →  UI
```

Components consume semantic and component tokens only. Theme files own primitives. A raw hex value, raw font stack, raw shadow, or raw duration in a component is a defect.

### 3.1 Required semantic colour roles

Every theme must define all of these. A missing token fails the theme contract test.

| Token | Role | Contrast expectation |
|---|---|---|
| `--color-canvas` | Page background | Base |
| `--color-surface` | Card/panel background | Distinguishable from canvas |
| `--color-surface-2` | Raised surface / hover | One step from surface |
| `--color-surface-3` | Sunken surface / wells | One step from surface |
| `--color-ink` | Primary text | ≥ 7:1 on canvas where possible; ≥ 4.5:1 minimum |
| `--color-ink-2` | Secondary text | ≥ 4.5:1 on canvas |
| `--color-muted` | Tertiary text, placeholders | ≥ 4.5:1 on canvas (do not use for essential body at lower ratio) |
| `--color-rule` | Hairline borders/dividers | ≥ 3:1 where it communicates a boundary |
| `--color-rule-strong` | Emphasised border | ≥ 3:1 |
| `--color-accent` | Brand fill / active emphasis | Decorative fill; pair with accent-ink |
| `--color-accent-hover` | Accent hover | One perceptual step |
| `--color-accent-ink` | Text/icon on accent fill | ≥ 4.5:1 on accent |
| `--color-accent-text` | Accent used as text/link on canvas | ≥ 4.5:1 on canvas |
| `--color-focus` | Focus ring | ≥ 3:1 against both adjacent surfaces |
| `--color-selection` | Text selection background | Readable with ink |
| `--color-success` | Success text/icon | ≥ 4.5:1 on canvas/surface |
| `--color-success-surface` | Success tint | Text remains readable |
| `--color-warning` | Warning text/icon | ≥ 4.5:1 on canvas/surface |
| `--color-warning-surface` | Warning tint | Text remains readable |
| `--color-danger` | Error/destructive text | ≥ 4.5:1 on canvas/surface |
| `--color-danger-surface` | Error tint | Text remains readable |
| `--color-info` | Informational text/icon | ≥ 4.5:1 on canvas/surface |
| `--color-overlay` | Modal scrim | Sufficient contrast with page |
| `--color-cat-cp` | Competitive programming category | ≥ 3:1 as a mark; pair with label |
| `--color-cat-oss` | Open source category | ≥ 3:1 as a mark; pair with label |
| `--color-cat-ai` | AI/ML category | ≥ 3:1 as a mark; pair with label |
| `--color-cat-speak` | Speaking category | ≥ 3:1 as a mark; pair with label |
| `--color-cat-cp-surface` | CP tint | Text readable |
| `--color-cat-oss-surface` | OSS tint | Text readable |
| `--color-cat-ai-surface` | AI tint | Text readable |
| `--color-cat-speak-surface` | Speaking tint | Text readable |

Category colour is never the only signal. Every category chip carries its name; every category chart has labels or a legend with text.

### 3.2 Typography tokens

| Token | Role |
|---|---|
| `--font-display` | Headings, timer numerals if the theme chooses, wordmark |
| `--font-body` | Body, labels, controls, navigation |
| `--font-mono` | Code, tabular data, duration/score numerals where appropriate |
| `--font-accent` | Optional outlier with exactly one role (for example a handwritten wordmark) |
| `--weight-display` | Display weight (typically 500–700) |
| `--weight-body` | Body weight (400; dark themes may use 350) |
| `--weight-strong` | Strong body weight (600) |
| `--text-display` | Fluid display size |
| `--text-h1` | Page title |
| `--text-h2` | Section heading |
| `--text-h3` | Card/subsection heading |
| `--text-body` | Default body |
| `--text-small` | Secondary UI text |
| `--text-caption` | Captions, metadata |
| `--text-label` | Form labels; sentence case, untracked |
| `--text-numeric` | Tabular numerals for scores/durations |
| `--leading-display` | Display line height |
| `--leading-body` | Body line height |
| `--tracking-display` | Display tracking (never below -0.04em) |
| `--measure` | Body measure (65–75ch target) |

**Label rule:** labels are sentence case, in the body face, one step smaller, and untracked. No uppercase tracked eyebrows, no small caps, no decorative labels above headings. NEXUS may use mono for *data* labels (durations, IDs, timestamps), never for generic section labels.

### 3.3 Space, shape, elevation, texture

| Token group | Tokens | Rule |
|---|---|---|
| Spacing | `--space-1` … `--space-12` | 4-based scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 |
| Layout | `--container-max`, `--gutter`, `--section-gap`, `--grid-gap` | Fluid gutters; capped measure |
| Radii | `--radius-xs`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-pill`, `--radius-full` | One radius per nesting level |
| Borders | `--border-hair`, `--border-strong` | Width never changes on state; colour does |
| Shadows | `--shadow-1`, `--shadow-2`, `--shadow-3`, `--shadow-none` | One elevation strategy per theme |
| Texture | `--texture-image`, `--texture-opacity`, `--texture-blend`, `--texture-size` | Budgeted; never animated; `pointer-events: none` |
| Z-index | `--z-base`, `--z-raised`, `--z-sticky`, `--z-overlay`, `--z-modal`, `--z-toast` | No arbitrary z-index |
| Focus | `--focus-width`, `--focus-offset`, `--focus-color` | 2px ring, 2px offset; inset on inputs |

### 3.4 Motion tokens

| Token | Role |
|---|---|
| `--dur-instant` | 0–80ms; state acknowledgement |
| `--dur-fast` | 120–160ms; hover/press |
| `--dur-base` | 180–240ms; standard enter/exit |
| `--dur-slow` | 260–320ms; theme-specific reveal |
| `--ease-standard` | Hover, colour and theme crossfades (gentle in-out) |
| `--ease-entrance` | Elements arriving (strong ease-out) |
| `--ease-exit` | Elements leaving (brief, also ease-out; never ease-in) |
| `--ease-emphasis` | One authored moment; the only overshoot curve |
| `--motion-character` | still / precise / playful / calm / ink; themes map it to the presets below |
| `--press-scale`, `--press-shift` | Button press depth |
| `--hover-lift` | Theme-card hover travel; `0px` where the character is still |
| `--reveal-offset`, `--reveal-duration` | One-time entrance distance and length |
| `--stagger-step` | Delay between sibling reveals (14–48ms by character) |
| `--progress-duration` | Linear glide for the timer's qualifying bar; always under 1s |

Rules: animate `transform` and `opacity` only for UI motion. Never animate `width`, `height`, `top`, `left`, or `transition: all`. Reduced motion sets all durations and delays to near-zero, swaps reveals to opacity-only, and removes press/hover transforms; content is visible by default. Reveals run once on mount; no perpetual decorative motion.

### 3.5 Component tokens

| Token | Used by |
|---|---|
| `--button-height`, `--button-radius`, `--button-padding-x` | Buttons |
| `--input-height`, `--input-radius` | Inputs/selects |
| `--card-radius`, `--card-border`, `--card-shadow`, `--card-padding` | Cards/panels |
| `--chip-radius`, `--chip-height` | Category chips |
| `--nav-height`, `--rail-width` | App shell |
| `--timer-size`, `--timer-weight`, `--timer-tracking` | Timer numerals |
| `--row-height`, `--row-hover` | Leaderboard rows |
| `--rule-weight` | Dividers |

Component tokens are aliases, not a second theme. They must resolve from semantic tokens.

### 3.6 Token completeness test

A test parses the theme registry and asserts that every required semantic token is defined for all six themes, with a non-empty value. It also asserts:

- No component CSS contains a raw hex colour or `font-family` outside theme/token files.
- No `transition: all`.
- No animation of layout properties.
- Every theme sets `color-scheme`.
- Every theme defines a focus colour with ≥ 3:1 contrast against canvas and surface (measured in a browser or via a contrast utility).

---

## 4. Colour and type at a glance

The values below are **starting points**. Every pairing must be measured before shipping; a palette is not accessible because it looks accessible.

### 4.1 Core colour roles

| Token | NEXUS | SKETCHBOOK | FOREST | UKIYO | MINIMAL |
|---|---|---|---|---|---|
| `--color-canvas` | `#070B12` | `#F6F0E4` | `#F3F0E7` | `#F4EBDD` | `#FAFAF8` |
| `--color-surface` | `#0D1520` | `#FFFBF3` | `#FBF8F0` | `#FAF4E9` | `#FFFFFF` |
| `--color-surface-2` | `#12202E` | `#F1E8D8` | `#F1EDE1` | `#F1E6D3` | `#F4F3EF` |
| `--color-surface-3` | `#09101A` | `#E8DDCA` | `#E8E2D3` | `#EADCC6` | `#ECEBE6` |
| `--color-ink` | `#E8F4F8` | `#24221E` | `#1C2A22` | `#1E2A2E` | `#17181A` |
| `--color-ink-2` | `#B7CBD5` | `#4A463D` | `#3D4D42` | `#3F4B4A` | `#3F4147` |
| `--color-muted` | `#8FA6B2` | `#5E5A50` | `#56645A` | `#5C6663` | `#5F6168` |
| `--color-rule` | `#1E3340` | `#C9BFAE` | `#C9C2B2` | `#C9B99F` | `#D9D7D0` |
| `--color-rule-strong` | `#2C4A5C` | `#8E8372` | `#8A957F` | `#9A876C` | `#A9A69D` |
| `--color-accent` | `#4DE3FF` | `#B8492B` | `#3E6B4A` | `#23405C` | `#B23A2A` |
| `--color-accent-hover` | `#7CEBFF` | `#C34B2A` | `#31583C` | `#1B3349` | `#922A1E` |
| `--color-accent-ink` | `#001014` | `#FFF8F0` | `#F7F4EC` | `#F7F1E5` | `#FFFFFF` |
| `--color-accent-text` | `#8CEFFF` | `#A83D25` | `#2F5D46` | `#23405C` | `#9A2F22` |
| `--color-focus` | `#9AF4FF` | `#1F5FA8` | `#2F5D46` | `#23405C` | `#1F4FD8` |
| `--color-success` | `#8BE28B` | `#356741` | `#3E6B4A` | `#4F6B44` | `#2F6B4F` |
| `--color-warning` | `#FFC857` | `#8A5A00` | `#8A5A33` | `#805B22` | `#8A5A00` |
| `--color-danger` | `#FF8A8A` | `#A83232` | `#9A3D33` | `#A33A2A` | `#A83232` |

### 4.2 Category marks

| Token | NEXUS | SKETCHBOOK | FOREST | UKIYO | MINIMAL |
|---|---|---|---|---|---|
| `--color-cat-cp` | `#4DE3FF` | `#356A8A` | `#3E6B4A` | `#23405C` | `#1F4FD8` |
| `--color-cat-oss` | `#9BE564` | `#4F7A4A` | `#6E8B4A` | `#6E7B52` | `#2F6B4F` |
| `--color-cat-ai` | `#B69CFF` | `#C94F32` | `#8A5A33` | `#B5452F` | `#B23A2A` |
| `--color-cat-speak` | `#FFC857` | `#B8862F` | `#B25E3E` | `#9A7433` | `#8A5A00` |

Category surfaces are low-chroma tints of these marks, at 10–14% in light themes and 14–18% in NEXUS. Text on a category surface uses `--color-ink` or the category mark only if contrast passes; otherwise use ink and the mark as a left icon/dot with a text label. No one-sided coloured bar on a rounded card.

### 4.3 Typography

| Role | NEXUS | SKETCHBOOK | FOREST | UKIYO | MINIMAL |
|---|---|---|---|---|---|
| Display | `Tektur` | `Shantell Sans` | `Newsreader` | `Shippori Mincho` | `Newsreader` |
| Body | `Hanken Grotesk` | `Karla` | `Karla` | `IBM Plex Sans` | `Hanken Grotesk` |
| Mono | `JetBrains Mono` | `DM Mono` | `IBM Plex Mono` | `IBM Plex Mono` | `JetBrains Mono` |
| Accent/outlier | — | `Shantell Sans` (wordmark) | — | — | — |
| Display character | Technical, squared, precise | Hand-drawn, warm, informal | Literary, calm, optical | Mincho serif, print-like | Editorial serif, credible |
| Body character | Neutral grotesk | Humanist sans | Humanist sans | Neutral grotesk | Neutral grotesk |

All faces are Google Fonts/OFL or otherwise licensed for web use. Self-host through `next/font`, subset to Latin, and record the licence. Avoid Inter, Roboto, Open Sans, Lato, Poppins, Montserrat, Raleway, DM Sans, and system-ui as the display or body voice. `Newsreader` is used by two themes but in different worlds; that is acceptable because the palette, surfaces, and layout carry the distinction. If the two themes feel too similar in review, replace FOREST's display with `Alegreya` or `Marcellus`.

### 4.4 Type scale

| Token | Size | Line height | Use |
|---|---|---|---|
| `--text-display` | `clamp(2.75rem, 6vw, 5.5rem)` | 0.95 | Landing hero, timer numerals where the theme uses display |
| `--text-h1` | `clamp(2rem, 4vw, 3.5rem)` | 1.0 | Page title |
| `--text-h2` | `clamp(1.5rem, 2.5vw, 2.25rem)` | 1.1 | Section heading |
| `--text-h3` | `1.25rem` | 1.25 | Card/subsection |
| `--text-body` | `1rem` | 1.6 | Body |
| `--text-small` | `0.875rem` | 1.5 | Secondary UI |
| `--text-caption` | `0.75rem` | 1.4 | Metadata |
| `--text-label` | `0.8125rem` | 1.2 | Form labels, sentence case |
| `--text-numeric` | `1rem` | 1.2 | Tabular data; `font-variant-numeric: tabular-nums` |

- Body minimum 16px. Never smaller than 14px for functional text.
- Display tracking floor: `-0.04em`; prefer `-0.02em` to `-0.03em`.
- Timer numerals: mono or display, `font-variant-numeric: tabular-nums`, `clamp(3.5rem, 12vw, 8rem)`, weight 500–600, tracking `-0.02em`. The timer must not reflow as digits change; reserve the widest digit width.
- Headings use one weight and one colour per theme. Do not italicise one word inside a heading.
- Body measure 65–75ch on reading pages; app panels may be narrower.
- Labels are sentence case, untracked. No uppercase tracked labels, no small caps, no eyebrow above a heading.

---

## 5. Layout and responsive behaviour

### 5.1 App shell

**Desktop (≥ 60rem):**
- Left rail 232–248px: wordmark, primary nav (Focus, Leaderboard, Stats), secondary (Appearance, Settings), identity chip at the bottom.
- Main content max 1100–1200px with generous gutters.
- A single primary action per screen. The rail does not contain a competing "Start" button when the dashboard already has one.

**Mobile (< 60rem):**
- Top bar with wordmark and identity/theme access.
- Bottom navigation with four items: Focus, Board, Stats, Settings. Appearance lives in Settings or the identity menu.
- Content gutters 16–20px; safe-area insets respected.
- Bottom nav height ≥ 56px plus `env(safe-area-inset-bottom)`.

**Breakpoints:** two shared breakpoints in `rem`: 40rem (type/layout step) and 60rem (rail/layout switch). Add a third only where content genuinely breaks (for example the leaderboard table at 48rem). Never use device sniffing; use capability queries for hover/pointer.

### 5.2 Key screens

**Dashboard**
- Current active session card, or a start form.
- Today's score and cap progress (thin rule, not a progress ring).
- One line of context: "You have 2 qualifying sessions today."
- Recent sessions (3) with status and points.
- No invented streak pressure, no fake rank, no decorative charts.

**Focus/session**
- Visible category selection, then one-tap start. Do not show a required intent field.
- Timer as the visual anchor.
- Server-synced status and expiry.
- Primary action: End session. Secondary: Cancel (with confirmation).
- A quiet rules link: "How scoring works."
- No leaderboard, notifications, or stats competing for attention.

**Result**
- Status: Completed / Too short / Cancelled / Expired / Voided.
- Duration, raw points, awarded points, cap applied, scoring version.
- One-sentence explanation.
- Primary: Start another (if cap not reached) or Back to dashboard.
- If capped: "You reached today's scoring cap. This session is logged but adds no league points."

**Leaderboard**
- Period toggle (Daily / Weekly), scope tabs (Overall + four categories).
- Table: position, alias, score, credited focus time. Session count and active days are private and never appear publicly. On mobile, keep position, alias, score and time visible.
- Own row pinned if outside top 100, with a "You" label and a tinted background (not a one-sided bar).
- Period label and "League periods use UTC" note.
- Empty state: one line, one explanation, one action.

**Stats**
- Private by default. Total qualifying sessions, minutes, points, active days, category split.
- A simple 12-week activity strip (not a fake heatmap of every hour). Use text labels and accessible table alternative.
- Session history with status filters.
- No public sharing in MVP.

**Appearance**
- Five theme cards with a live miniature (timer, button, leaderboard row, category chip).
- Preview / Apply / Restore default.
- Current theme indicated by text + check icon, not colour alone.
- Theme cards are a radio group with keyboard support.
- A Light / Dark control applies the color appearance across every theme and saves immediately.
- Theme miniatures preview the selected color appearance.

### 5.3 Responsive rules

- No horizontal scrolling at 320px.
- `overflow-x: clip` on `html` and `body`; never `hidden`, never `100vw`.
- Grid tracks with images use `minmax(0, 1fr)`; display headings use `overflow-wrap: break-word; min-width: 0`.
- Tables restack into labelled blocks on mobile; do not squeeze ten columns.
- Buttons and nav links do not wrap; shorten labels or collapse the row.
- Use `dvh`/`svh` for full-height surfaces, never `vh`.
- Test at 320, 375, 414, 768, 1024, 1280, 1440, 1920.

---

## 6. Theme specifications

### 6.1 NEXUS — futuristic technical dark

**Concept:** A flight deck for deep work. Near-black blue, electric cyan signal, thin technical rules, tabular numerals. The mood is precise, not neon-cyberpunk. No glass panels, no fake HUD clutter, no decorative scanlines everywhere.

**Palette:** canvas `#070B12`; surface `#0D1520`; raised `#12202E`; ink `#E8F4F8`; secondary `#B7CBD5`; muted `#8FA6B2`; rule `#1E3340`; accent `#4DE3FF`; accent ink `#001014`; focus `#9AF4FF`.

**Typography:** `Tektur` display (500/600), `Hanken Grotesk` body (400/500), `JetBrains Mono` data. Display tracking `-0.015em`; no all-caps labels. Mono is reserved for durations, scores, version numbers, and technical metadata.

**Surfaces and shape:**
- Flat surfaces with a 1px cyan-tinted border. Radius 4–8px. No drop shadows; elevation is a lighter surface plus a hairline inset ring.
- A 24px technical grid at 3–4% opacity may sit behind the app shell or hero, never under body text. `pointer-events: none`, `aria-hidden`.
- Active session gets a cyan hairline and a small live dot with a text label ("Live"), not a pulsing glow loop.

**Components:**
- Primary button: cyan fill, dark ink, 6px radius, 44–48px height. Hover lightens; focus ring is a 2px light cyan ring with 2px offset.
- Secondary: transparent with 1px cyan-tinted border; hover surface-2.
- Cards: surface, 1px rule, 8px radius, no shadow.
- Inputs: surface-3 well, 1px rule, inset focus ring.
- Leaderboard row: 1px bottom rule, hover surface-2, score in mono tabular.
- Timer: mono or Tektur, light cyan-white, no glow. The active state is signalled by a cyan hairline and a text label, not a halo.

**Texture:** one technical grid artifact family; no grain, no scanlines. The grid is a surface, not ambience over text.

**Motion:** precise. 120–180ms, `cubic-bezier(0.2, 0, 0, 1)`. State changes move 2px at most. One entrance: the timer fades/scales from 0.99 to 1 on mount. No looping animation. Reduced motion: instant.

**Accessibility pitfalls:** cyan is a signal, not body text; use ink for paragraphs. Ensure the grid never reduces text contrast. Do not use pure black `#000` or pure white `#fff`. Focus ring must survive on both canvas and surface.

**Artwork:** original CSS grid, authored SVG corner brackets/marks if needed. No copied HUD assets, no glass, no fake code rain.

### 6.2 SKETCHBOOK — hand-drawn notebook

**Concept:** A working notebook on a desk. Warm paper, dark ink, tomato-red accents, handwritten display, ruled note areas, small original doodle marks. Playful but still a serious tool. No fake browser windows, no clip-art scenes, no Comic Sans.

**Palette:** canvas `#F6F0E4`; surface `#FFFBF3`; raised `#F1E8D8`; ink `#24221E`; secondary `#4A463D`; muted `#5E5A50`; rule `#C9BFAE`; accent `#B8492B`; accent text `#A83D25`; focus `#1F5FA8`; success `#356741`; danger `#A83232`.

**Typography:** `Shantell Sans` display and wordmark (500–700), `Karla` body (400/500), `DM Mono` data. Handwriting is for headings, wordmark, and short annotations only; never body, labels, or long instructions. Display sizes stay ≥ 24px for legibility.

**Surfaces and shape:**
- Paper surface with a subtle fiber texture at ≤ 0.06 page-wide, ≤ 0.12 inside a note plate.
- Cards: 1.5–2px ink border, 12px radius, soft pencil shadow (`2px 3px 8px rgba(36,34,30,0.12)`), not a hard black block shadow.
- Ruled lines: 28px repeating linear gradient at 4–5% ink, only inside note/reflection areas, never under the timer or body copy.
- Corner "tape" or dog-ear marks: one artifact family, used sparingly on one card per screen, authored CSS/SVG.

**Components:**
- Primary button: tomato fill, warm white ink, 10–12px radius, 44–48px height, slight 1px press translate.
- Secondary: paper with 2px ink border; hover a warm tint.
- Inputs: paper, 2px ink border, 10px radius; focus ring blue with 2px offset.
- Category chip: hand-drawn underline or small authored glyph + text; no emoji.
- Leaderboard row: ink rule, hover warm tint, rank in a small hand-drawn circle (authored SVG, not a CSS circle alone).
- Timer: Shantell Sans numerals? Handwritten digits can hurt scanning; use `DM Mono` for timer numerals, with a Shantell label. This keeps the clock trustworthy.

**Texture:** one paper-fiber artifact family. No animated grain. No faux coffee stains, no torn-paper Photoshop collages, no sketch-style scenes. Doodle marks are crisp authored line geometry (arrow, asterisk, squiggle, underline), `aria-hidden`.

**Motion:** friendly. 160–220ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`. A checkmark may draw once; a card may enter with a 2px lift. No infinite wiggle. Reduced motion: instant, no draw.

**Accessibility pitfalls:** handwritten display can reduce legibility; keep it for short headings and test at 200% zoom. Ink on paper must stay ≥ 7:1 where possible. The paper texture must not lower body contrast. Focus ring must be visible on tomato fills.

**Artwork:** original doodles authored for Focus League. No copied notebook templates, no stock doodle packs, no AI-generated sketch scenes. If a texture is used, it is CSS/SVG, not a large image.

### 6.3 FOREST — botanical field journal

**Concept:** A calm field journal. Warm ivory paper, deep forest ink, moss and bark accents, generous spacing, original leaf-line motifs. Grounded and patient, not a spa advertisement.

**Palette:** canvas `#F3F0E7`; surface `#FBF8F0`; raised `#F1EDE1`; ink `#1C2A22`; secondary `#3D4D42`; muted `#56645A`; rule `#C9C2B2`; accent `#3E6B4A`; accent text `#2F5D46`; focus `#2F5D46`; warning `#8A5A33`; danger `#9A3D33`.

**Typography:** `Newsreader` display (450–600, optical sizing), `Karla` body (400/500), `IBM Plex Mono` data. Display tracking `-0.02em`; body 16–18px; line height 1.6–1.7.

**Surfaces and shape:**
- Flat paper surfaces with 1px sage rules, 12–16px radii, very soft shadow (`0 8px 24px rgba(28,42,34,0.06)`) or none. Cards are not glass.
- A linen/paper weave at ≤ 0.05 opacity may sit on the page or a single plate. No leaf pattern over body text.
- Original leaf/fern line art as an authored SVG motif in the hero or empty state, not as repeated decoration. One motif per screen.

**Components:**
- Primary button: forest fill, ivory ink, 10px radius, 46px height. Hover deepens.
- Secondary: transparent with 1px sage border; hover surface-2.
- Inputs: surface, 1px sage border, 10px radius; focus ring forest.
- Category chip: small authored leaf/line glyph + text, or a simple dot; never colour alone.
- Leaderboard row: hairline rule, hover pale moss tint; score in mono.
- Timer: Newsreader or IBM Plex Mono, large, calm; no progress ring.

**Texture:** one linen/paper weave artifact family. No animated leaves, no parallax, no stock forest photography in the MVP.

**Motion:** calm. 220–280ms, `cubic-bezier(0.16, 1, 0.3, 1)`. A single "grow" reveal (opacity + 4px translate) on the dashboard cards; no looping. Reduced motion: instant.

**Accessibility pitfalls:** muted greens can fall below 4.5:1; use the darker accent-text token for links. The weave must not sit under body text. Keep serif display sizes generous; do not use Newsreader for tiny labels.

**Artwork:** original botanical line SVGs, authored or licensed with attribution. No pressed-flower scans unless licensed. No AI-generated forest imagery.

### 6.4 UKIYO — woodblock-print study

**Concept:** A woodblock-print study for focused work. Washi paper, indigo, vermilion, matcha, muted gold, asymmetric composition, generous negative space, hairline rules, original wave/cloud geometry. Respectful of the tradition; no costume, faux calligraphy, or imperial symbols. The card pairs UKIYO with its real Japanese name, 浮世, while English remains the readable primary label.

**Palette:** canvas `#F4EBDD`; surface `#FAF4E9`; raised `#F1E6D3`; ink `#1E2A2E`; secondary `#3F4B4A`; muted `#5C6663`; rule `#C9B99F`; accent `#23405C`; accent text `#23405C`; focus `#23405C`; vermilion `#B5452F`; matcha `#6E7B52`; gold `#9A7433`; danger `#A33A2A`.

**Typography:** `Shippori Mincho` display (500/600), `IBM Plex Sans` body (400/500), `IBM Plex Mono` data. English headings use the Latin Mincho forms with open tracking; the bilingual theme name uses a Japanese Mincho system fallback. Keep English primary copy for clarity; no all-caps labels or faux calligraphy.

**Surfaces and shape:**
- Washi paper with a fiber texture at ≤ 0.05 page-wide; cards use a hairline border and 2–4px radius; no drop shadow. Elevation is a slightly lighter paper or an inset hairline.
- One deckled edge may be used on a single plate per page (hero or result card), not on every card.
- Original seigaiha-inspired wave geometry at 3–4% opacity in the hero only; no Rising Sun rays, no torii gates, no geisha imagery, no faux calligraphy.

**Components:**
- Primary button: indigo fill, washi ink, 2px radius, 46px height. Hover deepens.
- Secondary: transparent with 1px indigo border.
- Inputs: washi surface, 1px rule, 2px radius; focus ring indigo.
- Category chip: vermilion/matcha/gold dot or authored wave mark + text.
- Leaderboard row: hairline rule, hover pale indigo tint; score in mono.
- Timer: Shippori Mincho or IBM Plex Mono, large, still. A thin horizontal rule beneath, not a progress ring.

**Texture:** one washi-fiber artifact family, plus one optional deckled edge on one plate. These belong to the same print lineage and count as one family. No gold foil gradients, no animated ink.

**Motion:** ink-like. 260–320ms, `cubic-bezier(0.22, 1, 0.36, 1)`. Opacity and 4px translate; a single brush-like underline draw on the active nav. No bouncing. Reduced motion: instant, static underline.

**Accessibility pitfalls:** vermilion and gold can fail contrast on washi; use them for marks and large text only, and use ink or indigo for body/link text. Ensure the fiber texture does not reduce contrast. Do not use colour alone to distinguish categories.

**Artwork:** original geometric wave/cloud SVGs inspired by public-domain traditional motifs; attribution recorded. No copied ukiyo-e prints, no museum scans without a licence.

### 6.5 MINIMAL — editorial performance journal (default)

**Concept:** A clean editorial performance journal. Off-white paper, near-black ink, one signal red, a literary serif for headlines, a neutral grotesk for UI, mono for data. The default should feel considered, not empty.

**Palette:** canvas `#FAFAF8`; surface `#FFFFFF`; raised `#F4F3EF`; sunken `#ECEBE6`; ink `#17181A`; secondary `#3F4147`; muted `#5F6168`; rule `#D9D7D0`; accent `#B23A2A`; accent text `#9A2F22`; focus `#1F4FD8`; success `#2F6B4F`; warning `#8A5A00`; danger `#A83232`.

**Typography:** `Newsreader` display (450–600), `Hanken Grotesk` body (400/500), `JetBrains Mono` data. Display tracking `-0.025em`; body 16–17px; generous leading. The wordmark is Newsreader 600, not the body face at 600.

**Surfaces and shape:**
- Flat, no shadows. 1px rules, 4–6px radii, white cards on off-white canvas. One radius per nesting level.
- Generous whitespace; a 12-column editorial grid; rules separate sections instead of cards everywhere.
- No texture. Data visualisation uses rules, labels, and tabular numerals, not decorative rings.

**Components:**
- Primary button: ink or signal red fill, white ink, 4px radius, 44px height. Hover darkens.
- Secondary: transparent with 1px ink border.
- Inputs: white, 1px muted border, 4px radius; focus ring blue.
- Category chip: small label with a category mark; text + colour.
- Leaderboard row: hairline rules, hover surface-2; score in mono tabular; own row tinted, with a "You" label.
- Timer: Newsreader or JetBrains Mono, very large, black, tabular. No decoration.

**Texture:** none. This is the control theme and the accessibility baseline.

**Motion:** restrained. 120–160ms, `cubic-bezier(0.4, 0, 0.2, 1)`, opacity only where possible. One page-level fade on route change at most; no card entrance choreography. Reduced motion: instant.

**Accessibility pitfalls:** the signal red must not be used for small body text unless it passes; use `--color-accent-text`. Hairlines must still meet 3:1 where they define a control boundary. Do not let "minimal" become low-contrast grey-on-grey.

**Artwork:** typography and rules are the visual language. No stock photography, no decorative illustration.

---

## 7. Component consistency

### 7.1 Buttons

- Variants: primary, secondary, ghost, danger. One primary per view.
- Heights: 44px minimum; 48px on touch-first surfaces. Icon buttons 44×44 with an expanded hit area.
- Eight states: default, hover (inside `@media (hover: hover)`), focus-visible, active, disabled, loading, error (where applicable), success (where a real request completed).
- Loading keeps the label readable and the width stable; a spinner replaces the leading icon or sits inline.
- Disabled uses `opacity: 0.55`, `cursor: not-allowed`, and the native `disabled` attribute; never colour alone.
- Button labels name the action: "End session", not "Submit". No arrows glued to link text.

### 7.2 Inputs and forms

- Visible label above every field; no placeholder as label.
- Helper text below; error replaces the helper in the same reserved line.
- Border width never changes on focus; use an inset ring/outline.
- Validate on blur after touch, then on input.
- Required fields have a visible word, not only `*`.
- Textareas resize vertically with a minimum height.
- Selects keep native keyboard behaviour; custom chevrons only.
- The submit button disables only while in flight.

### 7.3 Cards and panels

- One elevation strategy per theme: border, shadow, or surface step — never border + wide shadow as a "ghost card".
- No card inside a card. If content needs grouping inside a card, use a rule or a surface step, not a nested card.
- Radius per nesting level; a card at 12px does not contain a 12px card.
- No one-sided coloured bar down a rounded box.

### 7.4 Category chips

- Always include the category name as text.
- Include a mark (dot, authored glyph, or small icon) for secondary recognition.
- Use the category surface tint plus ink text; the mark may carry the category colour.
- Never rely on four colours alone; colour-blind users must be able to read the label.
- Selected state uses a ring/check plus text, not only a colour change.

### 7.5 Leaderboard

- Columns: position, alias, score, credited focus time, period/category label. Session count and active days are private and never appear publicly. On mobile, position + alias + score + time remain visible.
- Credited time is summed from the same `score_awards` rows as score (server-side, same period/scope), so the two can never disagree; format as `42h 30m`.
- Score uses tabular numerals and the mono face.
- Ties show the same number and a subtle "=" or "tied" label in the row detail, not a different rank.
- Own row: tinted background + "You" text label. No one-sided bar.
- Empty state: "No qualifying sessions yet in this period." + one line on how to enter + action.
- The period and UTC note are always visible, not hidden in a tooltip.

### 7.6 Timer

- Largest element on the session screen; reserved width; tabular numerals.
- Status text: "Active", "Ending soon", "Expired", "Completed".
- A thin linear progress rule may show elapsed/remaining; it is functional, not decorative. No progress ring.
- The end action is primary; cancel is secondary and requires confirmation.
- Screen-reader announcements: start, 5 minutes remaining, expiry, completion. Never every second.
- Do not show a fake "focus score" or productivity percentage.

### 7.7 Theme preview card

- A real miniature of the interface: timer numerals, one button, one leaderboard row, one category chip.
- The card is a radio option in a `radiogroup`; arrow keys move selection, Space/Enter applies preview.
- Current theme: text "Current" + check icon, not colour alone.
- Preview state is announced ("Previewing NEXUS. Not applied.").
- Restore default is always available and labelled "Restore MINIMAL".

---

## 8. Motion principles

1. **Motion explains a state change.** Start/end, error, success, theme preview. It is not ambient decoration.
2. **One authored moment per screen.** A single reveal or state transition, not an identical entrance on every card.
3. **Fast enough to feel responsive.** 120–240ms for most UI; 260–320ms only for a theme-specific reveal.
4. **Composite-only.** `transform` and `opacity`; never `width`, `height`, `top`, `left`, or `transition: all`.
5. **No looping.** No pulsing dots, drifting grain, bouncing arrows, or infinite shimmer.
6. **Reduced motion is a first-class mode.** Durations collapse, transforms are removed, content is visible by default.
7. **No hover-only information.** Touch users get the same content.
8. **Respect the timer.** No animation may obscure the clock or cause it to reflow.

| Theme | Character | Duration | Easing | One allowed moment |
|---|---|---|---|---|
| MINIMAL | Still | 120–160ms | `cubic-bezier(0.4, 0, 0.2, 1)` | Page fade |
| NEXUS | Precise | 120–180ms | `cubic-bezier(0.2, 0, 0, 1)` | Timer mount 0.99→1 |
| SKETCHBOOK | Playful | 160–220ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Checkmark draw |
| FOREST | Calm | 220–280ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Card grow 4px |
| UKIYO | Ink | 260–320ms | `cubic-bezier(0.22, 1, 0.36, 1)` | Nav underline draw |

Reduced motion:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

Also remove non-essential transforms in the reduced-motion branch; do not rely on the blanket rule alone for transform-based reveals.

---

## 9. Accessibility contract

Every theme, every component, every state:

- **Contrast:** body/placeholder ≥ 4.5:1; large text ≥ 3:1; UI boundaries and focus rings ≥ 3:1. Measure on the textured result, not the flat token.
- **Keyboard:** every action reachable and operable; logical order; no keyboard trap; Escape closes overlays; arrow keys work in radio/tab groups.
- **Focus:** visible 2px ring with 2px offset; never `outline: none` without a replacement; focus ring not clipped by `overflow: hidden`.
- **Targets:** ≥ 44×44 CSS px for touch; expanded hit areas for icon buttons.
- **Labels:** visible labels for inputs; accessible names for icon buttons; no placeholder-only labels.
- **Errors:** text + `aria-invalid` + `aria-describedby`; not colour alone; the error says what broke and how to fix it.
- **Live regions:** timer status changes are announced politely; do not announce every second; leaderboard updates do not steal focus.
- **Semantics:** one `h1` per page; landmarks; table headers; list semantics; `aria-current` for nav.
- **Zoom:** usable at 200%; no content clipped at 320px width; no horizontal scroll.
- **Forced colours:** test Windows High Contrast; borders and focus remain visible.
- **Motion:** reduced motion; no parallax; no autoplay; no flashing above 3 Hz.
- **Theme preview:** the preview is not a colour-only decision; each card has a name and description.
- **Language:** `lang="en"`; if localised later, set per-locale and allow 30–40% longer strings.

### Theme-specific checks

| Theme | Must verify |
|---|---|
| NEXUS | Cyan on dark, focus ring on surface, no pure black/white, grid not under text |
| SKETCHBOOK | Handwriting legibility at 200%, ink contrast on paper, texture not under body |
| FOREST | Muted green contrast, serif display at small sizes, weave opacity |
| UKIYO | Vermilion/gold contrast, washi texture, no cultural pastiche or imperial symbols |
| MINIMAL | Hairline boundary contrast, signal red for small text, no grey-on-grey |

---

## 10. Theme preview, apply, restore, persist

### 10.1 Flow

1. `/appearance` offers one Light / Dark appearance control and lists the six themes as radio cards with live minis.
2. **Preview** applies the theme to the app shell and a representative component set without persisting. A sticky bar says "Previewing NEXUS" with **Apply** and **Cancel**.
3. **Apply** persists: cookie immediately; Participant record if authenticated. The sticky bar disappears; a polite live region says "NEXUS applied."
4. Choosing Light or Dark applies that color appearance across all themes and persists it immediately.
5. **Restore default appearance** applies MINIMAL in light mode.
6. Navigating away from `/appearance` while previewing cancels the theme preview unless the user applied it; the selected color appearance remains applied.
7. The theme and color appearance survive reload and new tabs.

### 10.2 No flash of wrong theme

- The server reads the theme and color-appearance cookies and renders `data-theme` and `data-mode` on `<html>`.
- A nonce-protected inline script runs before first paint to set both attributes from the cookie/local fallback.
- The script is tiny, has no user data, and cannot throw (wrap in try/catch).
- If the theme cookie is absent, render MINIMAL. If the mode cookie is absent, use the theme's default appearance.
- Do not load a default theme and then swap after hydration.

### 10.3 Persistence precedence

1. Theme and appearance cookies.
2. Matching local preferences when cookies are unavailable.
3. MINIMAL in light appearance.

Invalid values fall back to MINIMAL and are cleared. Do not keep a broken theme ID in a cookie indefinitely.

---

## 11. Implementation rules

### 11.1 CSS and Tailwind

- `src/styles/tokens.css` defines the contract and MINIMAL fallbacks on `:root`.
- `src/styles/themes/<id>.css` defines `[data-theme="<id>"]` overrides.
- `src/styles/themes.css` imports all six theme blocks and the shared mode variants once.
- Tailwind v4 maps semantic tokens with `@theme inline`:

```css
@theme inline {
  --color-canvas: var(--color-canvas);
  --color-surface: var(--color-surface);
  --color-ink: var(--color-ink);
  /* ... */
  --font-display: var(--font-display);
  --font-body: var(--font-body);
}
```

- Components use `bg-surface`, `text-ink`, `border-rule`, etc. No `bg-[#...]`, no `text-[#...]`, no arbitrary font families.
- A stylelint rule or custom test rejects raw colours/fonts outside theme files.
- All six theme blocks are bundled; do not lazy-load a theme on click (it causes a flash and a network dependency).
- `data-mode` sets `color-scheme`; every theme supplies both light and dark semantic palettes.

### 11.2 Fonts

- Self-host through `next/font` or local files; no runtime Google Fonts requests.
- Load only the weights used; `display: swap`; metric-compatible fallbacks.
- `font-synthesis: none`; load italics if a theme uses them.
- Timer numerals use `font-variant-numeric: tabular-nums` and a reserved width.
- Record each font's licence and source in the project's asset credits (future file, not created in Task 01).

### 11.3 Texture

- One artifact family per theme/page.
- `pointer-events: none`, `aria-hidden="true"`, tokenised opacity.
- Page-wide grain/fiber ≤ 0.08; inside a plate ≤ 0.15; under body text ≤ 0.05 or none.
- Never animate texture. Never use a large image where CSS/SVG works.
- Measure contrast on the textured result.

### 11.4 Artwork and licensing

- Original SVG/CSS authored for Focus League, or assets with a clear licence that permits commercial web use and modification.
- No copying from Awwwards sites, Dribbble, Pinterest, or another product. Awwwards may be used for broad pattern research, never for assets, layout clones, or distinctive compositions.
- No AI-generated imagery that imitates a living artist or a specific copyrighted work.
- UKIYO motifs must avoid imperial/nationalist symbols, including the Rising Sun rays. Use neutral wave/cloud geometry.
- SKETCHBOOK doodles are authored line geometry, not fake illustrated scenes.
- Record source, licence, author, and modifications for every non-original asset.

---

## 12. Design QA checklist

Before a theme or component is considered done:

- [ ] All required semantic tokens defined; no raw values in components.
- [ ] Contrast measured for body, large text, UI boundaries, focus, and states on every surface.
- [ ] Keyboard pass: skip link, nav, forms, dialogs, theme picker, leaderboard filters.
- [ ] Screen-reader pass: timer announcements, error association, table semantics, live regions.
- [ ] 320 / 375 / 768 / 1024 / 1280 / 1920 widths; no horizontal scroll.
- [ ] 200% zoom; 400% reflow where applicable.
- [ ] Reduced motion; forced colours; dark/light `color-scheme`.
- [ ] Empty, loading, error, success, disabled, and capped states.
- [ ] Theme switch with no FOUC; preview/apply/cancel/restore.
- [ ] Visual regression snapshots for all six themes.
- [ ] No banned patterns: eyebrow labels, identical icon-card grids, gradient text, glass decoration, one-sided bars, nested cards, emoji icons, fake metrics, progress rings as decoration.
- [ ] Copy is in the product's voice; buttons name actions; errors name the problem and recovery.
- [ ] The timer is still the clearest thing on the session screen.

---

## 13. Open design decisions

1. Final typeface choices for FOREST and UKIYO after setting real headlines; the current choices are starting points.
3. Whether SKETCHBOOK's paper texture is CSS-only or a small authored SVG tile; test performance and contrast.
4. Whether UKIYO uses a deckled edge at all; it may be too decorative for an app screen.
5. Whether category colours should be consistent across themes (same hue family) or theme-native. Current proposal is theme-native marks with text labels.
6. Whether the app shell uses a left rail on tablet or collapses earlier; test with real leaderboard content.
7. Whether the timer uses display or mono numerals per theme; current proposal is mono for trust and tabular stability, except where the display face has tabular figures.
8. Whether theme preview should apply globally or only to a framed preview panel. Global preview is more honest but riskier if the user navigates away; a framed preview is safer but less convincing. Current proposal is global preview with a sticky Apply/Cancel bar.
