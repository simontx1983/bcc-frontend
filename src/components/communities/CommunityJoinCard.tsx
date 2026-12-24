"use client";

/**
 * CommunityJoinCard — a community CardFactory card with live JOIN
 * wiring. The single client-side join surface for community trading
 * cards; consumed by:
 *
 *   - CommunityCardGrid (the /communities discovery grid and the Halls tab)
 *
 * (Detail pages no longer carry the card: they use the shared detail
 * header, Site Structure A §12.)
 *
 * Join wiring:
 *   - All four join mutations are mounted unconditionally (Rules of
 *     Hooks — one component must handle any kind) and dispatched by
 *     `card.community_dossier.type`.
 *   - Success → router.refresh(): both surfaces are SSR'd, so
 *     refetching the server component is the source of truth for the
 *     new viewer_is_member state.
 *   - Plain/local joins flip the JOIN cell optimistically; the NFT and
 *     validator paths do NOT (CHECK & JOIN is a speculative on-chain
 *     ownership or delegation check — flipping to MEMBER then snapping
 *     back on a 403 would read as "joined then kicked").
 *   - An NFT collection whose join needs a wallet the member hasn't linked
 *     leads to its page, which has the wallet steps (useNftListJoin).
 *   - Errors render under the card via the same §γ key-maps
 *     GroupMembershipStrip uses (copy keyed on err.code, never
 *     err.message).
 */

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import { captureAnalyticsEvent } from "@/lib/analytics/posthog";
import { CardFactory } from "@/components/cards/CardFactory";
import { humanizeMembershipError } from "@/components/groups/GroupMembershipStrip";
import { NftJoinRefusal } from "@/components/groups/NftJoinRefusal";
import { useNftListJoin } from "@/components/groups/useNftListJoin";
import { useJoinHallMutation } from "@/hooks/useHallsPrimary";
import { useJoinPlainGroupMutation } from "@/hooks/useMyGroups";
import {
  humanizeValidatorJoinError,
  useJoinValidatorGroupMutation,
} from "@/hooks/useValidatorGroups";
import type { BccApiError, Card, GroupDiscoveryType } from "@/lib/api/types";

export function CommunityJoinCard({
  card,
  suppressBodyLink = false,
}: {
  card: Card;
  /** Pass true when hosted on the group's own detail page — the card's
   *  body overlay would loop back to the page the viewer is on. The
   *  /communities grid keeps the default (link wanted there). */
  suppressBodyLink?: boolean | undefined;
}) {
  const router = useRouter();
  // Optimistic membership for the plain/hall paths only — see module
  // doc. Replaced by server truth when router.refresh() lands.
  const [optimisticJoined, setOptimisticJoined] = useState(false);

  const refresh = useCallback(() => router.refresh(), [router]);
  // A 409 means the server's state moved under the viewer; the page
  // re-reads, as the copy ("Showing the latest") says (F-317 M-gr1).
  const onJoinError = useCallback(
    (err: BccApiError) => {
      setOptimisticJoined(false);
      if (err.code === "bcc_conflict") router.refresh();
    },
    [router],
  );

  const nftJoin = useNftListJoin({
    groupId: card.id,
    pagePath: card.links.self,
    chainSlug: card.community_dossier?.chain_tag ?? null,
    humanizeError: (err) => humanizeMembershipError(err, "join", "group"),
    onJoined: () => {
      captureCommunityJoined("nft");
      refresh();
    },
    onError: onJoinError,
  });
  const hallJoin = useJoinHallMutation({
    onSuccess: refresh,
    onError: onJoinError,
  });
  const plainJoin = useJoinPlainGroupMutation({
    onSuccess: refresh,
    onError: onJoinError,
  });
  const validatorJoin = useJoinValidatorGroupMutation({ onSuccess: refresh });

  const startNftJoin = nftJoin.join;
  const handleJoin = useCallback(
    (joinCard: Card) => {
      const dossier = joinCard.community_dossier;
      if (dossier === null) return;
      if (dossier.type === "nft") {
        // No optimistic flip — server adjudicates ownership.
        startNftJoin();
        return;
      }
      if (dossier.type === "validator") {
        // No optimistic flip — the server verifies the delegation live.
        // Never the plain join: that route 400s on a delegator community.
        validatorJoin.mutate(joinCard.id, {
          onSuccess: () => captureCommunityJoined(dossier.type),
        });
        return;
      }
      setOptimisticJoined(true);
      if (dossier.type === "hall") {
        hallJoin.mutate(joinCard.id, {
          onSuccess: () => captureCommunityJoined(dossier.type),
        });
      } else {
        plainJoin.mutate(joinCard.id, {
          onSuccess: () => captureCommunityJoined(dossier.type),
        });
      }
    },
    [startNftJoin, hallJoin, plainJoin, validatorJoin],
  );

  const joinPending =
    nftJoin.pending ||
    hallJoin.isPending ||
    plainJoin.isPending ||
    validatorJoin.isPending;
  // A Hall's bcc_forbidden is not only a suspension (see
  // humanizeMembershipError), so the Hall error is named as one.
  const joinErrorCopy =
    validatorJoin.error !== null
      ? humanizeValidatorJoinError(validatorJoin.error)
      : hallJoin.error !== null
        ? humanizeMembershipError(hallJoin.error, "join", "Hall")
        : plainJoin.error !== null
          ? humanizeMembershipError(plainJoin.error, "join", "group")
          : null;

  return (
    // The stage gets an explicit width. Below 381px `.bcc-card` switches to
    // `width: 100%` of its stage (globals.css), but `items-center` shrinks
    // the stage to its content — so the 100% resolved against nothing and
    // the card, JOIN included, collapsed to 0px on 375px phones (C2, UX
    // scan 2026-11-12). w-full + max-w-[316px] keeps it centred at every
    // width and never wider than the card's desktop size.
    <div className="flex flex-col items-center gap-2 [&>.bcc-card-stage]:w-full [&>.bcc-card-stage]:max-w-[316px]">
      <CardFactory
        card={card}
        onJoin={handleJoin}
        isJoined={optimisticJoined}
        joinPending={joinPending}
        suppressBodyLink={suppressBodyLink}
      />
      {joinErrorCopy !== null && (
        <p
          role="alert"
          className="bcc-mono max-w-[316px] text-center text-[10px] tracking-[0.12em] text-bcc-text-error"
        >
          {joinErrorCopy}
        </p>
      )}
      {nftJoin.refusal !== null && (
        <NftJoinRefusal refusal={nftJoin.refusal} className="max-w-[316px] text-center" />
      )}
    </div>
  );
}

function captureCommunityJoined(communityType: GroupDiscoveryType) {
  captureAnalyticsEvent("community_joined", { community_type: communityType });
}
