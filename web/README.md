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
