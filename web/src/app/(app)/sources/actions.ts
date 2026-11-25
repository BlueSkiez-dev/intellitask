"use server";

import { createClient } from "@/lib/supabase/server";

/** Short-lived signed link to an original file. Storage RLS only signs files in the user's projects (PRD SRC-03). */
export async function getSourceLink(sourceId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: s } = await supabase.from("sources").select("storage_path, name").eq("id", sourceId).single();
  if (!s?.storage_path) return { ok: false, error: "This source has no file to download." };
  const { data, error } = await supabase.storage.from("sources").createSignedUrl(s.storage_path, 60, { download: s.name });
  if (error || !data) return { ok: false, error: "Couldn't prepare the download. Try again." };
  return { ok: true, url: data.signedUrl };
}

export async function getSourceText(sourceId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("sources").select("extracted_text").eq("id", sourceId).single();
  return data?.extracted_text ?? null;
}
