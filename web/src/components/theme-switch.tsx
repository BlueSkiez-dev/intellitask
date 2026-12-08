"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { readTheme, setTheme, subscribeTheme, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Match system", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/** Sidebar footer button: choose System, Light or Dark. */
export function ThemeSwitch() {
  const choice = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as ThemeChoice);
  // The sidebar scrolls (and clips), so the menu is placed against the window, above the button.
  const [open, setOpen] = useState<{ left: number; bottom: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onResize = () => setOpen(null);
    window.addEventListener("resize", onResize);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLElement>('.it-menu__item[aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const current = OPTIONS.find((o) => o.value === choice) ?? OPTIONS[0];
  const Icon = current.icon;
  return (
    <div ref={wrap} className="it-menu-wrap">
      <button
        type="button"
        className="it-btn it-btn--ghost it-btn--icon it-btn--sm"
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-label={`Theme: ${current.label}`}
        title={`Theme: ${current.label}`}
        onClick={(e) => {
          if (open) return setOpen(null);
          const r = e.currentTarget.getBoundingClientRect();
          setOpen({ left: Math.max(8, Math.min(r.left, window.innerWidth - 216)), bottom: window.innerHeight - r.top + 6 });
        }}
      >
        <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
      </button>
      {open && (
        <div className="it-menu" role="menu" aria-label="Theme" style={{ position: "fixed", top: "auto", right: "auto", left: open.left, bottom: open.bottom }}>
          {OPTIONS.map(({ value, label, icon: OptIcon }) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={choice === value}
              className="it-menu__item"
              onClick={() => {
                setTheme(value);
                setOpen(null);
              }}
            >
              <OptIcon size={14} strokeWidth={1.5} aria-hidden="true" />
              <span style={{ flex: 1 }}>{label}</span>
              {choice === value && <Check size={14} strokeWidth={1.5} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
