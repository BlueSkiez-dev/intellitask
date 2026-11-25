"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { WORKSPACE_COOKIE } from "@/lib/data";

export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const supabase = await createClient();
  const { data: workspaceId, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) {
    const code = ["email_mismatch", "expired", "revoked", "used", "invalid"].find((c) => error.message.includes(c)) ?? "unknown";
    redirect(`/invite/${token}?error=${code}`);
  }
  // Open the workspace the person just joined.
  if (workspaceId) (await cookies()).set(WORKSPACE_COOKIE, workspaceId as string, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  redirect("/");
}
