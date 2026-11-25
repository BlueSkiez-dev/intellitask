import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { acceptInvite } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export const metadata = { title: "Join a workspace · Intellitask" };
export const instant = false;

const ERRORS: Record<string, string> = {
  email_mismatch: "This invite was sent to a different email address. Sign in with that email to accept it.",
  expired: "This invite has expired. Ask for a new one.",
  revoked: "This invite was withdrawn. Ask for a new one.",
  used: "This invite has already been used.",
  invalid: "This invite link isn't valid.",
};

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  await connection();
  const { token } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const valid = /^[0-9a-f-]{36}$/i.test(token);
  const { data } = valid ? await supabase.rpc("get_invitation", { p_token: token }) : { data: null };
  const inv = Array.isArray(data) ? data[0] : null;

  const blocked = !inv ? "invalid" : inv.state !== "pending" ? (inv.state === "accepted" ? "used" : inv.state) : null;
  const wrongEmail = inv && user?.email && user.email.toLowerCase() !== inv.email.toLowerCase();

  return (
    <main className="it-atmo it-atmo--warm it-focus-stage">
      <div className="it-wordmark">Intellitask</div>
      <form action={acceptInvite} className="it-focus-card it-focus-card--solid" style={{ textAlign: "center" }}>
        <input type="hidden" name="token" value={token} />
        {blocked ? (
          <>
            <h1 className="it-title1">Invite unavailable</h1>
            <p className="it-secondary it-body-sm" style={{ margin: "var(--it-space-2) 0 var(--it-space-6)" }}>
              {ERRORS[blocked] ?? ERRORS.invalid}
            </p>
            <Link href="/" className="it-btn">
              Go to Intellitask
            </Link>
          </>
        ) : (
          <>
            <h1 className="it-title1">Join {inv!.workspace_name}</h1>
            <p className="it-secondary it-body-sm" style={{ margin: "var(--it-space-2) 0 var(--it-space-6)" }}>
              {inv!.inviter_name} invited {inv!.email} to join as {inv!.role === "admin" ? "an admin" : "a member"}.
            </p>
            {(error || wrongEmail) && (
              <p className="it-field__error" role="alert" style={{ margin: "0 0 var(--it-space-4)" }}>
                {ERRORS[error ?? ""] ?? (wrongEmail ? ERRORS.email_mismatch : "Couldn't accept the invite. Try again.")}
              </p>
            )}
            <SubmitButton className="it-btn it-btn--primary it-btn--lg" style={{ width: "100%" }}>
              Accept invite
            </SubmitButton>
          </>
        )}
      </form>
    </main>
  );
}
