# Intellitask

Intellitask is the internal tool my close friends and I use at our company to plan and run our work. I built it to make us more productive.

Most of our work starts as a brief, meeting notes or a spec. Intellitask turns that document into a plan you can act on: workstreams, tasks, owners, dates and dependencies. Then it stays with the team through the work itself, tracking who's on what, what's blocked and what's done.

**Live app:** https://intellitask-two.vercel.app

## What it does

- **Create with Intelligence.** Upload or paste a source (PDF, DOCX, TXT, Markdown, CSV or plain text) and Claude drafts a project plan. Every task links back to the passage it came from. Nothing goes live until someone reviews it and publishes it.
- **Change proposals.** When a new source arrives (updated notes, a revised brief), the AI proposes changes to the existing plan instead of starting over. You accept or reject each change one at a time.
- **Ask.** Ask questions about a project in plain language. Answers are grounded in the project's tasks and sources.
- **Tasks that move.** Each task has one accountable owner plus optional collaborators. Tasks carry clear statuses (Ready, In motion, Waiting, Blocked, In review, Completed), a reason when something is stuck, start and due dates, milestones, dependencies, and a comment thread with @mentions and full history.
- **My Focus.** One page showing what's on your plate today, including the tasks you're collaborating on.
- **Team Pulse and All tasks.** See across every project what's moving, what's waiting and what's overdue.
- **Timeline.** A Gantt-style view per project. Drag tasks to reschedule them, and dependency conflicts are flagged.
- **Workspaces and people.** Invite teammates by link or email. Roles: owner, admin and member for the workspace; lead, member and viewer for projects. Owners and admins can change roles and remove people.
- **Notifications.** In-app notifications, plus optional emails for assignments, mentions, status changes and comments.
- **Sign in** with email or Google.

## How it's built

| Layer | Choice |
|---|---|
| App | [Next.js 16](https://nextjs.org) (App Router, TypeScript) in [`web/`](web) |
| Data and auth | [Supabase](https://supabase.com) (Postgres with row-level security on every table, and Supabase Auth) |
| AI | Claude via the Anthropic API (structured output, streamed progress) |
| Email | [Resend](https://resend.com) |
| Hosting | [Vercel](https://vercel.com) (Dublin region) |

All access control lives in the database, so a teammate can only ever see or change what their role allows, whichever way the data is requested.

## Repository layout

| Path | What's there |
|---|---|
| [`web/`](web) | The app. [`web/README.md`](web/README.md) covers setup, environment variables and deploys. |
| [`web/supabase/migrations/`](web/supabase/migrations) | Database schema, row-level security policies and triggers, in order. |
| [`design-system/`](design-system) | The Intellitask design system: tokens and component rules, the single source for styles. |
| [`design/`](design) | Design process notes, explorations, mockups and the decision log. |

## Running it locally

```bash
cd web
npm install
cp .env.example .env.local   # then fill in the Supabase, Anthropic and (optional) Resend keys
npm run dev                  # http://localhost:3000
```

See [`web/README.md`](web/README.md) for details.

## Status

This is an internal tool for a small team, not a product. It's under active development, and features land in small slices as the team needs them. Audio and spreadsheet/slide imports are next on the list.
