import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Target for email confirmation links and Google sign-in: exchanges the code for a session.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = params.get("next");
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const code = params.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safe, request.url));
  }
  // Cancelled or failed sign-in (Google returns ?error=...): back to sign-in with a readable message.
  if (params.get("error") || code) {
    const back = new URL("/login", request.url);
    back.searchParams.set("error", "google");
    if (next) back.searchParams.set("next", safe);
    return NextResponse.redirect(back);
  }
  return NextResponse.redirect(new URL(safe, request.url));
}
