# Intellitask — Design Decision Log

| Phase | Status |
|---|---|
| 1. Visual reference analysis | ✅ Presented (24 Nov 2026) |
| 2. Discovery & preference interview | ✅ Brief approved (24 Nov 2026) |
| 3. Concept exploration | ✅ Concept A selected, with B's task rows |
| 4. Direction refinement | ✅ Direction approved (24 Nov 2026) |
| 5. Design system | ✅ Approved v1.0.0 (24 Nov 2026) |
| 6. Implementation | ⏳ Slices 1–5 and 7 built (source-to-plan; execute and collaborate; team visibility; change proposals and AI Q&A; Timeline and speed; workspace switcher, comment editing, email). Email goes live once the owner adds a Resend key; slice 6 (more source types) deferred by the product owner |

## Confirmed preferences (Phase 2, batch 1, 24 Nov 2026)
- **Top 3 references: Superlist, Manus, Linear.**
- Superlist's *layout* (centred floating card over a full-bleed atmospheric backdrop) is of interest **beyond onboarding**. How it applies to the working app is still to be explored.
- Phase 1 readings of each reference confirmed as accurate.
- **Serif: Literata**, used for moments (greetings, onboarding, empty states) **and page titles**. Sans for the rest of the UI.
- **Start with light mode.** (Recommendation: structure tokens so dark mode can be added later.)
- Combinations: no restrictions yet; the user wants to see options before deciding.

## Confirmed preferences (Phase 2, batch 2: visual style, 24 Nov 2026)
- **Superlist layout → "Focus moments" (option B).** The everyday app stays calm and flat. Key moments (onboarding, Create with Intelligence, publishing a plan, empty states) open as a centred floating card over an atmospheric backdrop.
- **Density varies by surface.** Compact or comfortable rows for task lists; spacious layouts for AI, onboarding and overview moments.
- **Radius: generous (12–20px).** Pill buttons, rounded inputs, soft cards; list rows stay square.
- **Accent: ink + dusk.** Black (ink) for human and primary actions; dusk violet **reserved for AI** (AI actions, inferences, suggestions, confidence labels).
- **Fonts: Literata (serif, moments and page titles) + Instrument Sans (UI).**
- **Neutrals: warm off-white.** **Default is no stroke.** Separate areas by tone and spacing; use strokes only where they're needed.
  - Note to carry forward: WCAG 1.4.11 requires form fields and other interactive boundaries to stay distinguishable (3:1). Without strokes, inputs use tonal fills plus a visible focus ring.

## Confirmed preferences (Phase 2, batch 3: restrictions and fidelity, 24 Nov 2026)
- Anti-patterns confirmed: no decorative AI gradients or sparkles; glass only on focus-moment cards; no emoji icons; duplicate CTAs only when necessary; no mixed accents; no leaderboards or productivity scoring; confidence labels per the PRD; no heavy shadows; no conventional chart dashboards; no mono typefaces; no eyebrow labels; uppercase labels only if necessary.
- The AI interface doesn't need to be chat-based. Its main AI entry point is a way to upload source material that generates tasks.
- Atmosphere artwork: **abstract colour fields drawn in code** (option C).
- Icons: no preference. Motion: fast everyday interactions; a slow, cinematic entrance for focus moments.
- **Reference fidelity: Level 4 (Explorative).**
- ❓ "Keep" on confetti, streaks and badges is ambiguous; flagged in the brief.

## Phase 2F — Consolidated brief
- [03-design-brief.md](03-design-brief.md) presented for approval on 24 Nov 2026.
- ✅ **Brief approved on 24 Nov 2026.** Resolutions: a subtle task-completion moment only; atmosphere may shift by context; project AI Q&A deferred (**to be raised after the three concepts**).

## Phase 3 — Concept exploration
- Scope: the **source-to-plan flow**, shown as two screens per concept: (1) source intake as a focus moment, and (2) review of the generated plan.
- File: [04-concepts.html](04-concepts.html)
- ✅ **Selection (24 Nov 2026): Concept A, "Quiet ledger"**, with one change:
  - Keep A's Create with Intelligence (a light frosted card over the warm dusk field, with the app visible).
  - Keep A's review layout (open questions band, source panel on the right).
  - **Replace A's task rows with B's memo styling:** Literata workstream headings with a meta line, circular checkboxes, clean borderless rows, a dashed violet circle for AI-inferred tasks, a dashed avatar ring for suggested owners, a tinted selected row, and question chips ("Who?", "Which Friday?").
