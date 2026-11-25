"use client";

import { useRouter } from "next/navigation";

export function ProjectPicker({ projects, current }: { projects: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  return (
    <select
      className="it-input it-select"
      aria-label="Project"
      value={current}
      onChange={(e) => router.push(`/timeline?project=${e.target.value}`)}
      style={{ width: "auto", minWidth: 180 }}
    >
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}
