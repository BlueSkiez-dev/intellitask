"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markRead(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const href = String(formData.get("href") ?? "/");
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  revalidatePath("/", "layout");
  redirect(href.startsWith("/") && !href.startsWith("//") ? href : "/");
}

export async function markAllRead() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
}

export type EmailSettings = { email_assigned: boolean; email_mentioned: boolean; email_status: boolean; email_comments: boolean };

/** Saves the signed-in person's email preferences (PRD NTF-02). RLS limits the row to its owner. */
export async function saveEmailSettings(s: EmailSettings): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  const { error } = await supabase.from("notification_settings").upsert({
    user_id: user.id,
    email_assigned: !!s.email_assigned,
    email_mentioned: !!s.email_mentioned,
    email_status: !!s.email_status,
    email_comments: !!s.email_comments,
    updated_at: new Date().toISOString(),
  });
  return { ok: !error };
}