- Not taken forward: B's prose-first memo and margin notes; C's split trace view, dark glass and floating publish bar. These remain available as ideas.

## Phase 4 — Direction refinement
- File: [05-direction.html](05-direction.html)
- ✅ Round 1 answers (24 Nov 2026):
  - **No workstream owner** (follow the PRD data model). The workstream meta line shows task count and date or dependency only.
  - **No source indicators on rows.** The source shows only in the "Where this came from" panel when a task is selected (required by PRD REV-01). A row-level source hint is moved to the [post-MVP backlog](post-mvp-backlog.md).
  - **Dashed violet is confirmed as the AI signature** across the product.
  - **Bring in B's AI summary paragraph and C's floating publish bar**, provided they don't add clutter. To keep one primary action, the header Publish and Discard buttons are replaced by the bar and an overflow menu.
- Round 2 (24 Nov 2026): added the AI summary paragraph and the floating publish bar to the review screen; moved Discard into an overflow menu; added the final direction summary (personality, colour roles, principles, components, scaling, states still to design). **✅ Direction approved by the user on 24 Nov 2026.**

## Phase 5 — Design system
- Canonical file: [../design-system/intellitask.design-system.json](../design-system/intellitask.design-system.json) (v1.0.0). Generator: `design-system/build-css.mjs` → `dist/tokens.css` (243 variables) and `dist/tokens.flat.json`. Review page: [06-design-system-review.html](06-design-system-review.html).
- Contrast fixes made during token creation: muted text #7A7880 → **#6B6970** (3.99 → 4.96:1); control ring #9E9CA3 → **#838188** (2.49 → 3.53:1).
- ✅ **Design system v1.0.0 approved on 24 Nov 2026**, including these seven assumptions:
  1. Status glyph system: Ready (empty ring), In Motion (half, ink), Waiting (pause, amber), Blocked (bar, red), In Review (three-quarters, green), Completed (filled tick, ink), Cancelled (slash, faint). Overdue appears on the date only. Dashes reserved for AI.
  2. Selection: neutral tint for confirmed items, dusk tint only for unconfirmed AI items.
  3. Literata is also used for AI summaries (16px) and source quotes (15px), as in the approved mockups. It's never used for controls or rows.
  4. Fields have no stroke and are identified by always-visible labels and a tonal fill, plus a 15:1 focus ring (WCAG 1.4.11 approach).
  5. Mobile uses a bottom tab bar (My Focus, Projects, Team Pulse, Notifications); the side panel becomes a full-screen sheet.
  6. Links are ink and underlined (no link colour).
  7. Format: DTCG JSON + generated CSS variables. Framework bindings come from tokens.flat.json in Phase 6.
- ✅ **Project AI Q&A is kept and important.** It's not part of refinement, but **must be designed and built in the full build (Phase 6)**.

## Known from the PRD (product context, not visual decisions)
- Team-first AI work coordination platform; hybrid AI assistant + project workspace.
- V1 is a **responsive, desktop-first web app** for small/medium teams; critical actions must work on tablet and mobile web.
- Primary nav: My Focus, Projects, Team Pulse, All Tasks, Timeline, People, Sources.
- Personas: Project Lead, Individual Contributor, Team Manager.
- Task statuses: Ready, In Motion, Waiting, Blocked, In Review, Completed, Cancelled (+ derived Overdue; Unassigned is not a status).
- AI must visibly distinguish source facts vs. inferences vs. user edits. Confidence labels: High confidence / Needs confirmation / Unclear (no false-precision percentages).
- Accessibility target: WCAG 2.2 AA for core workflows.
- Anti-goal: no surveillance or individual productivity scoring visuals.

## Rejected approaches
_(none yet)_

## Open questions
_(All Phase 2 questions are resolved; see the sections above.)_

