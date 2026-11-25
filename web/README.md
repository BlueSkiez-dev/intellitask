# Intellitask web app

Next.js 16 (App Router, TypeScript) + Supabase + Claude API. Slice 1 is the **source-to-plan loop**: sign in → workspace → project → Create with Intelligence → AI plan → review → publish.

## Run it

```bash
cd web
npm install
npm run dev        # syncs design tokens, then starts http://localhost:3000
```

1. Copy `.env.example` to `.env.local` (already done on this machine) and paste your Anthropic key into `ANTHROPIC_API_KEY=`. Restart `npm run dev` afterwards.
2. Sign in with the local test account listed in `supabase/seed/dev-test-user.local.md` (git-ignored), or create your own account.

## Where things live

| Path | What |
|---|---|
| `../design-system/intellitask.design-system.json` | Canonical design system. `npm run tokens` regenerates `src/styles/tokens.css`; never edit that file by hand. |
| `src/styles/components.css` | Component styles. Only `--it-*` tokens are allowed. |
| `src/lib/plan.ts` | Plan schema shared by the AI call and the review UI. |
| `src/lib/ai/generate-plan.ts` | Claude call (`claude-opus-5-5`, structured output, refusal fallback). Grounding rules follow PRD §8.1. |
| `src/app/api/projects/[id]/generate/route.ts` | Source extraction (PDF, DOCX, TXT, MD, CSV, pasted text) and plan generation. |
| `src/app/(app)/projects/[id]/review/…` | Review workspace, autosave, publish. |
| `supabase/migrations/` | Schema and row-level security, applied to Supabase project `intellitask` (`gaggradvfglxwzwpamig`). |

## Notes
- All authorisation is enforced by row-level security in Postgres; `src/proxy.ts` only redirects signed-out visitors.
- Signed-in pages use `export const instant = false` (they render per request). Streaming them behind `<Suspense>` is a later performance task.

## Hosting

- **Code:** https://github.com/BlueSkiez-dev/intellitask (public). Secrets stay local: `.env.local` and `*.local.md` are git-ignored.
- **App:** Vercel project `intellitask`, root directory `web`, framework Next.js. Production: https://intellitask-two.vercel.app
- **Environment variables on Vercel:** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set for all environments. `ANTHROPIC_API_KEY` must be added by the owner (Production, and Preview if wanted), followed by a redeploy.
- **Email (Resend):** add `RESEND_API_KEY` on Vercel (and `EMAIL_FROM` once a sending domain is verified in Resend), then redeploy. Notification emails are triggered by the database (`0009_email_notifications.sql`) through `/api/hooks/notification-email`; invites are emailed from the People page. Without the key, email stays off and invite links can still be copied.
- **Supabase Auth URLs:** add `https://intellitask-two.vercel.app` as the Site URL and `https://intellitask-two.vercel.app/**` to the redirect allow list, so confirmation and invite links return to the live app.
- **Deploys:** `npx vercel deploy --prod` from the repo root. Automatic deploys on push need the Vercel GitHub app to have access to the repository, then `npx vercel git connect`.
