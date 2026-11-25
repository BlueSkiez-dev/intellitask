"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleAlert, CalendarX, UserRoundX, Eye, Pause } from "lucide-react";

export type AttentionItem = {
  key: string;
  kind: "blocked" | "overdue" | "unassigned" | "review" | "waiting";
  title: string;
  why: string;
  href: string;
  project: string;
  reported: boolean; // true = a person reported it; false = detected by the system (PRD PUL-02)
};

const ICON = { blocked: CircleAlert, overdue: CalendarX, unassigned: UserRoundX, review: Eye, waiting: Pause };

/** Attention band (design system components.attentionBand) with the v1.1.0 overflow rule: 3 visible, rest behind "Show N more". */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 3);
  return (
    <section className="it-band" aria-label="Needs attention">
      {shown.map((i) => {
        const Icon = ICON[i.kind];
        return (
          <div key={i.key} className="it-band__item">
            <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className="it-band__text">
              <b>{i.title}</b> <span className="it-secondary">{i.why}</span>
              <span className="it-caption"> · {i.project}</span>
            </span>
            <span className="it-tag it-tag--on-surface" title={i.reported ? "Reported by a person" : "Detected by Intellitask from task data"}>
              {i.reported ? "Reported" : "Detected"}
            </span>
            <Link href={i.href} className="it-btn it-btn--sm it-btn--on-surface">
              Open
            </Link>
          </div>
        );
      })}
      {items.length > 3 && (
        <div>
          <button className="it-btn it-btn--ghost it-btn--sm" aria-expanded={all} onClick={() => setAll((a) => !a)}>
            {all ? "Show fewer" : `Show ${items.length - 3} more`}
          </button>
        </div>
      )}
    </section>
  );
}