## Phase 6 — Implementation
- On 24 Nov 2026 the project folder contained only design/ and design-system/; there was no application code yet.
- ✅ **Stack:** Next.js (TypeScript, App Router) + Supabase (Postgres, auth, storage, row-level security). The design tokens are imported from `design-system/dist/tokens.css`.
- ✅ **First slice:** the source-to-plan loop: app shell → Create with Intelligence → AI plan generation → review → publish into the project.
- ✅ **AI provider:** Claude API, using structured output for extraction. The user supplies the API key in a local env file.
- Required in the full build: project AI Q&A.

### Slice 1 delivered (24 Nov 2026)
- **Supabase project** `intellitask` (eu-west-1, $0/month, approved by the user). Schema and row-level security in `web/supabase/migrations/0001–0002`. Signed-out users can't call any database function.
- **App** in `web/`: sign-in, onboarding, new project, Create with Intelligence, Claude plan generation, review (memo rows, AI summary, questions band, source panel, floating publish bar, autosave, discard) and publish into workstreams and tasks.
- **Verified in the browser** with a local test account: the full loop up to publish, using a hand-written draft in Claude's exact plan shape. **The real Claude call has not run yet**: it needs `ANTHROPIC_API_KEY` in `web/.env.local`. Type check, lint and production build pass.
- **Design-system binding:** tokens are generated into `web/src/styles/tokens.css` on every `dev` and `build`. The font tokens point at next/font variables (same families).

### Real Claude test (24 Nov 2026)
- `claude-opus-5-5` generated a plan from test meeting notes in about 70 seconds. It followed the PRD §8.1 rules:
  - Only real members were mapped; the non-member stayed unmatched.
  - "Next Friday" was flagged with two candidate dates.
  - Conflicting dates became a question.
  - Small talk and the undecided pricing page didn't become tasks.
  - Unowned work became an owner question.
  - The dependency chain was captured.
  - The summary was factual, with the risk kept in the separate insight.
- Fixed: non-date options (e.g. "January 2027") are now filtered out of date choices, and invalid dates are stripped before publishing. Previously they could have broken publishing.
- Tightened the prompt: summaries must be at most three sentences (the design-system rule); the model had written four.
- ✅ **Design system v1.1.0 (approved 24 Nov 2026): the attention band shows at most 3 questions.** Owner questions come first, then dates, dependencies, scope and other. The rest sit behind a "Show N more" / "Show fewer" ghost button. Updated in `components.attentionBand.overflow`, regenerated, implemented in the review screen and verified in the browser with a real 8-question plan.

### User testing feedback (25 Nov 2026)
- ✅ **Design system v1.2.0: one-click owner assignment.** Clicking the avatar or the "Who?" chip opens the owner menu in place, in plan review and on published tasks. Publishing-side changes add the owner to the project if needed (leads only).
- ✅ Fixed: long source file names overflowed the composer card. They now truncate with an ellipsis and show the full name in a tooltip.
- Fixed: sign-in hid "email not confirmed" behind a wrong-password message. It now explains the problem and offers to resend the email.

### Slice 2 delivered: execute and collaborate (25 Nov 2026)
- **Database** (`0003`, `0004`): invitations, task comments with mentions, notifications, task-level activity. History and notifications are written only by security-definer triggers (append-only). Completion fields stay consistent automatically. Notifications go only to people who can see the project. When an owner changes their own task to Blocked, In Review or Completed, the project leads are notified.
- **Team:** the People page (members, invite by shareable link, pending invites, revoke) and the invite acceptance page. Sign-in returns invitees to their link (with a safe redirect check). A sign-out control was added.
- **Task detail panel** on project pages: a status menu for all 7 statuses, a reason prompt for Waiting and Blocked, an optional completion note, due-date editing, one-click owner, dependencies, source quote, an activity timeline, and comments with @mentions.
- **Notifications page** with a sidebar unread count. Clicking an item marks it read and opens the task.
- **My Focus:** owned tasks across projects, grouped Overdue / Due this week / Waiting and blocked / In motion / Later / Completed this week, with status changes in place.
- **Design system v1.3.0** documents the new patterns (status menu, comment thread, notifications page, invites, account row).
- **Verified in the browser with two test accounts:** invite → accept → assign → block with reason → @mention → recipient sees 3 notifications and My Focus → completes → the lead is notified. Type check, lint and production build pass.

