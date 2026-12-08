# Intellitask design system

**Status:** v1.13.0 (1.1.0 attention band cap; 1.2.0 one-click owner; 1.3.0 status menu, comments, notifications, invites; 1.4.0 project members, Team Pulse, filter bar, source list; 1.5.0 change review, Ask panel; 1.6.0 Timeline and milestones; 1.7.0 workspace switcher, comment edit and delete; 1.8.0 email settings and email layout; 1.9.0 Continue with Google; 1.10.0 member roles and removal; 1.11.0 task collaborators; 1.12.0 completion approvals, resizable task panel, comment links; 1.12.1 unread notification alert; 1.13.0 edit and delete tasks).

| File | Role |
|---|---|
| [intellitask.design-system.json](intellitask.design-system.json) | **Single source of truth.** Tokens (W3C DTCG format), 31 component specs, principles and governance. |
| [build-css.mjs](build-css.mjs) | Generator. Run `node design-system/build-css.mjs` after any change. |
| `dist/tokens.css` | Generated CSS custom properties (`--it-*`). Don't edit. |
| `dist/tokens.flat.json` | Generated flat map for any framework (Tailwind config, CSS-in-JS, native). Don't edit. |
| [../design/06-design-system-review.html](../design/06-design-system-review.html) | Visual review page built from the generated tokens. |

## Using it
- Import `dist/tokens.css` once at the app root and use `var(--it-semantic-…)` tokens.
- Components consume the **semantic** layer only (`--it-semantic-*`, `--it-typography-style-*`, `--it-space-*`, `--it-radius-*`, `--it-elevation-*`, `--it-motion-*`), never raw palette values.
- Fonts: Literata and Instrument Sans (Google Fonts, OFL). Icons: Lucide outline at 1.5px stroke.

## Changing it
Follow `governance.changeProcess` in the JSON: explain → propose → list impact → get approval if the direction changes → edit the JSON → regenerate → apply → log the decision in `design/decision-log.md`.
