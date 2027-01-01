"use client";

/** Staff only (the server's `can_edit`): opens the form that edits a member's community. */

import dynamic from "next/dynamic";
import { useState } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";

// Code-split: nobody but staff ever loads the form.
const EditCommunityDialog = dynamic(
  () => import("@/components/groups/EditCommunityDialog").then((m) => m.EditCommunityDialog),
  { ssr: false },
);

export function EditCommunityButton({ groupId }: { groupId: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={BUTTON_ROLE.quiet}>
        Edit community
      </button>
      {open && <EditCommunityDialog groupId={groupId} onClose={() => setOpen(false)} />}
    </>
  );
}