### Slice 3 delivered: team visibility (25 Nov 2026)
- **Project members** (PRD PR-02): a header avatar stack opens a dialog to add workspace members, change their role (Lead / Member / Viewer) and remove them. Migration `0005` audits every membership change and blocks removing or demoting the last lead.
- **Team Pulse** (PUL-01, PUL-02): a factual summary of the last 7 days; needs attention (blocked, overdue, in review, unassigned), each with its reason and marked Reported or Detected; progress by project with a documented calculation; an activity feed filterable by project and category. No per-person scoring.
- **All tasks** (FOC-02, SRCH-01): title search plus project, status, owner, due and sort filters, all applied in the database query and permission-limited by RLS. Status and owner can be changed in place.
- **Sources** (SRC-03): every source with project, submitter, date, size, processing status and linked task count. Files download through 60-second signed links; pasted text can be expanded inline.
- **Design system v1.4.0** documents the new patterns.
- **Verified in the browser:** Team Pulse; the members dialog (last-lead guard message, role change saved and audited); All tasks filters and search; Sources list and View text. Not verified: file download (no uploaded file in the test workspace). Type check, lint and production build pass.
- Note: during testing, a status change on "Pay venue deposit" was made from the second test account's session four minutes after my last action. It may have been a manual click in the browser pane; I couldn't reproduce it as a bug.

### Slice 4 delivered: change proposals and project AI Q&A (25 Nov 2026)
- **Change proposals** (PRD SRC-05, REV-04, 8.4): adding a source to a project that already has tasks produces a change set, not a new plan. Claude classifies each item as a new task, an update, a possible duplicate or a conflict, with evidence. "Before" values come from the database. Each item is accepted or skipped; duplicates default to skip. Migration `0006` adds `apply_change_proposal`, which re-checks edit rights and draft state, applies only accepted items, adds new owners to the project and logs `changes_applied`.
- **Project AI Q&A** (required by the product owner): an Ask panel on each project. Context is read with the asker's own session, so it's permission-limited. Answers are structured with citations (validated against real tasks and sources) and a coverage flag; they never judge people's performance. Sources too long for one question, and PDFs, are reported as not searched rather than silently dropped.
- **Shared AI helper** (`lib/ai/claude.ts`): structured output, refusal fallback and readable errors.
- **Verified with real Claude calls:**
  - Q&A answered a mixed question accurately with citations and declined to name a "fastest worker".
  - A follow-up note produced 1 conflict, 3 updates and 1 new task, plus 2 sensible questions, and left the unchanged narrative date alone.
  - Applying 4 changes (conflict kept as current) updated the database exactly.
- **Fixed during testing:** a crash in the Ask panel (newer Chrome returns a Promise from scrollIntoView inside a React effect), and ISO dates appearing in AI prose.
- **Design system v1.5.0** documents the change review and the Ask panel. Type check, lint and production build pass.
- Performance note: the change analysis took about 110 seconds with effort "medium". It may need streaming progress or a lower effort later.

### Hosting (25 Nov 2026)
- ✅ Code on GitHub: https://github.com/BlueSkiez-dev/intellitask (**public**, the user's choice). I scanned for secrets before the first commit; `.env.local` and the test-credentials file are git-ignored. Commits use the GitHub no-reply address.
- ✅ Vercel project `intellitask` (root `web`, Next.js), deployed to production: https://intellitask-two.vercel.app. Public Supabase settings were added for all environments. The build falls back to the committed tokens if `design-system/` is unavailable.
- **Owner actions pending:**
  1. Add `ANTHROPIC_API_KEY` on Vercel and redeploy.
  2. Supabase Auth URL configuration for the Vercel domain.
  3. Grant the Vercel GitHub app access to the repo for auto-deploys (`vercel git connect` failed without it).
- ⚠️ The deployed app uses the same Supabase project as local development, including the two test accounts. Before real users: create a separate production Supabase project, or delete the test accounts.

