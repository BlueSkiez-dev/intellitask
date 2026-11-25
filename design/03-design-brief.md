# Intellitask — Consolidated Design Brief

**Status: Approved, 24 Nov 2026.** The user resolved the open items and directed work on to the three concepts.
Version 1 · 24 Nov 2026 · Sources: Phase 1 analysis, discovery batches 1–3, PRD v1.0

Legend: ✅ Confirmed by you · 🔷 My interpretation (please check) · ❓ Unresolved

---

## 1. Product context
- ✅ Intellitask is a team-first AI work coordination platform. It turns source material (briefs, documents, meeting recordings) into a reviewed, published plan, then supports execution, collaboration and team visibility.
- ✅ Core loop (PRD): submit source → review proposed plan → publish → execute and collaborate → see team progress.
- ✅ Defining principle: **AI proposes, people confirm.** AI output is a draft until someone publishes it.

## 2. Target users and platform
- ✅ Small and medium-sized teams. Personas: Project Lead, Individual Contributor, Team Manager.
- ✅ Responsive, **desktop-first web app**. My Focus, task detail, comments, status changes, uploads and mentions must work on tablet and mobile web.
- ✅ **Light mode first.** 🔷 Tokens will be named semantically so dark mode can follow without a rework.

## 3. Preferred visual direction
- ✅ Top references: **Superlist, Manus, Linear.**
- 🔷 In one line: *a calm, warm, editorial workspace with Linear's precision in lists and Manus's warmth in AI moments, where key moments open as Superlist-style floating cards over a dusk atmosphere.*
- ✅ **Focus moments:** the everyday app is calm and flat. Onboarding, Create with Intelligence, plan publishing and empty states open as a centred floating card over an atmospheric backdrop.

## 4. Reference elements to retain
| From | Element | Status |
|---|---|---|
| Superlist | Centred floating card over an atmospheric backdrop, used for focus moments | ✅ |
| Superlist | Segmented-dash progress stepper; combined input + action pill | 🔷 |
| Manus | Composer card as the entry point for source submission (upload, paste, record) | ✅ |
| Manus | Two-tone serif greeting; Accept/Decline pattern for AI suggestions | 🔷 |
| Linear | Rigid row grammar and density for task lists; group headers with counts | ✅ |
| Linear | Status glyphs that don't rely on colour alone | 🔷 |

## 5. Elements to reinterpret, not reproduce
- Superlist's 3D landscape becomes **abstract dusk colour fields drawn in code** (choice C), not photography or a 3D render.
- Superlist's frosted dark card becomes a focus-moment card. Glass is used **only there**, never in the working app.
- Manus's chat-style home becomes a **source intake surface**, not a chat interface.
- Linear's dark monochrome becomes warm off-white light mode with an ink and dusk accent.
- 🔷 Remote's main area + right column survives only as a structural idea for Project Overview and Team Pulse. Its styling (loud blue, pill-heavy) is not retained.

## 6. Colour
- ✅ **Warm off-white** neutrals (Manus-like paper tone).
- ✅ **Ink (near-black)** for primary and human actions.
- ✅ **Dusk violet reserved for AI:** AI actions, inferences, suggestions and confidence labels. It never appears as general decoration.
- 🔷 Semantic colours (success, warning, danger, info) are muted to sit comfortably on warm neutrals, used for status and attention only.
- 🔷 The 7 task statuses (Ready, In Motion, Waiting, Blocked, In Review, Completed, Cancelled) plus derived Overdue each get a glyph *and* colour. Colour is never the only signal.
- ✅ No mixing of unrelated accents. ✅ No decorative purple-to-blue gradients. The dusk atmosphere is the only gradient, and it appears only in focus moments.

## 7. Typography
- ✅ **Literata** (serif) for page titles and moments: greetings, onboarding, empty states, focus cards. 🔷 Its display optical size is used at large sizes, and it is never used for small UI text.
- ✅ **Instrument Sans** for all UI: lists, labels, buttons, metadata and numbers.
- ✅ **No monospace typefaces.** 🔷 IDs, times and numbers use Instrument Sans with tabular figures.
- ✅ **No eyebrow labels** (small uppercase text above headings).
- ✅ Small uppercase section labels are allowed only where genuinely necessary (for example, sidebar groups). 🔷 Default to sentence-case labels.

## 8. Spacing and layout
- ✅ **Density varies by surface.** Compact or comfortable rows for task lists; spacious layouts for AI, onboarding and overview moments.
- 🔷 App shell: left sidebar + main canvas. A collapsible icon rail is available for narrow viewports.
- 🔷 Overview surfaces (Project Overview, Team Pulse) may use main + side column. Task surfaces are full-width lists.

