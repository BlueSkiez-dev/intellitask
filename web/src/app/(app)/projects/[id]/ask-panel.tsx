"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { X, ArrowUp, ListChecks, FileText } from "lucide-react";
import type { Answer } from "@/lib/ai/ask";
import { ask } from "./ask-actions";

type Turn = { q: string; a?: Answer; note?: string | null; error?: string };

const SUGGESTIONS = ["What's blocked, and why?", "What's due this week?", "What changed in the last few days?", "What has no owner yet?"];

/** Project AI Q&A (design system components.askPanel): a side panel in the dusk AI signature. */
export function AskPanel({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Braces matter: newer browsers return a Promise from scrollIntoView, which React must not receive.
    end.current?.scrollIntoView({ block: "end" });
  }, [turns]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function send(question: string) {
    const q = question.trim();
    if (!q || pending) return;
    setText("");
    const history = turns.filter((t) => t.a).map((t) => ({ q: t.q, a: t.a!.answer }));
    setTurns((ts) => [...ts, { q }]);
    start(async () => {
      const r = await ask(projectId, q, history);
      setTurns((ts) => ts.map((t, i) => (i === ts.length - 1 ? (r.ok ? { ...t, a: r.answer, note: r.note } : { ...t, error: r.error }) : t)));
    });
  }

  return (
    <>
      <button className="it-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="it-ai-dot" aria-hidden="true" />
        Ask
      </button>
      {open && (
        <aside className="it-panel it-ask" role="dialog" aria-label={`Ask about ${projectName}`}>
          <div className="it-row-flex" style={{ justifyContent: "space-between" }}>
            <span className="it-tag it-tag--ai">
              <span className="it-ai-dot" aria-hidden="true" />
              Ask about this project
            </span>
            <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label="Close" onClick={() => setOpen(false)}>
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="it-ask__thread" aria-live="polite">
            {turns.length === 0 && (
              <div style={{ padding: "var(--it-space-4) 0" }}>
                <p className="it-title3" style={{ margin: "0 0 var(--it-space-2)" }}>
                  What would you like to know?
                </p>
                <p className="it-body-sm it-secondary" style={{ margin: "0 0 var(--it-space-4)" }}>
                  Answers use only this project&apos;s tasks, comments, history and sources that you can see.
                </p>
                <div className="it-stack" style={{ gap: "var(--it-space-1-5)" }}>
                  {SUGGESTIONS.map((s) => (
                    <button key={s} className="it-btn it-btn--sm" style={{ justifySelf: "start" }} onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className="it-ask__turn">
                <p className="it-ask__q">{t.q}</p>
                {t.error ? (
                  <p className="it-field__error" role="alert">
                    {t.error}
                  </p>
                ) : !t.a ? (
                  <div className="it-row-flex it-caption">
                    <span className="it-ai-dot it-ai-dot--pulse" aria-hidden="true" />
                    Reading the project…
                  </div>
                ) : (
                  <>
                    <p className="it-reading it-ask__a">{t.a.answer}</p>
                    {t.a.coverage !== "complete" && (
                      <span className="it-tag it-tag--attention" style={{ marginBottom: "var(--it-space-2)" }}>
                        {t.a.coverage === "partial" ? "Partial answer" : "Not in the project data"}
                      </span>
                    )}
                    {t.a.citations.length > 0 && (
                      <div className="it-row-flex" style={{ flexWrap: "wrap", gap: "var(--it-space-1-5)" }}>
                        {t.a.citations.map((c) => (
                          <Link
                            key={c.type + c.id}
                            href={c.type === "task" ? `/projects/${projectId}?task=${c.id}` : `/sources?project=${projectId}`}
                            className="it-tag"
                            title={c.label}
                            style={{ maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis" }}
                          >
                            {c.type === "task" ? <ListChecks size={12} strokeWidth={1.5} aria-hidden="true" /> : <FileText size={12} strokeWidth={1.5} aria-hidden="true" />}
                            {c.label}
                          </Link>
                        ))}
                      </div>
                    )}
                    <p className="it-caption" style={{ margin: "var(--it-space-2) 0 0" }}>
                      AI answer from project data{t.note ? `. ${t.note}` : ""}
                    </p>
                  </>
                )}
              </div>
            ))}
            <div ref={end} />
          </div>

          <form
            className="it-ask__composer"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <label className="sr-only" htmlFor="ask-input">
              Ask a question
            </label>
            <textarea
              id="ask-input"
              className="it-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(text);
                }
              }}
              placeholder="Ask about deadlines, blockers, owners, decisions"
              rows={2}
              style={{ minHeight: 56, paddingRight: 52 }}
              autoFocus
            />
            <button className="it-btn it-btn--ai it-btn--icon it-btn--sm" type="submit" aria-label="Ask" aria-busy={pending} disabled={pending || !text.trim()} style={{ position: "absolute", right: 10, bottom: 10 }}>
              {pending ? <span className="it-spinner" /> : <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />}
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
