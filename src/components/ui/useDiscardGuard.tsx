"use client";

/**
 * useDiscardGuard — a window that holds typed text asks before it throws the
 * text away. Every way out goes through `requestClose`: Escape, a click
 * beside the window, the corner button and the window's own Cancel.
 *
 * Nothing typed: it closes at once, as before. While the text is being sent
 * it doesn't close, because "will be lost" would no longer be true.
 *
 * Render `question` as the last child of the `Dialog`; it opens on top of it.
 */

import { useCallback, useState, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface DiscardGuardOptions {
  /** The question's accessible name, e.g. "Discard this report?". */
  title: string;
  hasText: boolean;
  sending: boolean;
  onClose: () => void;
}

export function useDiscardGuard({ title, hasText, sending, onClose }: DiscardGuardOptions): {
  requestClose: () => void;
  question: ReactNode;
} {
  const [asking, setAsking] = useState(false);

  const requestClose = useCallback(() => {
    if (sending) return;
    if (hasText) setAsking(true);
    else onClose();
  }, [sending, hasText, onClose]);

  return {
    requestClose,
    question: asking ? (
      <ConfirmDialog
        title={title}
        body="What you've written will be lost."
        confirmLabel="DISCARD"
        cancelLabel="KEEP EDITING"
        pending={false}
        onConfirm={onClose}
        onCancel={() => setAsking(false)}
      />
    ) : null,
  };
}