### Slice 5 delivered: Timeline and speed (25 Nov 2026)
- **Order agreed with the product owner:** slice 5 (Timeline and speed), then slice 7 (team polish). Slice 6 (audio, XLSX, PPTX, PDFs in Ask) is a later update.
- **Timeline design approved** (design/07-timeline.html) with these decisions: one project at a time with a picker; drag and click editing; a milestone flag on tasks.
- **Timeline** (PRD TIM-01): bars, due-date dots and milestone diamonds by workstream; dependency connectors; overdue and date-conflict marking with plain-language reasons; summary chips; Weeks/Months zoom; drag to move or resize, plus a date card for exact dates; an undated tray with Set dates; a week list on phones. Every change updates the task and is logged.
- **Milestones:** migration `0007` adds `tasks.is_milestone`, logs start-date and milestone changes, and lets plan publishing carry the AI's milestone flag (the plan schema now asks for one). The task panel has Start, Due and a milestone checkbox; rows and plan review show a Milestone tag. The project page has a Timeline button.
- **Speed:**
  - Plan and change generation now stream. The composer shows real progress (which source is being read, how many tasks or changes are drafted so far) instead of timed messages. A follow-up note against a 6-task project took about 30 seconds.
  - Signed-in pages are partially prerendered: the layout no longer blocks on the session (the sidebar streams in behind Suspense), and a page skeleton shows within about 60 ms of a click. Locally a full page then arrives in about 3 seconds, most of it database round trips.
  - Vercel functions are pinned to Dublin (`dub1`, root `vercel.json`; deploys run from the repo root) to sit next to the Supabase database in eu-west-1.
- Verified in the browser: setting dates, dragging a bar's edge (database and history checked), conflict detection, milestone toggle, Months zoom, the phone layout, a real streamed change analysis, and skeleton timing on a production build.
- **Design system v1.6.0** documents the Timeline and milestones.

### Slice 7 (part 1) delivered: team polish (25 Nov 2026)
- **Workspace switcher** (PRD WS-01): the sidebar workspace header opens a menu of the person's workspaces plus "New workspace". The current workspace comes from a cookie holding only its id, checked against membership on every request (else the first workspace). Creating a workspace or accepting an invite switches to it. My Focus is now scoped to the current workspace; notifications stay personal across workspaces.
- **Comment edit and delete** (PRD COL-01): authors can edit or delete their own comments. Migration `0008` adds a guard trigger (only text and mentions can change; `edited_at` is set; mentions are limited to project members; newly mentioned people are notified) and a delete policy for authors. This also closed a gap: the earlier update policy would have let an author move a comment to another task.
- **Verified in the browser:** post, edit ("· edited" shown), delete with inline confirmation; create a second workspace ("Switcher Test" on the test account), switch back, and check that projects and My Focus follow the workspace.
- **Email notifications not built yet:** they need an email provider (for example Resend or Postmark) and a verified sending domain. That is the product owner's decision.
- **Design system v1.7.0** documents the switcher and comment actions.

### Slice 7 (part 2): email through Resend (25 Nov 2026)
- **Provider:** Resend, chosen by the product owner.
- **Notification emails:** migration `0009` adds `notification_settings` (per person: assignments and mentions on by default, status changes and comments off) and `notifications.emailed_at`. When a notification is created, a database trigger checks the preference and uses pg_net to call `/api/hooks/notification-email` with a secret generated inside the database (kept in Vault). The route calls `claim_notification_email`, which checks the secret, marks the row emailed (at most one email each) and returns what to send. The app then sends through Resend. If sending fails, the claim is released. The route holds no database privileges.
- **Invite emails:** "Send invite" now emails the invitation when email is set up; the link stays available to copy either way.
- **Email settings:** a menu on the Notifications page (PRD NTF-02). In-app notifications always stay on.
- **Owner actions:** create a Resend account and API key; add `RESEND_API_KEY` (and `EMAIL_FROM` once a domain is verified) on Vercel, then redeploy. Without a verified domain, Resend only delivers to the account owner's own address. The same Resend domain can be used as Supabase's custom SMTP for sign-up and password emails.
- **Verified locally:** the email settings menu saves to the database. End-to-end sending can only be checked after the key is added.
- **Design system v1.8.0** documents the email settings and the email layout.

