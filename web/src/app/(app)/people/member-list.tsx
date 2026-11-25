"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/status";
import { changeWorkspaceRole, removeWorkspaceMember, leaveWorkspace } from "./actions";

type Role = "owner" | "admin" | "member" | "guest";
type Member = { id: string; name: string; role: Role };

const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member", guest: "Guest" };
const ROLE_HINT: Record<"owner" | "admin" | "member", string> = {
  owner: "Owner: full control, including other owners",
  admin: "Admin: manages people and settings",
  member: "Member: creates and works on projects",
};

/** Workspace members with role and removal controls (PRD WS-03). The database enforces the rules; this only hides what you can't do. */
export function MemberList({ members, me, myRole }: { members: Member[]; me: string; myRole: Role }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const isAdmin = myRole === "owner" || myRole === "admin";
  const owners = members.filter((m) => m.role === "owner").length;

  // What I may do to this person: owners manage everyone; admins manage members and admins.
  const canManage = (m: Member) => isAdmin && m.id !== me && (myRole === "owner" || m.role !== "owner");
  const roleChoices = myRole === "owner" ? (["owner", "admin", "member"] as const) : (["admin", "member"] as const);

  function run(id: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError({ id, text: r.error ?? "Couldn't make that change." });
      else {
        setConfirm(null);
        router.refresh();
      }
    });
  }

  const meRow = members.find((m) => m.id === me);
  const lastOwner = meRow?.role === "owner" && owners === 1;

  return (
    <section aria-label="Members">
      {members.map((m) => (
        <div key={m.id} className="it-member">
          <div className="it-row" style={{ cursor: "default" }}>
            <Avatar id={m.id} name={m.name} size="md" />
            <span className="it-row__title">
              {m.name}
              {m.id === me && <span className="it-muted"> · you</span>}
            </span>
            {canManage(m) ? (
              <>
                <select
                  className="it-input it-member__role"
                  aria-label={`Role for ${m.name}`}
                  value={m.role}
                  disabled={pending}
                  onChange={(e) => run(m.id, () => changeWorkspaceRole(m.id, e.target.value as "owner" | "admin" | "member"))}
                >
                  {roleChoices.map((r) => (
                    <option key={r} value={r} title={ROLE_HINT[r]}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
                <button className="it-btn it-btn--ghost it-btn--sm it-btn--danger" disabled={pending} onClick={() => setConfirm(m.id)} aria-label={`Remove ${m.name}`}>
                  Remove
                </button>
              </>
            ) : (
              <span className="it-tag">{ROLE_LABEL[m.role] ?? m.role}</span>
            )}
          </div>
          {confirm === m.id && (
            <div className="it-member__confirm" role="alert">
              <span>
                Remove <b>{m.name}</b> from the workspace? They lose access to every project straight away, and their open tasks become unassigned.
                Completed work keeps their name.
              </span>
              <span className="it-row-flex">
                <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => setConfirm(null)} disabled={pending}>
                  Cancel
                </button>
                <button className="it-btn it-btn--danger-solid it-btn--sm" disabled={pending} onClick={() => run(m.id, () => removeWorkspaceMember(m.id))}>
                  {pending && <span className="it-spinner" />}
                  Remove
                </button>
              </span>
            </div>
          )}
          {error?.id === m.id && (
            <p className="it-field__error" role="alert" style={{ margin: "0 0 var(--it-space-2) var(--it-space-3-5)" }}>
              {error.text}
            </p>
          )}
        </div>
      ))}

      <div className="it-member__leave">
        {confirm === "__leave" ? (
          <div className="it-member__confirm" role="alert">
            <span>Leave this workspace? You lose access to its projects. Someone will need to invite you to come back.</span>
            <span className="it-row-flex">
              <button className="it-btn it-btn--ghost it-btn--sm" onClick={() => setConfirm(null)} disabled={pending}>
                Cancel
              </button>
              <button className="it-btn it-btn--danger-solid it-btn--sm" disabled={pending} onClick={() => run("__leave", leaveWorkspace)}>
                Leave workspace
              </button>
            </span>
          </div>
        ) : (
          <button
            className="it-btn it-btn--ghost it-btn--sm"
            disabled={lastOwner}
            title={lastOwner ? "You're the only owner. Make someone else an owner before leaving." : undefined}
            onClick={() => setConfirm("__leave")}
          >
            Leave workspace
          </button>
        )}
        {lastOwner && <span className="it-caption it-muted">You&apos;re the only owner, so make someone else an owner before you can leave.</span>}
        {error?.id === "__leave" && (
          <p className="it-field__error" role="alert" style={{ margin: 0 }}>
            {error.text}
          </p>
        )}
      </div>
    </section>
  );
}
