"use client";

/**
 * §V1.5 — React Query hooks for linked-wallet management.
 *
 * `useMyWallets` is session-scoped. With `recheckEmailOnReturn`, coming
 * back to the tab reads it again for as long as the account has no recovery
 * email, so one confirmed elsewhere (the link in the email opens its own
 * tab) is seen at once.
 *
 * `useUnlinkWallet` invalidates on success — also bumps the user
 * view-model query so any wallet badge on the profile header refreshes.
 */

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { MY_PAGES_QUERY_KEY } from "@/hooks/my-pages-query-key";
import { linkWallet } from "@/lib/api/auth-endpoints";
import { getMyWallets, unlinkWallet } from "@/lib/api/wallets-endpoints";
import { updateSessionBearer } from "@/lib/auth/session-update";
import type {
  BccApiError,
  LinkWalletResponse,
  MyWalletsResponse,
  UnlinkWalletResponse,
} from "@/lib/api/types";
import type { WalletChainType } from "@/lib/wallet/chain-catalog";
import { runLinkFlow } from "@/lib/wallet/linkFlow";

export const MY_WALLETS_QUERY_KEY = ["me", "wallets"] as const;

/** Args for {@link useLinkWalletMutation} — the chain to connect + link. */
export interface LinkWalletVars {
  chainSlug: string;
  chainType: WalletChainType;
}

export function useMyWallets(
  enabled: boolean = true,
  { recheckEmailOnReturn = false }: { recheckEmailOnReturn?: boolean } = {},
) {
  return useQuery<MyWalletsResponse, BccApiError>({
    queryKey: MY_WALLETS_QUERY_KEY,
    queryFn: ({ signal }) => getMyWallets(signal),
    staleTime: 30_000,
    enabled,
    // "always": the answer may be seconds old, and is the one in doubt.
    refetchOnWindowFocus: (query) =>
      recheckEmailOnReturn && query.state.data?.recovery?.has_recovery_email === false
        ? "always"
        : false,
  });
}

/**
 * Connect → sign → link a wallet, all in one mutation. Wraps the shared
 * {@link runLinkFlow} (wallet popup + signature) followed by the
 * `POST /auth/wallet-link` call, then invalidates the linked-wallets query
 * and the user view-model (profile wallet badges) — mirroring what
 * WalletsSection does on a successful link. Errors (provider/user-cancel OR
 * server BccApiError) propagate raw; callers humanize via `humanizeLinkError`.
 */
export function useLinkWalletMutation(
  options: Omit<
    UseMutationOptions<LinkWalletResponse, Error, LinkWalletVars>,
    "mutationFn" | "onSuccess"
  > & {
    onSuccess?: (data: LinkWalletResponse, vars: LinkWalletVars) => void;
  } = {},
) {
  const queryClient = useQueryClient();
  const { onSuccess: callerOnSuccess, ...rest } = options;

  return useMutation<LinkWalletResponse, Error, LinkWalletVars>({
    mutationFn: async ({ chainSlug, chainType }) => {
      const linked = await runLinkFlow(chainSlug, chainType);
      return linkWallet({
        wallet_address: linked.address,
        signature:      linked.signature,
        wallet_type:    linked.walletType,
        extra:          linked.extra,
      });
    },
    onSuccess: (data, vars) => {
      void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      // The user view-model holds wallet badges; refresh them too.
      // useUser keys on ["user", handle]; ["users", …] is the per-profile
      // panel namespace (activity, groups, …), kept so those refresh too.
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      void queryClient.invalidateQueries({ queryKey: ["users"] });
      callerOnSuccess?.(data, vars);
    },
    ...rest,
  });
}

/**
 * An unlink's result plus whether the replacement bearer it returned
 * reached the session: true stored, false the write failed, null when no
 * token came back (removed:false, or an older backend).
 */
export type UnlinkWalletOutcome = UnlinkWalletResponse & { sessionRestored: boolean | null };

export function useUnlinkWallet(
  options: Omit<
    UseMutationOptions<UnlinkWalletOutcome, BccApiError, number>,
    "mutationFn" | "onSuccess"
  > & {
    onSuccess?: (data: UnlinkWalletOutcome, walletId: number) => void;
  } = {},
) {
  const queryClient = useQueryClient();
  const { onSuccess: callerOnSuccess, ...rest } = options;

  return useMutation<UnlinkWalletOutcome, BccApiError, number>({
    mutationFn: async (walletId) => {
      const data = await unlinkWallet(walletId);
      // A true removal returns a replacement bearer (bcc-trust #398). With
      // `bcc_unlink_revokes_sessions` ON the old one is already revoked, so
      // store it BEFORE anything refetches; the pending-bearer seam
      // (lib/auth/current-bearer) covers requests already in flight. A
      // failed session write is not fatal while the switch is OFF; with it
      // ON the next request's 401 ends the session as it would anyway.
      if (
        data.removed &&
        typeof data.token === "string" &&
        data.token !== "" &&
        typeof data.expires_in === "number"
      ) {
        const sessionRestored = await updateSessionBearer({
          token: data.token,
          expiresIn: data.expires_in,
        });
        return { ...data, sessionRestored };
      }
      return { ...data, sessionRestored: null };
    },
    onSuccess: (data, walletId) => {
      void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      // Also invalidate the user view-model — wallet count + verified
      // badges live there too. useUser keys on ["user", handle];
      // ["users", …] is the per-profile panel namespace, kept as well.
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      void queryClient.invalidateQueries({ queryKey: ["users"] });
      // The server ended the claims that rested on this wallet.
      void queryClient.invalidateQueries({ queryKey: MY_PAGES_QUERY_KEY });
      callerOnSuccess?.(data, walletId);
    },
    ...rest,
  });
}