### Google sign-in (25 Nov 2026)
- **Why:** the product owner wants people to sign up and get going the way they do with Notion or ClickUp. "Continue with Google" skips passwords and confirmation emails (which the built-in Supabase sender delivers unreliably).
- **Built:** the button on the sign-in and sign-up card; the OAuth round trip through `/auth/callback`, which keeps `?next=` so invite links still work; a readable error when Google sign-in is cancelled or fails; and migration `0010`, so new profiles take Google's name.
- **Owner actions:** create an OAuth client in Google Cloud, then turn on the Google provider in Supabase with its client ID and secret.
- **Self-serve today:** anyone who signs up gets their own workspace and can use everything. Joining a colleague's workspace still needs an invite; "join by company domain" is a possible next step.

### Workspace roles and removal (25 Nov 2026, PRD WS-03)
- **Asked for by the product owner:** edit people's roles and remove people from the workspace.
- **Rules** (migration `0011`, enforced in the database):
  - Owners manage everyone. Admins manage members and admins, but can't touch owners or make anyone an owner.
  - Anyone can leave a workspace.
  - The last owner can't be demoted, removed or leave.
- **Removal** takes effect at once. The person leaves every project in the workspace, and their open tasks become unassigned (completed work keeps their name). Any project they led alone gets a new lead: the person who removed them, or the longest-standing owner when someone leaves.
- **History:** every change is logged (`workspace_role_changed`, `workspace_member_removed`, `workspace_member_left`).
- **Tightened:** the old "Admins manage membership" policy let admins write membership rows directly (for example, removing an owner). It's gone; all changes go through the two functions.
- **Verified:** role changes in the browser (database and history checked), the remove confirmation, and the rules by running as both test accounts in a rolled-back transaction. A member is refused, the last owner is blocked, and removal unassigned 3 open tasks, left no project without a lead and was logged.

### Task collaborators (25 Nov 2026, PRD TSK-02)
- **Asked for by the product owner:** assign multiple people to a task. Per the PRD, a task keeps one accountable owner; extra people are collaborators, who don't become owners.
- **Data** (migration `0012`): `task_collaborators`. Collaborators must be project members (leads can add workspace members to the project, as with owners). Adding someone notifies them ("added you as a collaborator on ...", which follows their assignment email setting) and is logged; removing them is logged too. The owner can't also be a collaborator: becoming owner drops the collaboration. Leaving a project, or being removed from the workspace, ends that person's collaborations there.
- **UI:** a collaborator avatar stack in task rows, a Collaborators row with an Add/Edit menu in the task panel, and a separate "Collaborating on" group in My Focus.
- **Verified:**
  - In the browser: add (row, panel, history and My Focus checked) and remove.
  - In the database, in a rolled-back trial: the owner can't be added as a collaborator, becoming owner drops the collaboration, and leaving the project drops it.
- **Not yet:** collaborators aren't shown on the Timeline or All tasks, and aren't used in AI plans or Ask.

### Completion approvals, task panel and comment links (7 Dec 2026)
Asked for by the product owner:
1. **Everyone on a task approves its completion.** When someone marks a task Completed and other people are on it (the owner and collaborators), it moves to a new **Pending approval** status. Everyone else on the task is notified and asked to approve; when all have approved, it becomes Completed.
   - **Request changes:** an approver can send it back to In Motion with a required reason, which goes to the person who marked it completed.
   - **Nobody else on the task:** Completed works immediately, as before.
   - **Who gets the credit:** completion is credited to the person who did the work, not the last approver.
   - **People join or leave while it's pending:** the approver list follows who's on the task (people added are asked; people removed drop off). If nobody is left to approve, it completes.
   - **Where it's enforced:** in the database (migrations `0013`, `0014`), so a direct update can't skip outstanding approvals.
   - **Emails:** approval requests and requested changes follow the "Work assigned to me" setting, which is on by default.
   - **My Focus** has an "Awaiting your approval" group, and **Team Pulse** lists pending approvals under Needs attention.
