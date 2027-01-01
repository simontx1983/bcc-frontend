/**
 * /v/[slug] — validator entity profile (Phase 4 minimum-viable).
 *
 * Server component. Fetches the §L5 Card view-model for type=validator
 * and renders the shared <EntityProfile>. The §C2 / §B5 claim flow
 * and the "Wanted" poster overlay land in Phase 4 polish — this shell
 * is what makes every "View →" link in the feed stop 404'ing.
 *
 * Auth is optional — anonymous browsers see the public view-model.
 * When a session exists we forward the bearer so viewer-aware
 * permission flags resolve.
 *
 * 404 from the backend → Next's `notFound()`. Other failures bubble
 * to the framework error UI.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EntityProfile } from "@/components/entity/EntityProfile";
import { handleIsMachineMade } from "@/components/cards/card-face-stats";
import { StructuredData } from "@/components/seo/StructuredData";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import {
  getAttestationRosterAnonSeed,
  PROFILE_ROSTER_PARAMS,
} from "@/lib/api/attestations-endpoints";
import { memberRosterSeed } from "@/lib/api/member-roster-seed";
import type { StreamedRosterSeed } from "@/components/profile/AttestationRoster";
import { buildEntityMetadata, entityPage } from "@/lib/og/entity-metadata";
import { BccApiError } from "@/lib/api/types";
import { appOrigin } from "@/lib/app-origin";
import { presentationName } from "@/lib/format";
import { buildBreadcrumbList } from "@/lib/seo/site-jsonld";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * generateMetadata — OG / Twitter-card tags for a pasted /v/[slug] link.
 * Shared builder (what guests see, no manual og:image — the
 * opengraph-image.tsx convention route owns it). See entity-metadata.ts.
 */
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildEntityMetadata({
    kind: "validator",
    slug,
    kindLabel: "Validator",
    pathPrefix: "/v",
  });
}

export default async function ValidatorProfilePage({ params }: PageProps) {
  const { slug } = await params;

  let card;
  let session;
  try {
    ({ value: card, session } = await entityPage.validator.forPage(slug));
  } catch (err) {
    if (err instanceof BccApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  // A visitor lands on Backing (EntityTabs' default, except where the
  // operator's About tab opens first), but the roster fetches
  // client-side and renders its empty-state copy while `data` is undefined —
  // so a validator WITH attestations invited a first vouch for
  // the whole round-trip, and that is what crawlers saw. Read the first page
  // here and seed React Query with it.
  //
  // The read is token-less, so the shared 60s Data-Cache entry never holds
  // anything of a member's. A visitor gets it as it is, waited for, so it is
  // in the page's HTML. A signed-in member gets it only when it is provably
  // the list they would get themselves (`memberRosterSeed` has the rule);
  // otherwise their browser reads it. The page doesn't wait for theirs: a
  // copy nobody has made yet delays the roster only.
  //
  // Failure is non-fatal by design: the roster is one tab on a page whose
  // subject is the validator. A roster outage must not 500 the page, so the
  // seed stays undefined and the panel fetches as it always did.
  let rosterSeed: StreamedRosterSeed | undefined;
  if (session === null) {
    try {
      // The seed carries when the shared copy was read and how old it is
      // (`lib/api/anon-seed`): initialData alone would restart the hook's
      // staleTime on the client and let a shared copy look fresh.
      rosterSeed = await getAttestationRosterAnonSeed(
        "validator_card",
        card.id,
        PROFILE_ROSTER_PARAMS,
        ANON_SSR_REVALIDATE_SECONDS,
      );
    } catch {
      rosterSeed = undefined;
    }
  } else {
    rosterSeed = memberRosterSeed(
      { kind: "validator_card", id: card.id },
      { id: Number(session.user.id), own: card.viewer_attestation },
      ANON_SSR_REVALIDATE_SECONDS,
    );
  }

  const breadcrumbs = buildBreadcrumbList(appOrigin(), [
    { name: "Home", path: "/" },
    { name: "Validators", path: "/explore/validators" },
    {
      name: presentationName({
        display_name: card.name,
        handle: card.handle,
        handle_is_machine_made: handleIsMachineMade(card),
      }),
      path: card.links.self !== "" ? card.links.self : `/v/${encodeURIComponent(slug)}`,
    },
  ]);

  return (
    <>
      <StructuredData graph={breadcrumbs} />
      <EntityProfile
        card={card}
        kindLabel="Validator"
        streamEmptyState={{
          title: "No posts yet",
          body: "Nothing has been posted here yet.",
        }}
        viewerAuthed={session !== null}
        {...(rosterSeed !== undefined ? { rosterSeed } : {})}
      />
    </>
  );
}
