"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { saveEmailSettings, type EmailSettings } from "./actions";

const OPTIONS: { key: keyof EmailSettings; label: string; hint: string }[] = [
  { key: "email_assigned", label: "Work assigned to me", hint: "When you become a task's owner, or someone asks you to approve a task" },
  { key: "email_mentioned", label: "Mentions", hint: "When someone @mentions you in a comment" },
  { key: "email_status", label: "Status changes on my work", hint: "Blocked, in review or completed" },
  { key: "email_comments", label: "Comments on my tasks", hint: "Replies on tasks you own" },
];

/** Email channel preferences (PRD NTF-02). In-app notifications always stay on. */
export function EmailSettingsMenu({ initial, emailReady }: { initial: EmailSettings; emailReady: boolean }) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle(key: keyof EmailSettings, value: boolean) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    setSaved(false);
    start(async () => {
      const r = await saveEmailSettings(next);
      if (r.ok) setSaved(true);
      else setSettings(settings);
    });
  }

  return (
    <div ref={wrap} className="it-menu-wrap">
      <button type="button" className="it-btn it-btn--ghost" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Mail size={16} strokeWidth={1.5} aria-hidden="true" />
        Email settings
      </button>
      {open && (
        <div className="it-menu it-email-settings" role="dialog" aria-label="Email settings">
          <p className="it-label" style={{ margin: "var(--it-space-1) var(--it-space-2) 2px" }}>
            Email me about
          </p>
          <p className="it-caption it-muted" style={{ margin: "0 var(--it-space-2) var(--it-space-2)" }}>
            You always see everything here in Notifications.
          </p>
          {OPTIONS.map((o) => (
            <label key={o.key} className="it-email-settings__row">
              <input type="checkbox" checked={settings[o.key]} onChange={(e) => toggle(o.key, e.target.checked)} />
              <span>
                <span className="it-body-sm">{o.label}</span>
                <span className="it-caption it-muted" style={{ display: "block" }}>
                  {o.hint}
                </span>
              </span>
            </label>
          ))}
          <p className="it-caption it-muted" style={{ margin: "var(--it-space-2) var(--it-space-2) var(--it-space-1)" }} role="status">
            {!emailReady ? "Email isn't switched on for this app yet. Your choices are saved for when it is." : pending ? "Saving…" : saved ? "Saved" : " "}
          </p>
        </div>
      )}
    </div>
  );
}
