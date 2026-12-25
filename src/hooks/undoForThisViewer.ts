import { currentViewerEpoch, isStaleEpoch } from "@/lib/auth/session-boundary";

/** What a hook that changes a list before the server answers keeps for a refusal. */
export interface UndoContext {
  undo: () => void;
}

/**
 * The step back after a refusal, for the member who is signed in now. Once
 * they have signed out, or somebody else is signed in, it does nothing: the
 * lists it would put back are not that person's.
 *
 * Every `onMutate` that keeps an earlier state goes through this
 * (undo-same-member.test.tsx reads the source for it).
 */
export function undoForThisViewer(undo: () => void): () => void {
  const epoch = currentViewerEpoch();
  return () => {
    if (!isStaleEpoch(epoch)) undo();
  };
}
