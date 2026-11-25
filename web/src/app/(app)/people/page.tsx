import { headers } from "next/headers";
import { requireWorkspace, getWorkspaceMembers } from "@/lib/data";
import { InvitePanel } from "./invite-panel";
import { MemberList } from "./member-list";

export const metadata = { title: "People · Intellitask" };
export const instant = false;

export default async function PeoplePage() {
  const { supabase, workspace, role, user } = await requireWorkspace();
  const members = await getWorkspaceMembers(workspace.id);
  const isAdmin = role === "owner" || role === "admin";

  const { data: invites } = isAdmin
    ? await supabase
        .from("workspace_invitations")
        .select("id, email, role, token, created_at, expires_at")
        .eq("workspace_id", workspace.id)
        .is("accepted_at", null)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
    : { data: [] };

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <main className="it-page">
      <h1 className="it-title1">People</h1>
      <p className="it-body-sm it-muted" style={{ margin: "var(--it-space-2) 0 var(--it-space-7)" }}>
        {members.length} {members.length === 1 ? "member" : "members"} in {workspace.name}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: isAdmin ? "minmax(0, 1fr) 380px" : "minmax(0, 1fr)", gap: "var(--it-space-8)", alignItems: "start" }}>
        <MemberList members={members.map((m) => ({ id: m.id, name: m.name, role: m.role as "owner" | "admin" | "member" | "guest" }))} me={user.id} myRole={(role ?? "member") as "owner" | "admin" | "member" | "guest"} />

        {isAdmin && (
          <InvitePanel
            workspaceId={workspace.id}
            origin={origin}
            invites={(invites ?? []).map((i) => ({ id: i.id, email: i.email, role: i.role, link: `${origin}/invite/${i.token}`, expiresAt: i.expires_at }))}
          />
        )}
      </div>
    </main>
  );
}
