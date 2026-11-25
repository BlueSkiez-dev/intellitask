import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { sendNotificationEmail, emailConfigured, type NotificationEmail } from "@/lib/email";

// Called by the database (pg_net) when a notification is created for someone who wants it by email.
// The database verifies the shared secret in claim_notification_email; this route holds no database privileges.
const Body = z.object({ id: z.string().uuid(), secret: z.string().min(32).max(128) });

export async function POST(request: NextRequest) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (!emailConfigured()) return NextResponse.json({ skipped: "email not configured" });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("claim_notification_email", { p_id: parsed.data.id, p_secret: parsed.data.secret });
  if (error) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!data) return NextResponse.json({ skipped: "already sent or not wanted" });

  const result = await sendNotificationEmail(data as NotificationEmail);
  if (!result.ok) {
    // Let a later retry send it.
    await db.rpc("release_notification_email", { p_id: parsed.data.id, p_secret: parsed.data.secret });
    return NextResponse.json({ error: "send failed" }, { status: 502 });
  }
  return NextResponse.json({ sent: true });
}