2. **Notifications open the task.** The panel used to stay shut when the project page was already open, because the page kept its earlier state. The open task is now part of the page address, so every link opens it.
3. **Wider task panel:** 480px by default instead of 340px. It can be dragged between 360px and 960px (keyboard too), and the width is remembered.
4. **Links in comments** are clickable and open in a new tab.

**Verified:**
- In a rolled-back database trial, as both test accounts:
  - Alone, a task completes directly. With a collaborator, it goes to Pending and the collaborator is notified.
  - A forced complete stays Pending, and the requester can't approve their own task.
  - Approving completes the task and credits the requester.
  - A blank reason is refused, and Request changes sends the task back to In Motion and notifies the requester.
  - If the approver leaves, the task completes. When the owner changes, the new owner becomes the approver.
- In the browser, the whole flow across both accounts:
  - Sam received the request in My Focus and Notifications, requested changes, then marked the task completed himself.
  - Dev approved from the notification and the task completed, credited to Sam.
  - Notifications reopen the task even when the project page was already open.
  - Resize: drag, the cap and reset. Comment links: href, new tab, trailing punctuation.
- Production build passes.

### Edit and delete tasks (8 Dec 2026)

Requested by the product owner: edit a task's title and description, and delete tasks.

- **Who:** anyone who can edit the project (leads and members, not viewers). That's the same rule as every other task change.
- **Editing:** a pencil in the task panel header opens the title and description in place. Save, or Ctrl/⌘+Enter; Cancel, or Esc. A task with no description shows "Add a description". Descriptions keep their line breaks, and web addresses in them become links, as in comments.
- **History:** renames ("renamed it from …") and description edits appear in the task's activity and in Team Pulse.
- **Deleting:** a bin in the panel header shows an inline confirmation naming the task: its comments and history go with it, and it can't be undone. Deleting goes through `delete_task()` (migration `0015`). It records "deleted …" in the project's activity, which outlives the task, and tells the owner and collaborators. There is still no direct delete permission on the table.
- **Not done:** no undo or trash for deleted tasks. Tasks that depended on a deleted task simply lose that dependency.

### Dark theme (9 Dec 2026)

Requested by the product owner: the platform in dark mode as well.

- **Choosing:** a theme button in the sidebar footer offers Match system, Light and Dark. Match system is the default, so people whose computer is set to dark mode get dark straight away. The choice is saved per browser. On phones there's no sidebar footer, so the app follows the phone's setting.
- **Palette:** a warm "night" ramp that keeps the ledger's paper warmth. Ink and paper swap, so primary buttons are light on dark. Dusk stays AI-only, lifted so it reads on dark. Amber, green and red are lightened to pass 4.5:1 contrast on their tints. Shadows deepen and gain a faint hairline edge, because a shadow alone doesn't show on a dark page.
- **How it's built:** light stays the base. `themes.dark` in the design system lists only the tokens that change, and the build emits them for an explicit choice and for the system setting. Components already used semantic tokens, so almost nothing in them changed. Avatar initials and the text over the dusk background now use a new `text.onColor` token that stays white in both themes. The timeline's dependency lines moved off a fixed grey.
- **No flash:** a tiny script at the start of the page body applies a saved choice before anything paints. (A script in the `<head>` stopped React hydrating under cacheComponents, and Next's `beforeInteractive` runs too late to stop the flash.)
- **Not themed:** emails stay light, because many mail apps don't handle dark styles well. The dusk welcome and sign-in screens look the same in both themes, apart from the card.


- Audio transcription, XLSX and PPTX need a speech-to-text provider or parser decision (PRD SRC-01 and SRC-04 MUST items). The Record tab says so honestly.
- The composer doesn't yet list sources added in an earlier visit.
- Email notifications need the owner's Resend key (and a verified domain for anyone but the owner).
- Before real users: set up custom SMTP in Supabase. The built-in sender is for testing only, so confirmation emails may not arrive. (On 24 Nov 2026 the user's own account was confirmed manually at their request.)
- **User action:** turn on leaked-password protection in Supabase (Auth settings). The security advisor flags it.
