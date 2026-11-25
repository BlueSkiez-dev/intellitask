"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload, Type, Mic, FileText, X, Plus, Check, Folder, AlertCircle, ClipboardType } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { checkFile, extensionOf } from "@/lib/sources";
import type { GenerateEvent } from "@/app/api/projects/[id]/generate/route";

type Item = {
  localId: string;
  name: string;
  detail: string;
  status: "uploading" | "ready" | "failed";
  sourceId?: string;
  error?: string;
  kind: "file" | "text";
};

type Mode = "upload" | "paste" | "record";

const icon = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const trimName = (n: string) => n.replace(/(…|\.\.\.)$/, "");

/** Plain-language progress for each streamed generation event. */
function progressText(e: GenerateEvent): string {
  if (e.type !== "progress") return "";
  switch (e.stage) {
    case "reading":
      return `Reading ${trimName(e.source)}…`;
    case "analysing":
      return e.mode === "changes" ? `Comparing with the ${e.existing} tasks already in this project…` : "Finding the work, owners and dates…";
    case "drafting":
      if (e.count === 0) return e.mode === "changes" ? "Working out what's new or different…" : "Shaping the plan…";
      return e.mode === "changes" ? `Drafting changes · ${e.count} so far…` : `Drafting tasks · ${e.count} so far…`;
    case "saving":
      return "Checking owners and dates, then saving the draft…";
  }
}

