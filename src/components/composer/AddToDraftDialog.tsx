"use client";

/**
 * Asked when a post goes to the article editor and an article draft is
 * already there. Neither answer loses anything, so this isn't the
 * ConfirmDialog, which is for what can't be undone.
 */

import { Dialog } from "@/components/ui/Dialog";
import { buttonRoleClass } from "@/components/ui/button-roles";

export function AddToDraftDialog({ onAdd, onKeep }: { onAdd: () => void; onKeep: () => void }) {
  return (
    <Dialog title="You already have an article draft" onClose={onKeep} panelClassName="max-w-md flex flex-col gap-4">
      <h2 className="bcc-stencil pr-10 text-xl text-bcc-text">You already have an article draft</h2>
      <p className="font-serif text-base text-bcc-text">
        We can add this post to the end of it. Nothing in your draft is replaced.
      </p>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onKeep} className={buttonRoleClass("secondary")}>
          BACK TO MY POST
        </button>
        <button type="button" onClick={onAdd} className={buttonRoleClass("primary")}>
          ADD TO MY DRAFT
        </button>
      </div>
    </Dialog>
  );
}
