// Status and draft rings (design-system components.checkboxAndStatus).
// One 18px circle; every status has its own glyph so colour is never the only signal.

export type TaskStatus = "ready" | "in_motion" | "waiting" | "blocked" | "in_review" | "pending_approval" | "completed" | "cancelled";

export const STATUS_LABEL: Record<TaskStatus, string> = {
  ready: "Ready",
  in_motion: "In Motion",
  waiting: "Waiting",
  blocked: "Blocked",
  in_review: "In Review",
  pending_approval: "Pending approval",
  completed: "Completed",
  cancelled: "Cancelled",
};

const C = {
  ready: "var(--it-semantic-status-ready)",
  in_motion: "var(--it-semantic-status-in-motion)",
  waiting: "var(--it-semantic-status-waiting)",
  blocked: "var(--it-semantic-status-blocked)",
  in_review: "var(--it-semantic-status-in-review)",
  pending_approval: "var(--it-semantic-status-pending-approval)",
  completed: "var(--it-semantic-status-completed)",
  cancelled: "var(--it-semantic-status-cancelled)",
};

export function StatusRing({ status }: { status: TaskStatus }) {
  const c = C[status];
  if (status === "completed") {
    return (
      <svg className="it-check" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="9" cy="9" r="9" fill={c} />
        <path className="it-check__done-path" d="M5.5 9.2 7.9 11.5 12.6 6.6" fill="none" stroke="var(--it-semantic-text-inverse)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="it-check" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="7.75" fill="none" stroke={c} strokeWidth="1.5" />
      {status === "in_motion" && <path d="M9 4 A5 5 0 0 1 9 14 Z" fill={c} />}
      {status === "waiting" && (
        <>
          <rect x="6.4" y="6" width="1.6" height="6" rx=".8" fill={c} />
          <rect x="10" y="6" width="1.6" height="6" rx=".8" fill={c} />
        </>
      )}
      {status === "blocked" && <path d="M5.5 9h7" stroke={c} strokeWidth="2" strokeLinecap="round" />}
      {status === "in_review" && <path d="M9 9 L9 4 A5 5 0 1 1 4 9 Z" fill={c} />}
      {status === "pending_approval" && <path d="M5.8 9.2 8 11.3 12.3 6.8" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
      {status === "cancelled" && <path d="M5.6 12.4 12.4 5.6" stroke={c} strokeWidth="1.5" strokeLinecap="round" />}
    </svg>
  );
}

/** Draft ring used during plan review: solid when confirmed, dashed violet when AI-inferred and unconfirmed. */
export function DraftRing({ confirmed }: { confirmed: boolean }) {
  return (
    <svg className="it-check" viewBox="0 0 18 18" aria-hidden="true">
      <circle
        cx="9"
        cy="9"
        r="7.75"
        fill="none"
        stroke={confirmed ? "var(--it-semantic-line-control)" : "var(--it-semantic-ai-solid)"}
        strokeWidth="1.5"
        strokeDasharray={confirmed ? undefined : "2.6 2.2"}
      />
    </svg>
  );
}

const AVATAR_COLORS = ["clay", "sage", "slate", "plum", "ochre", "teal"] as const;

export function avatarColor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ id, name, suggested, size }: { id: string; name: string; suggested?: boolean; size?: "md" }) {
  return (
    <span
      className={`it-avatar it-avatar--${avatarColor(id)}${suggested ? " it-avatar--suggested" : ""}${size === "md" ? " it-avatar--md" : ""}`}
      title={suggested ? `${name} · suggested by AI, not assigned` : name}
      aria-label={suggested ? `Suggested owner: ${name}` : `Owner: ${name}`}
      role="img"
    >
      {initials(name)}
    </span>
  );
}

export function formatShortDate(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
