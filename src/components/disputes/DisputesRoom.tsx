"use client";

/**
 * DisputesRoom — /disputes top-level surface.
 *
 * Three lists, each loading and failing on its own request: the disputes the
 * viewer may vote on and the ended votes they took part in
 * (<OpenDisputesList>), and the disputes they filed (<MyDisputesList>). They
 * read and vote on the dispute's page, and staff confirm the result.
 */

import { MyDisputesList } from "@/components/disputes/MyDisputesList";
import { OpenDisputesList, RoomSection } from "@/components/disputes/OpenDisputesList";

export function DisputesRoom() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-12 sm:px-7">
      <div className="border-b border-dashed border-bcc-border pb-3">
        <span className="bcc-mono inline-flex items-center gap-2 text-bcc-text-secondary">
          <span className="bcc-rail-dot" aria-hidden />
          <span>FLOOR &nbsp;//&nbsp; DISPUTES</span>
        </span>
      </div>

      <header className="mt-10" data-bcc-tour="disputes.room">
        <p className="bcc-mono text-bcc-text-safety">DISPUTE ROOM</p>
        <h1
          className="bcc-stencil mt-2 text-bcc-text leading-[0.95]"
          style={{ fontSize: "clamp(2.25rem, 5.5vw, 4.5rem)" }}
        >
          Cases on, cases out.
        </h1>
        <p className="mt-3 max-w-2xl font-serif leading-relaxed text-bcc-text-secondary">
          You can dispute a downvote on your page or on a review of you.
          Members then vote on whether it was fair, and BCC staff confirm the
          result. The count stays hidden until staff have decided.
        </p>
      </header>

      <div className="mt-10 flex flex-col gap-12">
        <OpenDisputesList />
        <RoomSection title="Cases you filed">
          <MyDisputesList />
        </RoomSection>
      </div>
    </div>
  );
}
