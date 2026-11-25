# Intellitask — Phase 1: Visual Reference Analysis

Status: **Observation only — no design decisions made.**
Date: 24 Nov 2026
Inputs: 7 screenshots (Linear, Felt, Manus, Perplexity, Remote, Givingli, Superlist) + Intellitask PRD v1.0.

> Scale note: the screenshots are Mobbin captures (~2000px wide, likely 2× retina). Pixel values below are estimates in CSS px assuming 2×; treat them as proportions, not specs. The "curated by Mobbin" footer bars are ignored.

---

## Reference 1 — Linear (Active issues list, dark)

**What makes it distinctive**
- Near-black, almost monochrome canvas. Colour is close to absent: only avatars and the tiny priority-bar icons carry any.
- High information density with calm. Rows are ~30px tall, separated by hairline dividers, and every row repeats the same rigid column grammar: priority › ID › status ring › title ………… date › avatar.
- A quiet hierarchy built from text tone, not size. Everything is roughly the same size (~13–14px). Hierarchy comes from white vs. mid-grey text.

**Defining decisions**
- **Layout:** fixed sidebar (~150px) + full-bleed list. There are no cards. The list is the page.
- **Colour:** background ~#1E1F22, sidebar the same tone with a 1px divider, group header ("Todo 10") on a slightly lifted band (~#26272B). Text in two or three greys.
- **Typography:** neutral grotesk (Inter-like), regular weight for titles, muted grey for IDs and dates. There is no bold anywhere in the list.
- **Shape:** small radii (~4–6px) on buttons and the active nav item. The "Filter" button has a **dashed border**, used as an "add" affordance.
- **Sidebar:** workspace switcher, then a "New issue" button paired with a square search button, then a nested tree with a vertical indent guide. The active item is a filled, low-contrast pill.
- **Toolbar:** page title + star (favourite), then the list/board segmented toggle and a "View" options menu on the right.
- **Status icon:** a hollow ring for Todo. This implies a family of status glyphs (the screenshot doesn't show the others).

**Useful for Intellitask**
- My Focus, All Tasks and workstream task lists. The PRD's core execution surfaces are dense lists, and this is the strongest reference for them.
- Group headers with counts map directly to **workstreams** and status groups.
- A status glyph system that doesn't depend on colour alone, which matters because the PRD has 7 statuses.
- A keyboard-first feel.

**Worth exploring:** the row grammar, the group header band, the dashed "add filter" affordance, the nested project tree with an indent guide, and the dismissible sidebar notice card ("Import Issues" maps neatly to "Add a source").

**Cannot determine:** the exact font, hover and selected row states, keyboard focus treatment, the light-mode counterpart, the board view, how other statuses are coloured, and any motion.

---

## Reference 2 — Felt (Recents, light)

**What makes it distinctive**
- An **editorial serif** ("Welcome to Felt!", a slab/typewriter-flavoured serif) set against a plain sans UI. That gives the screen personality without decoration.
- Image-led content. Map thumbnails *are* the cards: there's no border, no shadow, and the title and metadata sit underneath.

**Defining decisions**
- **Layout:** white sidebar (~165px) with a hairline divider. The main area has a full-width light-grey onboarding band, then a 4-column grid.
- **Colour:** white base. **Hot pink-red** primary CTA ("New map"), a pink-tinted full-bleed active nav row, and a **blue** trial card in the sidebar. That's two unrelated accents, so it reads slightly inconsistent.
- **Typography:** serif display; sans for nav, titles and metadata. Metadata is two stacked grey lines.
- **Shape:** small radii (~4–6px) on thumbnails and buttons. The active nav row has no radius and runs edge to edge.
- **Projects** are listed in the sidebar with a coloured letter-ring avatar ("G General") and a "+ Create project" ghost row.

**Useful for Intellitask:** a serif-for-moments / sans-for-work pairing, a first-run "welcome" band that can be dismissed, projects listed in the sidebar, and the media-grid pattern for a **Sources** gallery (documents and audio could have generated previews).

**Worth exploring:** the serif voice, the letter avatars for projects, and the welcome/onboarding band.

**Cannot determine:** hover states, how the grid behaves on resize, the dark theme, and whether the pink and blue are deliberate system colours or campaign colours.

---

## Reference 3 — Manus (AI home, light)

**What makes it distinctive**
- **A warm, conversational serif greeting** in two tones: "Hello Sam Lee" in near-black, "What can I do for you?" in grey. It feels human rather than tool-like.
- The **composer is the hero**: a large white card, soft border, ~20px radius, with pill controls inside it (attach, a "Standard" mode dropdown, a credit counter, a circular send button).
- **An AI-oversight pattern:** a suggestion bar under the composer ("Have Manus confirm plans at task starts and key milestones") with **Decline / Accept** pill buttons.

**Defining decisions**
- **Colour:** warm off-white canvas (~#F7F7F5), a slightly darker warm-grey sidebar, white surfaces, black for the selected chip. Colour is almost entirely reserved for content thumbnails. "Accept" gets a faint blue tint.
- **Typography:** serif for the greeting and for editorial card titles; sans for UI.
- **Shape:** generous radii (composer ~20px, cards ~12px), **pill** category chips (selected = solid black with a refresh icon), and pill buttons.
- **Sidebar:** a white "+ New task ⌘K" button, a task history list with a timestamp and a one-line preview, and a referral card at the bottom with a user row and icons.
- Keyboard shortcut chips (⌘ K) are shown inline.

**Useful for Intellitask:** this is the closest reference for **"Create with Intelligence"** (submitting a source) and for the PRD's core principle that *AI proposes and a human confirms*. The Accept/Decline bar is a seed for the **Review & Publish** interaction language and for change proposals.

**Worth exploring:** the composer anatomy, the two-tone serif greeting, the Accept/Decline pattern, the shortcut chips, and the black-selected chip treatment.

**Cannot determine:** what happens after submission (progress, results), focus states, the dark mode, and how it handles dense data. The screen is a landing state only.

---

## Reference 4 — Perplexity (home, light)

**What makes it distinctive**
- **Extreme restraint.** A cream canvas (~#FBFAF7), a centred wordmark, one composer, a row of chips, and a lot of empty space.
- **One accent colour, deep teal** (~#1F7A80), used only for the send button, the active mode and the primary CTA.

**Defining decisions**
- **Layout:** a narrow **icon rail** (~48px) with labels under the icons (Library, Discover, Spaces…). There's no wide sidebar. Account, notifications and install controls sit at the bottom of the rail.
- **Composer:** ~12px radius, thin border, a segmented mode toggle on the left (search / research / labs) and icon actions on the right, with a filled teal send button.
- **Chips:** outlined, ~8px radius, each with an icon and label.
- **Elevation:** almost none, apart from the promo card, which has a soft shadow.
- **Typography:** clean sans, modest sizes, grey placeholder text.

**Useful for Intellitask:** the colour discipline (one accent plus semantic colours), the compact icon rail as an alternative or collapsed nav state, and the mode toggle as a model for source type (Paste text / Upload / Record audio).

**Worth exploring:** the single-accent rule, the warm cream neutral, and the icon-rail nav for a collapsed sidebar.

**Cannot determine:** dense screens (results, library), dark mode, and hover states. The placeholder and label greys may fail WCAG contrast; I'd need to check that.

---

## Reference 5 — Remote (Time tracking, light)

**What makes it distinctive**
- **Structured, friendly operations UI.** Data is grouped into rounded day cards, each with a header band (day label + total on the right) and clean rows underneath.
- **A two-column page:** the main content plus a **right rail** of summary cards (a "40h worked this week" stat, a calendar, an export card).

**Defining decisions**
- **Colour:** a white / very light grey canvas (~#F7F8FA) with **bright saturated blue** (~#0B5FFF) for the primary pill CTA, the active nav item (blue text on a blue-tint pill), links and the selected date ring. Pastel icon backgrounds.
- **Typography:** large page title (~26px) with a star; a grey subtitle containing an inline blue link with ↗; tabular time ranges ("09:00 → 12:00") with right-aligned durations.
- **Shape:** **fully pill-shaped** buttons, both filled and outline ("Save", "Create invoice"); a pill search field with ⌘K; cards ~16px radius with a very soft shadow.
- **Sidebar:** sectioned with small **uppercase labels** (PERSONAL, PAYMENTS); line icons; the active item gets a tint pill; a collapse control and a theme toggle at the top.
- A floating chat button sits in the bottom right.

**Useful for Intellitask:** grouped cards for **workstreams** or **My Focus** buckets (Due today / Waiting / Blocked), the right-rail summary for **Project Overview** and **Team Pulse**, sectioned sidebar navigation, and tabular data rows with arrows and durations (good for the Timeline and activity).

**Worth exploring:** the main + right rail layout, the group card anatomy, the sectioned sidebar, and the tabular number styling.

**Caveats observed:** "Create invoice" appears twice on one screen, which splits the call to action. The blue is loud and spread across many elements, so hierarchy weakens. The light-grey numerals in the calendar may be low-contrast.

**Cannot determine:** dark mode (a toggle exists), hover states, and how the cards behave on mobile.

---

## Reference 6 — Givingli (onboarding step, light)

**What makes it distinctive**
- **A high-contrast editorial serif headline** ("What can we help you celebrate?") with sans body text: refined and warm.
- **A honeycomb of circular choice chips**: offset rows of grey circles with emoji and a label. The selected chips get a **teal ring** and a faint teal tint.

**Defining decisions**
- **Layout:** one large white container (~24px radius, hairline border) on white, split into copy on the left and choices on the right.
- **Progress:** a **segmented dash stepper** (4 short bars, the current one in black).
- **CTA:** a full-width **black pill** ("Continue").
- **Colour:** near-monochrome plus a muted teal for selection.

**Useful for Intellitask:** onboarding (workspace creation, role, team size, what you want to coordinate), the multi-select pattern, the dash stepper, and the "black primary + one accent" logic.

**Worth exploring:** the serif + sans pairing (this is the third reference to use it), the segmented stepper, the black pill primary button, and the teal selection ring.

**Caveats:** circular chips break long labels badly ("Housewarmi / ng", "Congratulati / ons"), so the pattern isn't suitable for variable-length labels. Emoji iconography may be too playful for a work tool; that's your call.

**Cannot determine:** hover and focus states, and the transitions between steps.

---

## Reference 7 — Superlist (onboarding, atmospheric)

**What makes it distinctive**
- **Cinematic atmosphere:** a full-bleed 3D render (purple dusk, desert dunes, a glowing moon over water) behind a small **frosted dark card**.
- An emotional, calm, premium first impression.

**Defining decisions**
- **Card:** dark translucent surface (~70–80% opacity, likely backdrop blur), ~24px radius, centred, compact.
- **Typography:** a **bold geometric/grotesk** headline (not a serif), centred; light secondary text.
- **Input:** a **combined pill**: text field + inline clear (×) + "Next" pill button inside the same shape.
- **Progress:** a segmented dash stepper again (3 bars), white on the image.
- **Brand:** a small centred wordmark only.

**Useful for Intellitask:** the onboarding and sign-in mood, the combined input + action pill (a good fit for "invite by email"), and the stepper pattern (now seen twice).

**Caveats:** imagery-dependent. It needs a strong art asset, it's heavy to load, and text on translucent surfaces risks contrast problems. It reads very consumer-oriented and could feel off for a team operations tool if it spread beyond onboarding.

**Cannot determine:** whether the background animates, the light variant, and anything beyond the onboarding step.

---

## Cross-reference synthesis

### Recurring signals (likely intentional preferences, to be confirmed)
| Signal | Seen in | Strength |
|---|---|---|
| Left sidebar + main canvas app shell | Linear, Felt, Manus, Remote (Perplexity = icon rail) | Very strong |
| Light mode as default | Felt, Manus, Perplexity, Remote, Givingli | Strong (5/7) |
| **Serif display + sans UI pairing** | Felt, Manus, Givingli | Strong (3/7) |
| Warm off-white / cream neutrals | Manus, Perplexity | Medium |
| One restrained accent colour | Perplexity (teal), Givingli (teal), Remote (blue), Felt (pink) | Strong, but the hue varies |
| Teal specifically | Perplexity, Givingli | Medium |
| Pill-shaped buttons and chips | Manus, Remote, Givingli, Superlist | Strong |
| Black as primary action colour | Manus (selected chip), Givingli (Continue) | Medium |
| Segmented dash stepper | Givingli, Superlist | Medium |
| ⌘K shortcut hints | Manus, Remote | Medium |
| Composer-as-hero for AI input | Manus, Perplexity | Strong |
| Minimal shadow; hairline borders | Linear, Felt, Perplexity, Manus | Strong |

### Tensions to resolve in Phase 2
1. **Density:** Linear (dense, list-first) vs. Manus / Perplexity / Givingli (spacious, airy). Intellitask needs both: dense execution lists *and* calm AI and onboarding moments.
2. **Theme:** the only work-list reference (Linear) is dark, while the rest are light.
3. **Radius:** Linear and Felt are tight (4–6px); Remote, Givingli and Superlist are fully pill-shaped; Manus is generous (12–20px).
4. **Accent hue:** teal vs. blue vs. pink vs. black-as-primary.
5. **Typographic voice:** serif warmth (Felt, Manus, Givingli) vs. neutral grotesk (Linear, Remote, Superlist).
6. **Atmosphere:** Superlist's imagery vs. everyone else's flat restraint.

### Product-fit map (PRD → strongest references)
| Intellitask surface (PRD) | Best reference(s) |
|---|---|
| My Focus, All Tasks, workstream task lists | Linear (row grammar), Remote (grouped cards) |
| Create with Intelligence (source submission) | Manus, Perplexity (composer) |
| Review & Publish, change proposals (accept/reject) | Manus (Accept/Decline bar), seed only |
| Project Overview, Team Pulse | Remote (main + right rail summary cards) |
| Sources gallery | Felt (media grid) |
| Onboarding, workspace creation, invites | Givingli, Superlist |
| Navigation | Remote (sectioned), Linear (nested tree), Perplexity (collapsed rail) |

### Gaps no reference covers (we'll need original design)
- **AI provenance and confidence language.** The PRD requires a visible distinction between *source fact*, *AI inference* and *user edit*, plus "High confidence / Needs confirmation / Unclear" labels and source citations.
- **A 7-state status system** (Ready, In Motion, Waiting, Blocked, In Review, Completed, Cancelled) plus derived Overdue, which needs semantic colour *and* glyphs.
- **Before/after diffs** for change proposals.
- **Dependency visualisation and Timeline.**
- **Processing states** for sources (queued, processing, partial, failed).
- **Data visualisation** for progress (the PRD warns against false precision).
- Empty, loading and error states. None of the references show them.
