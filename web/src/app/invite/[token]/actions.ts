"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) {
    const code = ["email_mismatch", "expired", "revoked", "used", "invalid"].find((c) => error.message.includes(c)) ?? "unknown";
    redirect(`/invite/${token}?error=${code}`);
  }
  revalidatePath("/", "layout");
  redirect("/");
}
