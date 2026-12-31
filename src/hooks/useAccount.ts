"use client";

/**
 * §V2 Phase 2.5 — React Query mutations for /me/account.
 *
 *   - useMyAccountEmail            — the member's own address (read)
 *   - useChangeAccountEmail        — stages a change; sends a code
 *   - useVerifyAccountEmailChange  — applies it; swaps the bearer
 *   - useChangeAccountPassword
 *   - useDeleteAccount
 *
 * Tier D additions (§4.23):
 *   - useAccountActivity   — paginated audit timeline read
 *   - useLogoutEverywhere  — destructive token-version bump + signOut
 *
 * No cached resource here for the changes — each is a one-shot,
 * side-effecting call. After deleteAccount() succeeds, the caller ends
 * this browser's own sign-in (DeleteAccountCard).
 */

import {
  currentViewerEpoch,
  endSession,
  isStaleEpoch,
  PENDING_NOTICE_TTL_MS,
  setPendingAuthNotice,
} from "@/lib/auth/session-boundary";
import { updateSessionBearer } from "@/lib/auth/session-update";
import { reRegisterCurrentPushSubscription } from "@/lib/push/re-register";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { MY_WALLETS_QUERY_KEY } from "@/hooks/useWallets";
import { resendVerification, verifyEmail } from "@/lib/api/auth-endpoints";
import {
  deleteAccount,
  getMyAccountActivity,
  getMyAccountEmail,
  logoutEverywhere,
  patchAccountEmail,
  patchAccountPassword,
  verifyAccountEmailChange,
  type DeleteAccountBody,
  type DeleteAccountResponse,
  type PatchAccountEmailBody,
  type PatchAccountEmailResponse,
  type PatchAccountPasswordBody,
  type PatchAccountPasswordResponse,
} from "@/lib/api/account-endpoints";
import type {
  AccountActivityResponse,
  BccApiError,
  LogoutEverywhereResponse,
  MyAccountEmail,
  VerifyAccountEmailChangeResponse,
} from "@/lib/api/types";

export const ACCOUNT_ACTIVITY_QUERY_KEY_ROOT = ["me", "account-activity"] as const;

export const ACCOUNT_EMAIL_QUERY_KEY = ["me", "account-email"] as const;

/** Coming back to the tab reads the address again, at most this often. */
const ACCOUNT_EMAIL_REREAD_MS = 60_000;

/**
 * The signed-in member's own address, for Settings → Account only. Private:
 * `gcTime: 0` forgets it as soon as that page is left. An address confirmed
 * in another tab shows on the way back; a failing server is asked no more
 * often than a working one.
 */
export function useMyAccountEmail() {
  return useQuery<MyAccountEmail, BccApiError>({
    queryKey: ACCOUNT_EMAIL_QUERY_KEY,
    queryFn: ({ signal }) => getMyAccountEmail(signal),
    staleTime: ACCOUNT_EMAIL_REREAD_MS,
    gcTime: 0,
    refetchOnWindowFocus: ({ state }) =>
      Date.now() - Math.max(state.dataUpdatedAt, state.errorUpdatedAt) >= ACCOUNT_EMAIL_REREAD_MS
        ? "always"
        : false,
  });
}

/**
 * What the member's address needs: "unconfirmed" while the "Confirm your
 * email" card is on the page (it shows on this same answer), "none" when the
 * server says there is no address, null otherwise. This never asks for the
 * address: it looks at what the Account section already read, and never hands
 * the address on.
 */
export function useOwnEmailState(): "unconfirmed" | "none" | null {
  const { data } = useQuery<MyAccountEmail, BccApiError, "unconfirmed" | "none" | null>({
    queryKey: ACCOUNT_EMAIL_QUERY_KEY,
    queryFn: ({ signal }) => getMyAccountEmail(signal),
    enabled: false,
    gcTime: 0,
    select: ({ email, email_confirmed }) =>
      email === null ? "none" : email_confirmed === false && email !== "" ? "unconfirmed" : null,
  });
  return data ?? null;
}

