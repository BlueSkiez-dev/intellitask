"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { FileText, ClipboardType, Download, ChevronDown } from "lucide-react";
import { getSourceLink, getSourceText } from "./actions";

type Source = {
  id: string;
  name: string;
  kind: string;
  sizeBytes: number | null;
  status: string;
  errorReason: string | null;
  submittedBy: string;
  createdAt: string;
  projectId: string;
  projectName: string;
  hasFile: boolean;
  taskCount: number;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "" },
  processing: { label: "Processing", cls: "it-tag--ai" },
  ready: { label: "Ready", cls: "it-tag--success" },
  partial: { label: "Partly processed", cls: "it-tag--attention" },
  failed: { label: "Failed", cls: "it-tag--danger" },
};

export function SourceRow({ source: s }: { source: Source }) {
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const st = STATUS[s.status] ?? { label: s.status, cls: "" };
  const Icon = s.kind === "text" ? ClipboardType : FileText;

  return (
    <div style={{ padding: "var(--it-space-1) 0" }}>
      <div className="it-row" style={{ cursor: "default" }}>
        <span className="it-file__icon" aria-hidden="true">
          <Icon size={16} strokeWidth={1.5} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span title={s.name} style={{ display: "block", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {s.name}
          </span>
          <span className="it-caption">
            {s.projectName} · {s.submittedBy} · {new Date(s.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            {s.sizeBytes ? ` · ${s.sizeBytes < 1024 ? "under 1 KB" : s.sizeBytes < 1048576 ? `${Math.round(s.sizeBytes / 1024)} KB` : `${(s.sizeBytes / 1048576).toFixed(1)} MB`}` : ""}
          </span>
        </span>
        <span className={`it-tag ${st.cls}`} title={s.errorReason ?? undefined}>
          {st.label}
        </span>
        <Link href={`/tasks?project=${s.projectId}`} className="it-caption" style={{ width: 70, textAlign: "right" }}>
          {s.taskCount} {s.taskCount === 1 ? "task" : "tasks"}
        </Link>
        {s.hasFile ? (
          <button
            className="it-btn it-btn--sm"
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await getSourceLink(s.id);
                if (r.ok) window.location.href = r.url;
                else setError(r.error);
              })
            }
          >
            <Download size={14} strokeWidth={1.5} aria-hidden="true" />
            Download
          </button>
        ) : (
          <button
            className="it-btn it-btn--sm"
            aria-expanded={open}
            onClick={() => {
              setOpen((o) => !o);
              if (text === null) start(async () => setText((await getSourceText(s.id)) ?? ""));
            }}
          >
            <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }} />
            {open ? "Hide text" : "View text"}
          </button>
        )}
      </div>
      {error && (
        <p className="it-field__error" role="alert" style={{ margin: "0 0 var(--it-space-2)" }}>
          {error}
        </p>
      )}
      {s.status === "failed" && s.errorReason && <p className="it-caption" style={{ margin: "0 0 var(--it-space-2) 46px", color: "var(--it-semantic-feedback-danger-fg)" }}>{s.errorReason}</p>}
      {open && (
        <div className="it-panel__quote" style={{ margin: "var(--it-space-1) 0 var(--it-space-3) 46px", maxHeight: 280, overflowY: "auto" }}>
          <p className="it-quote" style={{ whiteSpace: "pre-wrap" }}>{text === null ? "Loading…" : text || "No text stored."}</p>
        </div>
      )}
    </div>
  );
}
