/**
 * CaseFileChrome: the frame of /disputes/[id], and what stands in it while a
 * dispute loads or when there is none to show.
 */

import Link from "next/link";
import type { ReactNode } from "react";

import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";

export function CaseFileChrome({ id, children }: { id: number; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-10 sm:px-7">
      <p className="bcc-mono flex items-center gap-2 border-b border-dashed border-bcc-border pb-3 text-bcc-text-secondary">
        <span className="bcc-rail-dot" aria-hidden />
        <span>
          FLOOR &nbsp;//&nbsp; DISPUTES &nbsp;//&nbsp; <span className="text-bcc-text">№{id}</span>
        </span>
      </p>

      <div className="mt-10 flex flex-col gap-10">{children}</div>

      <div className="mt-12 border-t border-dashed border-bcc-border pt-3">
        <Link
          href="/disputes"
          className="bcc-mono inline-flex min-h-[44px] items-center gap-2 text-bcc-text-secondary hover:text-bcc-text-safety"
        >
          <span aria-hidden>&larr;</span>
          <span>BACK TO DISPUTE ROOM</span>
        </Link>
      </div>
    </div>
  );
}

export function CaseFileSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p className="sr-only">Loading the dispute…</p>
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="h-28" count={2} />
      <Skeleton className="h-56" />
    </div>
  );
}

export function CaseFileError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="bcc-panel p-6">
      <LoadFailure message={message} onRetry={onRetry} />
    </div>
  );
}

export function CaseFileMissing() {
  return (
    <div className="bcc-panel p-6">
      <h1 className="font-serif text-lg text-bcc-text">This dispute doesn&rsquo;t exist, or you can&rsquo;t open it.</h1>
    </div>
  );
}