export function useChangeAccountEmail(
  options: Omit<
    UseMutationOptions<PatchAccountEmailResponse, BccApiError | Error, PatchAccountEmailBody>,
    "mutationFn"
  > = {},
) {
  return useMutation<PatchAccountEmailResponse, BccApiError | Error, PatchAccountEmailBody>({
    mutationFn: (body) => patchAccountEmail(body),
    // `variables` carry the plaintext current_password; see the same
    // setting on useChangeAccountPassword. The card also resets the
    // mutation once it settles.
    gcTime: 0,
    ...options,
  });
}

/**
 * Outcome of confirming an email change. Same two-fact split as
 * {@link ChangePasswordOutcome}: once the verify call resolves the address
 * HAS changed and every earlier bearer is revoked; `sessionRestored` says
 * only whether the replacement bearer landed in the NextAuth session.
 */
export interface ChangeEmailOutcome {
  emailChanged: true;
  /** The newly applied address, as the server reported it. */
  email: string;
  sessionRestored: boolean;
}

/**
 * Invalidated after a confirmed email change — the same pair the
 * recovery-email verify refreshes (useRecoveryEmail), because a change
 * away from a wallet-only placeholder flips `recovery.has_recovery_email`
 * on the wallets read, and the user view-models carry email-derived
 * badges. The address itself is written into its own read first, so the
 * form shows the new one even when reading it again fails.
 */
// ["user"] is the per-handle profile read (useUser); ["users"] alone missed it.
const EMAIL_CHANGE_INVALIDATES = [
  ACCOUNT_EMAIL_QUERY_KEY,
  MY_WALLETS_QUERY_KEY,
  ["users"],
  ["user"],
] as const;

export function useVerifyAccountEmailChange(
  options: Omit<
    UseMutationOptions<ChangeEmailOutcome, BccApiError | Error, string>,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient();
  return useMutation<ChangeEmailOutcome, BccApiError | Error, string>({
    mutationFn: async (code) => {
      const epoch = currentViewerEpoch();
      const res: VerifyAccountEmailChangeResponse = await verifyAccountEmailChange({ code });

      // Past this line the email HAS changed and the held bearer is dead.
      // The replacement goes through the same seam the password change
      // uses — never a second session writer.
      const sessionRestored = await updateSessionBearer({
        token: res.token,
        expiresIn: res.expires_in,
      });

      // AFTER the session write, so the refetches these trigger carry the
      // replacement bearer rather than the revoked one. Not awaited: a
      // slow refetch must not hold the confirmation open.
      // The address is kept only while the page still belongs to its member.
      if (!isStaleEpoch(epoch)) {
        queryClient.setQueryData<MyAccountEmail>(ACCOUNT_EMAIL_QUERY_KEY, {
          email: res.email,
          email_confirmed: true,
        });
      }
      for (const queryKey of EMAIL_CHANGE_INVALIDATES) {
        void queryClient.invalidateQueries({ queryKey });
      }

      return { emailChanged: true, email: res.email, sessionRestored };
    },
    gcTime: 0,
    ...options,
  });
}

/**
 * Sends the 6-digit code that confirms the account's own address
 * (POST /auth/resend-verification). The route answers ok whether or not it
 * mailed anything, so a success only means "asked", never "delivered".
 */
export function useSendEmailConfirmCode(
  options: Omit<UseMutationOptions<void, BccApiError | Error, string>, "mutationFn"> = {},
) {
  return useMutation<void, BccApiError | Error, string>({
    mutationFn: (email) => resendVerification(email),
    gcTime: 0,
    ...options,
  });
}

/** Outcome of confirming the account's own address. */
export interface ConfirmOwnEmailOutcome {
  /** The replacement bearer landed in the NextAuth session. */
  sessionRestored: boolean;
}

