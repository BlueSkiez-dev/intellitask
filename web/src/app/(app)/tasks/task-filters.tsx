"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export type Filters = { q?: string; project?: string; status?: string; owner?: string; due?: string; sort?: string };

/** Filter bar for All tasks (PRD FOC-02, SRCH-01). State lives in the URL so it survives navigation. */
export function TaskFilters({ filters, projects, members }: { filters: Filters; projects: { id: string; name: string }[]; members: { id: string; name: string }[] }) {
  const router = useRouter();
  const [q, setQ] = useState(filters.q ?? "");

  function go(next: Partial<Filters>) {
    const merged = { ...filters, ...next };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    router.replace(s ? `/tasks?${s}` : "/tasks");
  }

  useEffect(() => {
    if ((filters.q ?? "") === q) return;
    const t = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sel = { height: 36, width: "auto", minWidth: 140 } as const;
  return (
    <div className="it-row-flex" style={{ flexWrap: "wrap", gap: "var(--it-space-2)" }} role="search">
      <label className="it-row-flex" style={{ position: "relative", flex: "1 1 240px", maxWidth: 320 }}>
        <Search size={16} strokeWidth={1.5} aria-hidden="true" style={{ position: "absolute", left: 12, color: "var(--it-semantic-text-muted)" }} />
        <span className="sr-only">Search tasks</span>
        <input className="it-input" style={{ height: 36, paddingLeft: 36 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search task titles" />
      </label>
      <label>
        <span className="sr-only">Project</span>
        <select className="it-input" style={sel} value={filters.project ?? ""} onChange={(e) => go({ project: e.target.value || undefined })}>
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">Status</span>
        <select className="it-input" style={sel} value={filters.status ?? ""} onChange={(e) => go({ status: e.target.value || undefined })}>
          <option value="">Any status</option>
          <option value="open">Open (not done)</option>
          <option value="ready">Ready</option>
          <option value="in_motion">In Motion</option>
          <option value="waiting">Waiting</option>
          <option value="blocked">Blocked</option>
          <option value="in_review">In Review</option>
          <option value="pending_approval">Pending approval</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </label>
      <label>
        <span className="sr-only">Owner</span>
        <select className="it-input" style={sel} value={filters.owner ?? ""} onChange={(e) => go({ owner: e.target.value || undefined })}>
          <option value="">Anyone</option>
          <option value="me">Me</option>
          <option value="none">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">Due</span>
        <select className="it-input" style={sel} value={filters.due ?? ""} onChange={(e) => go({ due: e.target.value || undefined })}>
          <option value="">Any date</option>
          <option value="overdue">Overdue</option>
          <option value="week">Due this week</option>
          <option value="none">No due date</option>
        </select>
      </label>
      <label>
        <span className="sr-only">Sort</span>
        <select className="it-input" style={sel} value={filters.sort ?? ""} onChange={(e) => go({ sort: e.target.value || undefined })}>
          <option value="">Sort by due date</option>
          <option value="title">Sort by title</option>
        </select>
      </label>
    </div>
  );
}
