"use client";

/**
 * §V2 — React Query hooks for the recovery-email flow (wallet-only
 * accounts attaching a real, deliverable email).
 *
 * Two-step, mirroring the wallet-link mutation shape in useWallets.ts:
 *
 *   useRequestRecoveryEmail — signs with the linked, verified wallet the
 *     member picked ({@link signWithLinkedWallet}: wallet popup → that
 *     account → authed nonce → signature), then POSTs the signed proof +
 *     email. On success the server has emailed a 6-digit OTP; the UI
 *     advances to step 2.
 *
 *   useVerifyRecoveryEmail — confirms the OTP. On success it invalidates
 *     the linked-wallets query (so the recovery banner clears) and the
 *     user view-model (so any profile recovery/verified badge refreshes).
 *
 * Errors propagate raw (provider/user-cancel OR server BccApiError); the
 * form words them (`humanizeRecoveryError`, `humanizeRecoveryVerifyError`).
 * One exception: {@link sayIfOwnEmailExists}.
 */

import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { ACCOUNT_EMAIL_QUERY_KEY } from "@/hooks/useAccount";
import { MY_WALLETS_QUERY_KEY } from "@/hooks/useWallets";
import { updateSessionBearer } from "@/lib/auth/session-update";
import {
  requestRecoveryEmail,
  verifyRecoveryEmail,
} from "@/lib/api/account-endpoints";
import { isCode } from "@/lib/api/errors";
import {
  BccApiError,
  type RecoveryEmailRequestResponse,
  type VerifyRecoveryEmailResponse,
} from "@/lib/api/types";
import { getMyWallets } from "@/lib/api/wallets-endpoints";
import type { WalletChainType } from "@/lib/wallet/chain-catalog";
import { signWithLinkedWallet } from "@/lib/wallet/confirmFlow";

/**
 * Rethrow a refusal, saying so when the member's OWN account has an email.
 *
 * The server answers `bcc_conflict` both for that and for an address
 * another account has; only the message differs, and it may not be read.
 * So the account itself is asked again, straight from the server (this
 * tab's copy is what is out of date). Same way as `linkOrConfirmOwnWallet`.
 * If that read fails, the refusal stays as it was.
 */
async function sayIfOwnEmailExists(err: unknown): Promise<never> {
  if (isCode(err, "bcc_conflict")) {
    const mine = await getMyWallets().catch(() => null);
    if (mine?.recovery?.has_recovery_email === true) {
      throw new BccApiError(
        "bcc_recovery_email_exists",
        "This account already has an email address.",
        409,
        null,
      );
    }
  }
  throw err;
}

/** Args for {@link useRequestRecoveryEmail}. */
export interface RequestRecoveryEmailVars {
  /** The linked + verified wallet the member picked: it has to sign. */
  chainSlug: string;
  chainType: WalletChainType;
  address: string;
  /** The real recovery email to attach. */
  email: string;
}

/**
 * Connect → sign → submit the recovery email in one mutation. The wallet
 * proof is produced by the shared {@link signWithLinkedWallet}; we do NOT
 * write new signing code (§11). Errors propagate raw.
 */
export function useRequestRecoveryEmail(
  options: Omit<
    UseMutationOptions<
      RecoveryEmailRequestResponse,
      Error,
      RequestRecoveryEmailVars
    >,
    "mutationFn"
  > = {},
) {
  return useMutation<
    RecoveryEmailRequestResponse,
    Error,
    RequestRecoveryEmailVars
  >({
    mutationFn: async ({ chainSlug, chainType, address, email }) => {
      const proof = await signWithLinkedWallet({
        wallet_address: address,
        chain_slug:     chainSlug,
        chain_type:     chainType,
      });
      return requestRecoveryEmail({ ...proof, email }).catch(sayIfOwnEmailExists);
    },
    ...options,
  });
}

/**
 * Confirm the 6-digit OTP. On success invalidates the linked-wallets
 * query (clears the recovery banner) + the user view-model (profile
 * badges). Caller `onSuccess` still fires after the invalidations.
 */
/**
 * The confirm's result plus whether the replacement bearer reached the
 * session: true stored, false the write failed (the old bearer is
 * already revoked, so this device must sign in again), null when no
 * token came back (an older backend).
 */
export type VerifyRecoveryEmailOutcome = VerifyRecoveryEmailResponse & {
  sessionRestored: boolean | null;
};

export function useVerifyRecoveryEmail(
  options: Omit<
    UseMutationOptions<VerifyRecoveryEmailOutcome, BccApiError, string>,
    "mutationFn" | "onSuccess"
  > & {
    onSuccess?: (data: VerifyRecoveryEmailOutcome, code: string) => void;
  } = {},
) {
  const queryClient = useQueryClient();
  const { onSuccess: callerOnSuccess, ...rest } = options;

  return useMutation<VerifyRecoveryEmailOutcome, BccApiError, string>({
    mutationFn: async (code) => {
      const data = await verifyRecoveryEmail({ code }).catch(sayIfOwnEmailExists);
      // The confirm revokes the old bearer and returns a replacement.
      // Store it BEFORE anything refetches (same order as the email-change
      // confirm); the pending-bearer seam covers in-flight requests.
      if (typeof data.token === "string" && data.token !== "" && typeof data.expires_in === "number") {
        const sessionRestored = await updateSessionBearer({
          token: data.token,
          expiresIn: data.expires_in,
        });
        return { ...data, sessionRestored };
      }
      return { ...data, sessionRestored: null };
    },
    onSuccess: (data, code) => {
      void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      // The account section on the same page asks for an email until this read
      // names one.
      void queryClient.invalidateQueries({ queryKey: ACCOUNT_EMAIL_QUERY_KEY });
      // useUser keys on ["user", handle]; ["users", …] is the per-profile
      // panel namespace, kept so those refresh too.
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      void queryClient.invalidateQueries({ queryKey: ["users"] });
      callerOnSuccess?.(data, code);
    },
    ...rest,
  });
}
