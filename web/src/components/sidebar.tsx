"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Target, Folder, Activity, ListChecks, CalendarRange, Users, FileStack, Plus, Bell, LogOut, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/status";
import { signOut } from "@/app/(app)/account-actions";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { ThemeSwitch } from "@/components/theme-switch";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/focus", label: "My Focus", icon: Target },
  { href: "/projects", label: "Projects", icon: Folder },
  { href: "/pulse", label: "Team Pulse", icon: Activity },
  { href: "/tasks", label: "All tasks", icon: ListChecks },
  { href: "/timeline", label: "Timeline", icon: CalendarRange },
  { href: "/people", label: "People", icon: Users },
  { href: "/sources", label: "Sources", icon: FileStack },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export function Sidebar({ workspace, workspaces, projects, unread, me }: { workspace: { id: string; name: string }; workspaces: { id: string; name: string; role: string }[]; projects: { id: string; name: string; color: string }[]; unread: number; me: { id: string; name: string } }) {
  const pathname = usePathname();
  return (
    <nav className="it-sidebar" aria-label="Main">
      <WorkspaceSwitcher current={workspace} workspaces={workspaces} />
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/projects" ? pathname === "/projects" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={`it-nav${href === "/timeline" || href === "/people" || href === "/sources" ? " it-nav--desktop-only" : ""}`} aria-current={active ? "page" : undefined} title={label}>
            {href === "/notifications" && unread > 0 ? (
              // Unread: the bell glows red and gives a short shake every few seconds (still when reduced motion is on).
              <span className="it-bell it-bell--alert" aria-hidden="true">
                <Icon size={16} strokeWidth={1.75} />
              </span>
            ) : (
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            <span className="it-nav__label">{label}</span>
            {href === "/notifications" && unread > 0 && (
              <span className="it-nav__count" aria-label={`${unread} unread`}>
                {unread}
              </span>
            )}
          </Link>
        );
      })}
      <div className="it-nav__section">Projects</div>
      {projects.map((p) => (
        <Link key={p.id} href={`/projects/${p.id}`} className="it-nav it-proj-link" aria-current={pathname.startsWith(`/projects/${p.id}`) ? "page" : undefined} title={p.name}>
          <span className="it-proj-dot" style={{ background: `var(--it-color-avatar-${p.color})` }} aria-hidden="true" />
          <span className="it-nav__label" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {p.name}
          </span>
        </Link>
      ))}
      <Link href="/projects/new" className="it-nav it-proj-link" title="New project" aria-current={pathname === "/projects/new" ? "page" : undefined}>
        <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
        <span className="it-nav__label">New project</span>
      </Link>
      <form action={signOut} className="it-sidebar__me" style={{ marginTop: "auto", paddingTop: "var(--it-space-4)" }}>
        <div className="it-nav" style={{ cursor: "default" }}>
          <Avatar id={me.id} name={me.name} />
          <span className="it-nav__label" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {me.name}
          </span>
          <ThemeSwitch />
          <button className="it-btn it-btn--ghost it-btn--icon it-btn--sm" aria-label="Sign out" title="Sign out">
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </form>
    </nav>
  );
}
