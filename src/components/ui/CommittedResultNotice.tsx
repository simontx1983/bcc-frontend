"use client";

import { LoadFailure } from "@/components/ui/LoadFailure";
import { useEffect, useRef } from "react";

export const COMMITTED_RESULT_COPY = "A change may have been saved. Refresh to check the result before trying again.";

/** An uncertain saved result permits a fresh read, never a repeated mutation. */
export function CommittedResultNotice({ surface = "theme" }: { surface?: "theme" | "paper" }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, []);
  return (
    <div ref={root}>
      <LoadFailure
        message={COMMITTED_RESULT_COPY}
        surface={surface}
        retryLabel="Refresh page"
        onRetry={() => window.location.reload()}
      />
    </div>
  );
}
