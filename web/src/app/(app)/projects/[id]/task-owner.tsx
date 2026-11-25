"use client";

import { useOptimistic, useState, useTransition } from "react";
import { OwnerMenu } from "@/components/owner-menu";
import { Avatar } from "@/components/status";
import { assignTaskOwner } from "./actions";

type Member = { id: string; name: string };

export function TaskOwner({ projectId, taskId, ownerId, members, canEdit }: { projectId: string; taskId: string; ownerId: string | null; members: Member[]; canEdit: boolean }) {
  const [optimisticOwner, setOptimisticOwner] = useOptimistic(ownerId);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!canEdit) {
    const owner = members.find((m) => m.id === ownerId);
    return owner ? <Avatar id={owner.id} name={owner.name} /> : <span className="it-caption">Unassigned</span>;
  }

  return (
    <>
      {error && (
        <span className="it-caption" role="alert" style={{ color: "var(--it-semantic-feedback-danger-fg)" }}>
          {error}
        </span>
      )}
      <OwnerMenu
        members={members}
        ownerId={optimisticOwner}
        onSelect={(id) =>
          startTransition(async () => {
            setError(null);
            setOptimisticOwner(id);
            const r = await assignTaskOwner(projectId, taskId, id);
            if (!r.ok) setError(r.error ?? "Couldn't change the owner.");
          })
        }
      />
    </>
  );
}
