"use client";

import { useState, useTransition } from "react";
import { Copy, Check } from "lucide-react";
import { createInvite, revokeInvite } from "./actions";

type Invite = { id: string; email: string; role: string; link: string; expiresAt: string };

export function InvitePanel({ origin, invites }: { workspaceId: string; origin: string; invites: Invite[] }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [sent, setSent] = useState<{ to: string; emailed: boolean; note?: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <aside className="it-card" aria-label="Invite people">
      <h2 className="it-title3">Invite people</h2>
      <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-1-5) 0 var(--it-space-4)" }}>
        Create an invite link and send it to them. They join after signing in with the same email.
      </p>
      <form
        className="it-stack"
        style={{ gap: "var(--it-space-3)" }}
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setLink(null);
          start(async () => {
            const r = await createInvite(email, role);
            if (!r.ok) return setError(r.error);
            setLink(`${origin}/invite/${r.token}`);
            setSent({ to: email.trim(), emailed: r.emailed, note: r.emailError });
            setEmail("");
          });
        }}
      >
        <label className="it-field">
          <span className="it-field__label">Email</span>
          <input className="it-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" aria-invalid={!!error} />
          {error && <span className="it-field__error">{error}</span>}
        </label>
        <label className="it-field">
          <span className="it-field__label">Role</span>
          <select className="it-input" value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")}>
            <option value="member">Member: creates and works on projects</option>
            <option value="admin">Admin: also manages people and settings</option>
          </select>
        </label>
        <button className="it-btn it-btn--primary" type="submit" aria-busy={pending} style={{ justifySelf: "start" }}>
          {pending && <span className="it-spinner" />}
          Send invite
        </button>
      </form>

      {link && (
        <div className="it-card it-card--sunken" style={{ marginTop: "var(--it-space-4)" }} role="status">
          <div className="it-label" style={{ marginBottom: "var(--it-space-1-5)" }}>
            {sent?.emailed ? `Invitation emailed to ${sent.to}` : "Invite link ready"}
          </div>
          <p className="it-caption" style={{ margin: "0 0 var(--it-space-2)" }}>
            {sent?.emailed ? "You can also share the link yourself:" : (sent?.note ?? "Email isn't set up yet, so share this link with them:")}
          </p>
          <div className="it-row-flex">
            <span className="it-caption" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={link}>
              {link}
            </span>
            <button className="it-btn it-btn--sm it-btn--on-surface" onClick={() => copy(link)}>
              {copied === link ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : <Copy size={14} strokeWidth={1.5} aria-hidden="true" />}
              {copied === link ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {invites.length > 0 && (
        <div style={{ marginTop: "var(--it-space-6)" }}>
          <div className="it-label" style={{ marginBottom: "var(--it-space-2)" }}>
            Pending invitations
          </div>
          {invites.map((i) => (
            <div key={i.id} className="it-row-flex" style={{ padding: "var(--it-space-2) 0" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.email}</div>
                <div className="it-caption">
                  {i.role === "admin" ? "Admin" : "Member"} · expires {new Date(i.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </div>
              </div>
              <button className="it-btn it-btn--sm it-btn--ghost" onClick={() => copy(i.link)} aria-label={`Copy invite link for ${i.email}`}>
                {copied === i.link ? "Copied" : "Copy link"}
              </button>
              <button className="it-btn it-btn--sm it-btn--ghost it-btn--danger" onClick={() => start(() => revokeInvite(i.id))}>
                Revoke
              </button>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