## 9. Components and shapes
- ✅ **Generous radius (12–20px):** pill buttons, rounded inputs, soft cards. 🔷 List rows stay square, and full-width rows have no radius.
- ✅ **No strokes by default.** Separation comes from tone and spacing; strokes are used only where necessary.
  - 🔷 Inputs use a tonal fill + visible focus ring to meet WCAG 1.4.11 contrast for interactive boundaries.
- ✅ **Elevation:** surfaces are flat by default. ✅ **No heavy drop shadows.** 🔷 A gentle lift is used only for floating layers (menus, dialogs, focus cards).
- ✅ **One primary action per screen.** Repeat a CTA only when it's genuinely necessary.
- ✅ **Icons:** one consistent outline line-icon set (you're open; 🔷 I'll pick Lucide or Phosphor at 1.5px stroke), plus custom status glyphs. ✅ **No emoji as icons.**
- ✅ **Charts are allowed only if they don't look like a conventional dashboard.** 🔷 Use editorial, inline, sparing data views (progress strips, sparklines inside sentences, timeline bands), not chart-tile mosaics.

## 10. Interaction and motion
- ✅ Everyday interactions are fast and calm (~150–200ms). Focus moments get a slower, more cinematic entrance (the card fades and rises over the backdrop).
- ✅ The AI interface is **not chat-only**. The primary AI entry point is uploading, pasting or recording source material that generates tasks.
- 🔷 Keyboard-first affordances (⌘K command menu, shortcuts), with shortcut hints in Instrument Sans, not mono.
- 🔷 `prefers-reduced-motion` disables the cinematic entrances.

## 11. Design restrictions and anti-patterns (requirements)
1. No decorative purple-to-blue gradients or scattered ✦ sparkles.
2. No frosted glass in the working app. Glass appears only on focus-moment cards over the atmosphere.
3. No emoji as icons.
4. No duplicate primary CTAs on one screen unless genuinely necessary.
5. No mixing of unrelated accent colours.
6. No leaderboards, individual productivity scores or surveillance-style metrics.
7. No false-precision confidence (for example "93.7%"). Use the PRD labels: **High confidence / Needs confirmation / Unclear**.
8. No heavy drop shadows.
9. No conventional chart-tile dashboards.
10. No monospace typefaces.
11. No eyebrow labels above headings.
12. No strokes as the default separator.
13. 🔷 AI may not silently change anything. Every AI change appears as a proposal with accept and reject options (from the PRD, restated as a visual rule).

## 12. Creative freedom
- ✅ **Level 4: Explorative.** References are inspiration, not instructions, and I have considerable freedom to reinterpret them within the restrictions above.

## 13. Accessibility and usability
- ✅ Target **WCAG 2.2 AA** for core workflows (from the PRD).
- 🔷 Dusk violet for AI is always paired with a text label or glyph (for example "AI suggestion"), never colour alone.
- 🔷 Text on the atmosphere backdrop and glass cards is contrast-checked; the card opacity is adjusted to pass.
- 🔷 Visible focus states on every interactive element. Touch targets are at least 24×24px (WCAG 2.2), with 44px on mobile.
- 🔷 Literata is not used below ~18px.

---

## Resolved (24 Nov 2026)
1. ✅ **Celebration:** one subtle moment when a task is completed. No streaks or badges.
2. ✅ **Atmosphere:** the dusk fields may shift by context (for example warmer for onboarding and intake, cooler for review and publish). To be explored in the concepts.
3. ✅ **Project AI Q&A:** left out of the concept phase. **Raise it with the user once the three source-to-plan concepts are done.**

## Original open questions (for the record)
1. **Confetti, streaks and badges.** You answered "Keep" to my item about game-like rewards, and I'm not sure which way you meant it.
   - Did you mean keep it on the don't-want list, or keep these elements in the product?
   - 🔷 My recommendation: no streaks or badges (they edge towards the productivity scoring the PRD forbids). A single subtle completion moment is acceptable (for example, a brief glyph animation when a task completes).
2. **Atmosphere mood.** Abstract dusk colour fields are confirmed. Should they shift by context (for example, warmer for onboarding, cooler for review), or stay one consistent scene?
3. **Project AI Q&A** (a PRD SHOULD). Is it in the design scope for the concept phase, or deferred? My recommendation: defer it and focus the concepts on the source-to-plan loop.
