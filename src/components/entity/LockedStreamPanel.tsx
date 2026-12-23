/**
 * LockedStreamPanel — §N8 / §B5 stream gate for unclaimed entities: the
 * reason the Activity slot is quiet. No claim action and no pointer to one:
 * ClaimCallout, above the tabs, is the page's single claim entry point. A
 * line here pointing at it ("see the Claim CTA above") read as a second
 * claim prompt, and named it in our own jargon (blind review, 2026-12-08).
 *
 * The same panel as every other tab's empty state, at the column's full
 * width (project owner, 2026-12-17). It was a narrower centred card with a
 * padlock over three ghosted rows, so one page's tabs looked like two pages.
 *
 * Server component. Replaces the Activity tab's "no posts" panel when
 * `card.is_claimed === false`.
 */

import { PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";

interface LockedStreamPanelProps {
  /** Display name of the entity ("Blacksmith Node"). Used in copy. */
  pageName: string;
}

export function LockedStreamPanel({ pageName }: LockedStreamPanelProps) {
  return (
    <article className="bcc-panel" data-testid="locked-stream">
      <PanelTitle>STREAM LOCKED</PanelTitle>
      <PanelEmpty
        heading={<>{pageName} hasn&apos;t claimed this page.</>}
        headingAs="h2"
        hint={
          <>
            The operator&apos;s posts appear here once they claim the page
            by signing with their on-chain keys. Until then, this slot
            stays quiet.
          </>
        }
      />
    </article>
  );
}