/**
 * Confirms the account's own address with the code (POST /auth/verify-email).
 *
 * Success revokes EVERY earlier bearer and returns a replacement, so it is
 * swapped in through the same seam the email and password changes use
 * (updateSessionBearer) — this device stays signed in, every other device is
 * asked to sign in again. The address read and the wallets read both say
 * whether the email is confirmed; they are refetched AFTER the session write
 * so the refetches carry the new bearer. Not awaited: a slow refetch must not
 * hold the confirmation open.
 */
export function useConfirmOwnEmail(
  options: Omit<
    UseMutationOptions<ConfirmOwnEmailOutcome, BccApiError | Error, { email: string; code: string }>,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient();
  return useMutation<ConfirmOwnEmailOutcome, BccApiError | Error, { email: string; code: string }>({
    mutationFn: async (input) => {
      const res = await verifyEmail(input);
      const sessionRestored = await updateSessionBearer({
        token: res.token,
        expiresIn: res.expires_in,
      });
      void queryClient.invalidateQueries({ queryKey: ACCOUNT_EMAIL_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      return { sessionRestored };
    },
    gcTime: 0,
    ...options,
  });
}

/**
 * Outcome of a password change. TWO independent facts, deliberately not
 * collapsed into one:
 *
 *   passwordChanged  — the server accepted it. Once true it is permanent;
 *                      the old password no longer works, whatever else
 *                      happens afterwards.
 *   sessionRestored  — the replacement bearer landed in the NextAuth
 *                      session, so the viewer stays signed in.
 *
 * Reporting the second as if it implied the first (or vice versa) is the
 * defect being fixed: the UI used to say "Saved" and then start 401-ing.
 */
export interface ChangePasswordOutcome {
  passwordChanged: true;
  sessionRestored: boolean;
}

export function useChangeAccountPassword(
  options: Omit<
    UseMutationOptions<ChangePasswordOutcome, BccApiError | Error, PatchAccountPasswordBody>,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient();
  return useMutation<ChangePasswordOutcome, BccApiError | Error, PatchAccountPasswordBody>({
    mutationFn: async (body) => {
      const res: PatchAccountPasswordResponse = await patchAccountPassword(body);

      // Past this line the password HAS changed. A failure from here on
      // must never be surfaced as "the change failed", because retrying
      // with the old current_password would now be rejected and the
      // viewer would conclude something worse had gone wrong.

      // Park the explanation HERE, on the fact, not in onSuccess after the
      // session write. Every outstanding bearer is revoked as of the line
      // above, so from this instant any authed request carries a dead
      // token — and the badges query polls on a timer and refetches on
      // window focus. Its 401 refreshes a revoked token, gets "rejected",
      // and ends the session with the GENERIC slug. Parking after the
      // three session-write round trips left that whole window able to
      // announce a definitely-changed password as "your session ended".
      // Idempotent.
      //
      // Parked WITH A DEADLINE, which is what makes the withdrawal below
      // safe to narrow. The confirm cannot always tell whether its write
      // landed, so "restored" can be wrong — and withdrawing on a wrong
      // "restored" meant the teardown seconds later said "your session
      // ended", after which a viewer may try their OLD password and
      // conclude the change failed. The notice now outlives an ambiguous
      // outcome for `PENDING_NOTICE_TTL_MS`, long enough to label the
      // teardown a dead bearer causes (next authed read; badges poll
      // 30–60s while visible) and short enough that an unrelated sign-out
      // later is not blamed on the password change.
      setPendingAuthNotice("password-changed", PENDING_NOTICE_TTL_MS);

      const sessionRestored = await updateSessionBearer({
        token: res.token,
        expiresIn: res.expires_in,
      });

      // NOT withdrawn on success any more, and that is the fix.
      //
      // `sessionRestored === true` includes the case where a DIFFERENT
      // bearer was found and only the echo licensed accepting it — which
      // is precisely the outcome that can be wrong (session-update's
      // residual A). Withdrawing there threw away the explanation seconds
      // before the dead bearer tore the session down, leaving the viewer
      // with a generic "your session ended" after changing their password,
      // and no reason to believe the change had worked.
      //
      // The deadline above retires the notice instead. Nothing here has to
      // guess whether the write landed, and the accepted cost is narrow: a
      // deliberate sign-out within PENDING_NOTICE_TTL_MS of a password
      // change carries "use your new password", which is true and
      // actionable even though a plain sign-out notice would have done.
      // A more specific reason — a suspension, say — still wins outright;
      // `landingUrl` lets a parked slug outrank only the generic slug.

      // The server deleted every push subscription with the password
      // change, this device's included. Put this device's back, but only
      // when the new bearer reached the session (otherwise the request
      // would carry a revoked token). Best-effort and not awaited: it
      // never prompts, never throws, and cannot change this outcome.
      if (sessionRestored) {
        void reRegisterCurrentPushSubscription();
        // F-253: a wallet-only member who just set a FIRST password now has
        // `recovery.has_password: true`. Refresh it, or the email / delete
        // forms keep offering the wallet path and the server refuses it.
        void queryClient.invalidateQueries({ queryKey: MY_WALLETS_QUERY_KEY });
      }

      return { passwordChanged: true, sessionRestored };
    },
    // `mutate()` stores its `variables` on the Mutation in the
    // MutationCache, so BOTH plaintext passwords stay reachable from
    // `queryClient.getMutationCache()` for as long as an observer is
    // subscribed — on the success path, the whole time the settings page
    // is mounted. gcTime 0 lets them go as soon as nothing is observing.
    gcTime: 0,
    ...options,
  });
}

export function useDeleteAccount(
  options: Omit<
    UseMutationOptions<DeleteAccountResponse, BccApiError | Error, DeleteAccountBody>,
    "mutationFn"
  > = {},
) {
  return useMutation<DeleteAccountResponse, BccApiError | Error, DeleteAccountBody>({
    mutationFn: async (body) => {
      const res = await deleteAccount(body);
      // Parked on the server's yes and nowhere else: another request that was
      // refused meanwhile may already be ending the sign-in, with the general
      // sentence. Never before the yes, or a sign-in that ends for another
      // reason would announce a deletion that didn't happen.
      setPendingAuthNotice("account-deleted", PENDING_NOTICE_TTL_MS);
      return res;
    },
    ...options,
  });
}

/**
 * GET /me/account-activity — paginated audit timeline.
 *
 * `staleTime: 0` because this surface is the user's safety net for
 * verifying email alerts against in-app state — they may refresh
 * specifically to check a just-arrived warning. `placeholderData`
 * (the v5 `keepPreviousData` shape) keeps the previous page visible
 * during the "OLDER →" transition so the timeline doesn't flicker.
 */
export function useAccountActivity(page: number = 1, perPage: number = 20) {
  return useQuery<AccountActivityResponse, BccApiError>({
    queryKey: [...ACCOUNT_ACTIVITY_QUERY_KEY_ROOT, page, perPage],
    queryFn: () => getMyAccountActivity(page, perPage),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}

/**
 * POST /auth/logout-everywhere — destructive credential mutation.
 *
 * The server-side handler audit-logs + emails + revokes BEFORE the
 * response is sent, so by the time we resolve here the bearer is
 * already dead. We force a NextAuth signOut to clear the local
 * session and hard-redirect to `/` (matches the avatar-menu /
 * MobileMenuSheet logout idiom). The signOut() also navigates, so
 * any caller-side "you signed out" toast must be transient or
 * preserved via the redirect query string.
 */
export function useLogoutEverywhere() {
  return useMutation<LogoutEverywhereResponse, BccApiError | Error, void>({
    mutationFn: () => logoutEverywhere(),
    onSuccess: () => {
      // Through the boundary: "sign out everywhere" is exactly the case
      // where leaving this device's cached private data behind would be
      // worst, and the bearer is already dead server-side.
      void endSession("user");
    },
  });
}
