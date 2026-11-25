"use client";

import { useEffect } from "react";

/** Remembers the last project viewed, so the Timeline opens on it. Holds only a project id. */
export function RememberProject({ id }: { id: string }) {
  useEffect(() => {
    document.cookie = `it_last_project=${id}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  }, [id]);
  return null;
}
