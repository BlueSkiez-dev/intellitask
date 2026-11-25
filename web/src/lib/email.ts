import "server-only";
import { Resend } from "resend";

// Email channel (Resend). In-app notifications never depend on this: if email isn't configured, nothing is sent.
// Email clients can't read CSS variables, so the template uses the design tokens' resolved values
// (design-system: neutral.900 ink, neutral.25 canvas, neutral.0 surface, neutral.500 muted). Keep them in sync.
const INK = "#1B1A1F";
const CANVAS = "#F6F5F2";
const SURFACE = "#FFFFFF";
const MUTED = "#6B6970";

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

/** Sender address. Without a verified domain, Resend only delivers from onboarding@resend.dev to the account owner. */
function sender() {
  return process.env.EMAIL_FROM || "Intellitask <onboarding@resend.dev>";
}

export function appUrl() {
  return (process.env.APP_URL || "https://intellitask-two.vercel.app").replace(/\/$/, "");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One calm layout for every email: a title, a sentence or two, one button, and a footer saying why it was sent. */
function layout(opts: { title: string; body: string; action: { label: string; url: string }; footer: string }) {
  const html = `<!doctype html><html><body style="margin:0;background:${CANVAS};padding:32px 16px;font-family:'Instrument Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${SURFACE};border-radius:16px">
<tr><td style="padding:32px 32px 8px;font-family:Literata,Georgia,serif;font-size:13px;color:${MUTED}">Intellitask</td></tr>
<tr><td style="padding:0 32px;font-family:Literata,Georgia,serif;font-size:22px;line-height:1.3;font-weight:500">${esc(opts.title)}</td></tr>
<tr><td style="padding:12px 32px 0;font-size:15px;line-height:1.55">${opts.body}</td></tr>
<tr><td style="padding:24px 32px 32px"><a href="${esc(opts.action.url)}" style="display:inline-block;background:${INK};color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:999px">${esc(opts.action.label)}</a></td></tr>
</table>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;line-height:1.5;color:${MUTED}">${opts.footer}</p>
</td></tr></table></body></html>`;
  return html;
}

async function send(to: string, subject: string, html: string, text: string, idempotencyKey?: string) {
  if (!emailConfigured()) return { ok: false as const, error: "Email isn't set up (RESEND_API_KEY is missing)." };
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({ from: sender(), to, subject, html, text }, idempotencyKey ? { idempotencyKey } : undefined);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export type NotificationEmail = {
  id: string;
  kind: "assigned" | "mentioned" | "commented" | "status_changed" | "review_requested";
  to_email: string;
  to_name: string;
  actor_name: string;
  summary: string;
  project_name: string | null;
  workspace_name: string | null;
  path: string;
};

export async function sendNotificationEmail(n: NotificationEmail) {
  const sentence = `${n.actor_name} ${n.summary}`;
  const where = n.project_name ? ` in ${n.project_name}` : "";
  const url = appUrl() + n.path;
  const settings = appUrl() + "/notifications";
  const html = layout({
    title: sentence,
    body: `<span style="color:${MUTED}">${esc(n.workspace_name ?? "")}${n.project_name ? ` · ${esc(n.project_name)}` : ""}</span>`,
    action: { label: n.path.includes("?task=") ? "Open the task" : "Open Intellitask", url },
    footer: `You're getting this because of your email settings in Intellitask. <a href="${esc(settings)}" style="color:${MUTED}">Change what you get by email</a>.`,
  });
  const text = `${sentence}${where}.\n\nOpen it: ${url}\n\nChange what you get by email: ${settings}`;
  return send(n.to_email, `${sentence}${where}`, html, text, `notification-${n.id}`);
}

export async function sendInviteEmail(opts: { to: string; inviter: string; workspace: string; role: string; token: string }) {
  const url = `${appUrl()}/invite/${opts.token}`;
  const html = layout({
    title: `${opts.inviter} invited you to ${opts.workspace}`,
    body: `Join the <b>${esc(opts.workspace)}</b> workspace on Intellitask as ${opts.role === "admin" ? "an admin" : "a member"}. Intellitask turns briefs, meetings and notes into work your team can run with.<br><br><span style="color:${MUTED}">The invitation expires in 14 days.</span>`,
    action: { label: "Accept invitation", url },
    footer: `If you weren't expecting this, you can ignore it. Nothing happens unless you accept.`,
  });
  const text = `${opts.inviter} invited you to the ${opts.workspace} workspace on Intellitask.\n\nAccept: ${url}\n\nThe invitation expires in 14 days. If you weren't expecting this, ignore this email.`;
  return send(opts.to, `${opts.inviter} invited you to ${opts.workspace} on Intellitask`, html, text, `invite-${opts.token}`);
}
