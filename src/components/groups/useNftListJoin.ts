"use client";

/**
 * JOIN for an NFT collection from a list (its card, the profile's
 * Communities tab). A list has no room for the wallet steps, so whatever it
 * can't finish itself leads to the collection's page, at the join box:
 *
 *   - no verified wallet on the collection's chain: the page, and no join is
 *     sent, because it could only be refused;
 *   - the wallets don't hold the NFT: said here, with a way to the page's
 *     "connect another wallet";
 *   - the wallets can't be read: the join is sent anyway, the server decides.
 *
 * The linked wallets are read when JOIN is pressed, once for all cards;
 * showing the list reads nothing.
 */

import { useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  CHECK_FAILED,
  joinBoxHref,
  joinRefusal,
  notFoundCopy,
} from "@/components/groups/nft-join";
import { useJoinHolderGroupMutation } from "@/hooks/useHolderGroups";
import { MY_WALLETS_QUERY_KEY } from "@/hooks/useWallets";
import type { BccApiError, MyWalletsResponse } from "@/lib/api/types";
import { getMyWallets } from "@/lib/api/wallets-endpoints";
import { COMMUNITY_NOT_SET_UP, REMOVED_BY_MODERATOR } from "@/lib/copy/community-join";
import { needsWalletFirst } from "@/lib/wallet/needs-wallet-first";

export interface NftListJoin {
  /** Reading the wallets or running the server's check; the button takes no press meanwhile. */
  pending: boolean;
  /** Why it didn't join, and the way on when there is one. */
  refusal: { text: string; connectHref: Route | null } | null;
  join: () => void;
}

export function useNftListJoin({
  groupId,
  pagePath,
  chainSlug,
  humanizeError,
  onJoined,
  onError,
}: {
  groupId: number;
  /** The collection's page, without query or hash. */
  pagePath: string;
  /** The collection's chain, or null when the list doesn't carry it. */
  chainSlug: string | null;
  /** The list's own words for every other failure, keyed on the code (§γ). */
  humanizeError: (err: BccApiError) => string;
  onJoined: () => void;
  onError?: (err: BccApiError) => void;
}): NftListJoin {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [reading, setReading] = useState(false);
  const mutation = useJoinHolderGroupMutation({
    onSuccess: onJoined,
    ...(onError !== undefined ? { onError } : {}),
  });

  async function readWallets(): Promise<MyWalletsResponse["items"] | undefined> {
    try {
      const answer = await queryClient.fetchQuery({
        queryKey: MY_WALLETS_QUERY_KEY,
        queryFn: ({ signal }) => getMyWallets(signal),
        staleTime: 30_000,
      });
      return answer.items;
    } catch {
      return undefined;
    }
  }

  async function start() {
    mutation.reset();
    // Without a chain the wallets can't answer anything, so they aren't read.
    if (chainSlug !== null) {
      setReading(true);
      const wallets = await readWallets();
      setReading(false);
      if (needsWalletFirst(chainSlug, wallets)) {
        router.push(joinBoxHref(pagePath));
        return;
      }
    }
    mutation.mutate(groupId);
  }

  const pending = reading || mutation.isPending;
  return {
    pending,
    refusal: !pending && mutation.error !== null ? refusalOf(mutation.error, pagePath, humanizeError) : null,
    join: () => void start(),
  };
}

function refusalOf(
  err: BccApiError,
  pagePath: string,
  humanizeError: (err: BccApiError) => string,
): NonNullable<NftListJoin["refusal"]> {
  switch (joinRefusal(err)) {
    case "not_found":
      return { text: notFoundCopy(err), connectHref: joinBoxHref(pagePath, { anotherWallet: true }) };
    case "removed":
      return { text: REMOVED_BY_MODERATOR, connectHref: null };
    case "not_set_up":
      return { text: COMMUNITY_NOT_SET_UP, connectHref: null };
    case "check_failed":
      return { text: CHECK_FAILED, connectHref: null };
    case "other":
      return { text: humanizeError(err), connectHref: null };
  }
}
