"use client";

/**
 * The question before a post is thrown away, the same one wherever a text,
 * photo or GIF would be lost: closing the New Post window, or pressing the
 * composer's own × ("Discard draft").
 */

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export function DiscardPostDialog({ onDiscard, onKeep }: { onDiscard: () => void; onKeep: () => void }) {
  return (
    <ConfirmDialog
      title="Discard this post?"
      body="Discard this post? What you've written and any photo or GIF you attached will be lost."
      confirmLabel="DISCARD"
      cancelLabel="KEEP EDITING"
      pending={false}
      onConfirm={onDiscard}
      onCancel={onKeep}
    />
  );
}
