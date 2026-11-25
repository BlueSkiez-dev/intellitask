"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Users, X } from "lucide-react";
import { Avatar } from "@/components/status";
import { addProjectMember, setProjectRole, removeProjectMember } from "./actions";

type Member = { id: string; name: string };
type ProjectMember = { id: string; role: "lead" | "member" | "viewer" };

const ROLE_HELP = { lead: "Lead: edits the plan, publishes, manages people", member: "Member: works on tasks and comments", viewer: "Viewer: read-only" } as const;

/** Project members (PRD PR-02): avatar stack in the header that opens a dialog. */
export function MembersDialog({ projectId, members, projectMembers, isLead, me }: { projectId: string; members: Member[]; projectMembers: ProjectMember[]; isLead: boolean; me: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addId, setAddId] = useState("");
  const [addRole, setAddRole] = useState<ProjectMember["role"]>("member");
  const [pending, start] = useTransition();

  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "Former member";
  const inProject = new Set(projectMembers.map((p) => p.id));
  const addable = members.filter((m) => !inProject.has(m.id));

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Something went wrong.");
      router.refresh();
    });
  }

  return (
    <>
      <button className="it-btn it-btn--ghost" onClick={() => setOpen(true)} aria-label={`Project members (${projectMembers.length})`}>
        <span className="it-row-flex" style={{ gap: 0 }} aria-hidden="true">
          {projectMembers.slice(0, 3).map((p, i) => (
            <span key={p.id} style={{ marginLeft: i ? -6 : 0, borderRadius: "50%", boxShadow: "0 0 0 2px var(--it-semantic-bg-canvas)", display: "inline-flex" }}>
              <Avatar id={p.id} name={nameOf(p.id)} />
            </span>
          ))}
        </span>
        {projectMembers.length > 3 ? `+${projectMembers.length - 3}` : <Users size={16} strokeWidth={1.5} aria-hidden="true" />}
      </button>

      {open && (
        <div className="it-scrim" onClick={() => setOpen(false)}>
          <div className="it-dialog" style={{ width: "var(--it-layout-dialog-width-md)" }} role="dialog" aria-modal="true" aria-labelledby="pm-title" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
            <div className="it-row-flex" style={{ justifyContent: "space-between" }}>
              <h2 id="pm-title" className="it-title3">
                Project members
              </h2>
              <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label="Close" onClick={() => setOpen(false)} autoFocus>
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <p className="it-body-sm it-secondary" style={{ margin: "var(--it-space-1-5) 0 var(--it-space-4)" }}>
              Only people in the project can see its tasks, sources and comments.
            </p>

            <div style={{ display: "grid", gap: 2 }}>
              {projectMembers.map((p) => (
                <div key={p.id} className="it-row-flex" style={{ padding: "var(--it-space-1-5) 0" }}>
                  <Avatar id={p.id} name={nameOf(p.id)} size="md" />
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {nameOf(p.id)}
                    {p.id === me && <span className="it-muted"> · you</span>}
                  </span>
                  {isLead ? (
                    <>
                      <label className="sr-only" htmlFor={`role-${p.id}`}>
                        Role for {nameOf(p.id)}
                      </label>
                      <select id={`role-${p.id}`} className="it-input" style={{ height: 32, width: 120 }} value={p.role} disabled={pending} onChange={(e) => run(() => setProjectRole(projectId, p.id, e.target.value as ProjectMember["role"]))}>
                        <option value="lead">Lead</option>
                        <option value="member">Member</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button className="it-btn it-btn--ghost it-btn--sm it-btn--danger" disabled={pending} onClick={() => run(() => removeProjectMember(projectId, p.id))}>
                        Remove
                      </button>
                    </>
                  ) : (
                    <span className="it-tag">{p.role.charAt(0).toUpperCase() + p.role.slice(1)}</span>
                  )}
                </div>
              ))}
            </div>

            {isLead && (
              <form
                className="it-card it-card--sunken"
                style={{ marginTop: "var(--it-space-5)", display: "grid", gap: "var(--it-space-3)" }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!addId) return setError("Choose someone to add.");
                  run(async () => {
                    const r = await addProjectMember(projectId, addId, addRole);
                    if (r.ok) setAddId("");
                    return r;
                  });
                }}
              >
                <div className="it-label">Add people</div>
                {addable.length === 0 ? (
                  <p className="it-caption" style={{ margin: 0 }}>
                    Everyone in the workspace is already here. Invite more people from the People page.
                  </p>
                ) : (
                  <>
                    <div className="it-row-flex" style={{ gap: "var(--it-space-2)" }}>
                      <label className="sr-only" htmlFor="pm-add">
                        Person
                      </label>
                      <select id="pm-add" className="it-input" style={{ flex: 1, background: "var(--it-semantic-bg-surface)" }} value={addId} onChange={(e) => setAddId(e.target.value)}>
                        <option value="">Choose a workspace member</option>
                        {addable.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <label className="sr-only" htmlFor="pm-role">
                        Role
                      </label>
                      <select id="pm-role" className="it-input" style={{ width: 130, background: "var(--it-semantic-bg-surface)" }} value={addRole} onChange={(e) => setAddRole(e.target.value as ProjectMember["role"])}>
                        <option value="member">Member</option>
                        <option value="lead">Lead</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button className="it-btn it-btn--primary" type="submit" aria-busy={pending}>
                        Add
                      </button>
                    </div>
                    <span className="it-caption">{ROLE_HELP[addRole]}</span>
                  </>
                )}
              </form>
            )}

            {error && (
              <p className="it-field__error" role="alert" style={{ margin: "var(--it-space-3) 0 0" }}>
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