function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function Composer(props: { projectId: string; projectName: string; userId: string; canEdit: boolean; greeting: string; aiConfigured: boolean }) {
  const { projectId, projectName, userId, canEdit, greeting, aiConfigured } = props;
  const router = useRouter();
  const supabase = useRef(createClient()).current;
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("upload");
  const [items, setItems] = useState<Item[]>([]);
  const [paste, setPaste] = useState("");
  const [context, setContext] = useState("");
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<"idle" | "generating">("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase === "idle") router.push(`/projects/${projectId}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, projectId, router]);

  const update = (localId: string, patch: Partial<Item>) => setItems((xs) => xs.map((x) => (x.localId === localId ? { ...x, ...patch } : x)));

  async function addFiles(files: FileList | File[]) {
    setError(null);
    for (const file of Array.from(files)) {
      const localId = crypto.randomUUID();
      const problem = checkFile(file);
      const base: Item = { localId, name: file.name, detail: bytes(file.size), status: "uploading", kind: "file" };
      if (problem) {
        // One invalid file never blocks the others (PRD SRC-01).
        setItems((xs) => [...xs, { ...base, status: "failed", error: problem }]);
        continue;
      }
      setItems((xs) => [...xs, base]);
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${projectId}/${localId}-${safe}`;
      const { error: upErr } = await supabase.storage.from("sources").upload(path, file, { contentType: file.type || undefined });
      if (upErr) {
        update(localId, { status: "failed", error: "Upload failed. Check your connection and try again." });
        continue;
      }
      const { data, error: dbErr } = await supabase
        .from("sources")
        .insert({ project_id: projectId, kind: "file", name: file.name, mime_type: file.type || extensionOf(file.name), size_bytes: file.size, storage_path: path, status: "queued", submitted_by: userId })
        .select("id")
        .single();
      if (dbErr || !data) update(localId, { status: "failed", error: "Couldn't save this source. Try again." });
      else update(localId, { status: "ready", sourceId: data.id });
    }
  }

  async function addPaste() {
    const text = paste.trim();
    if (text.length < 20) {
      setError("Paste at least a few sentences so there's something to plan from.");
      return;
    }
    setError(null);
    const localId = crypto.randomUUID();
    const words = text.split(/\s+/).slice(0, 6).join(" ");
    const name = `Pasted text · ${words}${text.split(/\s+/).length > 6 ? "…" : ""}`;
    setItems((xs) => [...xs, { localId, name, detail: `${text.split(/\s+/).length} words`, status: "uploading", kind: "text" }]);
    const { data, error: dbErr } = await supabase
      .from("sources")
      .insert({ project_id: projectId, kind: "text", name, mime_type: "text/plain", size_bytes: text.length, extracted_text: text, status: "ready", submitted_by: userId })
      .select("id")
      .single();
    if (dbErr || !data) update(localId, { status: "failed", error: "Couldn't save this text. Try again." });
    else {
      update(localId, { status: "ready", sourceId: data.id });
      setPaste("");
      setMode("upload");
    }
  }

  async function generate() {
    const ready = items.filter((i) => i.status === "ready" && i.sourceId);
    if (ready.length === 0) {
      setError("Add at least one source first.");
      return;
    }
    setError(null);
    setPhase("generating");
    setProgress(`Preparing ${ready.length === 1 ? trimName(ready[0].name) : `${ready.length} sources`}…`);
    try {
      const res = await fetch(`/api/projects/${projectId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceIds: ready.map((r) => r.sourceId), context: context.trim() || null }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Plan generation failed. Try again.");
      }
      // The server streams one JSON event per line (see GenerateEvent in the generate route).
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let done: GenerateEvent | null = null;
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as GenerateEvent;
          if (e.type === "error") throw new Error(e.error);
          if (e.type === "done") done = e;
          else setProgress(progressText(e));
        }
      }
      if (!done || done.type !== "done") throw new Error("The connection closed before the plan was ready. Try again.");
      setProgress("Opening your draft…");
      router.push(done.kind === "changes" ? `/projects/${projectId}/changes/${done.proposalId}` : `/projects/${projectId}/review/${done.proposalId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Plan generation failed. Try again.");
      setPhase("idle");
    }
  }

  const busy = phase === "generating";

  return (
    <>
      <Link href={`/projects/${projectId}`} className="it-btn it-btn--ghost it-focus-close">
        <X {...icon} />
        Close <span className="it-kbd">Esc</span>
      </Link>
      <h1 className="it-display it-greeting">
        {greeting}
        <span>What should become work?</span>
      </h1>

      <section className="it-focus-card" aria-label="Create with Intelligence" aria-busy={busy}>
        {!canEdit ? (
          <p className="it-body-sm">You can view this project but can&apos;t add sources. Ask a project lead for edit access.</p>
        ) : busy ? (
          <div style={{ padding: "var(--it-space-6) var(--it-space-2)" }} role="status" aria-live="polite">
            <div className="it-row-flex" style={{ marginBottom: "var(--it-space-3)" }}>
              <span className="it-ai-dot it-ai-dot--pulse" aria-hidden="true" />
              <span className="it-body-sm">{progress}</span>
            </div>
            <div className="it-bar it-bar--indeterminate">
              <i />
            </div>
            <p className="it-caption" style={{ margin: "var(--it-space-3) 0 0" }}>
              This can take a minute or two. You&apos;ll review everything before anyone sees it.
            </p>
          </div>
        ) : (
          <>
            <div className="it-row-flex" style={{ justifyContent: "space-between", marginBottom: "var(--it-space-3-5)", flexWrap: "wrap" }}>
              <div className="it-seg" role="tablist" aria-label="Source type">
                <button role="tab" className="it-seg__item" aria-selected={mode === "upload"} onClick={() => setMode("upload")}>
                  <Upload {...icon} />
                  Upload
                </button>
                <button role="tab" className="it-seg__item" aria-selected={mode === "paste"} onClick={() => setMode("paste")}>
                  <Type {...icon} />
                  Paste text
                </button>
                <button role="tab" className="it-seg__item" aria-selected={mode === "record"} onClick={() => setMode("record")}>
                  <Mic {...icon} />
                  Record
                </button>
              </div>
              <span className="it-caption">PDF, DOCX, TXT, MD, CSV · up to 50 MB</span>
            </div>

            <div className="it-stack" style={{ gap: "var(--it-space-1-5)" }}>
              {items.map((it) => (
                <div className="it-file" key={it.localId}>
                  <div className={`it-file__icon${it.status === "failed" ? " it-file__icon--danger" : ""}`}>
                    {it.status === "failed" ? <AlertCircle {...icon} /> : it.kind === "text" ? <ClipboardType {...icon} /> : <FileText {...icon} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div title={it.name} style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {it.name}
                    </div>
                    {it.status === "failed" ? (
                      <div className="it-caption" style={{ color: "var(--it-semantic-feedback-danger-fg)" }}>
                        {it.error}
                      </div>
                    ) : it.status === "uploading" ? (
                      <div className="it-bar it-bar--indeterminate" style={{ marginTop: 6 }}>
                        <i style={{ background: "var(--it-semantic-text-primary)" }} />
                      </div>
                    ) : (
                      <div className="it-caption">{it.detail}</div>
                    )}
                  </div>
                  {it.status === "ready" && (
                    <span className="it-tag it-tag--success">
                      <Check size={13} strokeWidth={2} aria-hidden="true" />
                      Ready
                    </span>
                  )}
                  <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label={`Remove ${it.name}`} onClick={() => setItems((xs) => xs.filter((x) => x.localId !== it.localId))}>
                    <X {...icon} />
                  </button>
                </div>
              ))}

              {mode === "upload" && (
                <>
                  <button
                    type="button"
                    className="it-drop"
                    data-active={dragging}
                    onClick={() => fileInput.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      addFiles(e.dataTransfer.files);
                    }}
                  >
                    <Plus {...icon} />
                    Drop files or <u>browse</u>
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    multiple
                    hidden
                    accept=".pdf,.docx,.txt,.md,.csv"
                    onChange={(e) => {
                      if (e.target.files) addFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </>
              )}
              {mode === "paste" && (
                <div className="it-stack">
                  <label className="sr-only" htmlFor="paste">
                    Text to plan from
                  </label>
                  <textarea id="paste" className="it-input" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste meeting notes, an email thread or a transcript" style={{ minHeight: 140 }} />
                  <button className="it-btn" style={{ justifySelf: "end" }} onClick={addPaste}>
                    Add as source
                  </button>
                </div>
              )}
              {mode === "record" && (
                <div className="it-drop" style={{ cursor: "default", flexDirection: "column", textAlign: "center" }}>
                  <span>Recording and audio transcription arrive in the next slice.</span>
                  <button className="it-btn it-btn--sm it-btn--on-surface" onClick={() => setMode("paste")}>
                    Paste a transcript instead
                  </button>
                </div>
              )}
            </div>

            <label className="it-field" style={{ marginTop: "var(--it-space-3)" }}>
              <span className="sr-only">Context for the AI (optional)</span>
              <textarea
                className="it-input"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Add context for the AI (optional). For example: launch date is fixed, Priya leads sales."
                style={{ minHeight: 64 }}
              />
            </label>

            {error && (
              <p className="it-field__error" role="alert" style={{ margin: "var(--it-space-3) 0 0" }}>
                {error}
              </p>
            )}
            {!aiConfigured && !error && (
              <p className="it-caption" style={{ margin: "var(--it-space-3) 0 0", color: "var(--it-semantic-feedback-attention-fg)" }}>
                Plan generation needs ANTHROPIC_API_KEY in web/.env.local. Sources still save.
              </p>
            )}

            <div className="it-row-flex" style={{ marginTop: "var(--it-space-4)", gap: "var(--it-space-2-5)" }}>
              <span className="it-tag">
                <Folder size={13} strokeWidth={1.5} aria-hidden="true" />
                {projectName}
              </span>
              <span className="it-caption" style={{ flex: 1 }}>
                You&apos;ll review everything before anyone sees it.
              </span>
              <button className="it-btn it-btn--ai" onClick={generate}>
                <span className="it-ai-dot it-ai-dot--inverse" aria-hidden="true" />
                Generate plan
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
