"use client";

/**
 * NftJoinBox — joining an NFT collection's community from its page: one
 * sentence, one button, for wherever the member stands.
 *
 *   signed out            → SIGN IN TO JOIN, and back here
 *   no wallet on the chain → CONNECT WALLET & JOIN
 *   a wallet is linked     → JOIN (checks the wallets already linked)
 *   the NFT isn't in them  → CONNECT ANOTHER WALLET, and what stays open
 *   the check failed       → TRY AGAIN
 *   a moderator's removal  → the sentence alone: no wallet changes that
 *   not fully set up       → the sentence alone: nobody can join yet
 *
 * The join runs the live ownership check on the server, so nothing here says
 * "member" before the refreshed page does. The strip owns the mutation
 * (GroupMembershipStrip: refresh, focus) and passes it in.
 */

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import {
  ANOTHER_WALLET_PARAM,
  CHECK_FAILED,
  joinRefusal,
  notFoundCopy,
  ownToJoin,
} from "@/components/groups/nft-join";
import { useGatedJoin, type GatedJoinMutation } from "@/components/groups/useGatedJoin";
import { BUTTON_ROLE, buttonRoleClass, type ButtonRole } from "@/components/ui/button-roles";
import { OpenInWalletApp } from "@/components/wallet/OpenInWalletApp";
import type { GroupDetailResponse } from "@/lib/api/types";
import { useSignInLink } from "@/lib/auth/sign-in-link";
import { COMMUNITY_NOT_SET_UP, REMOVED_BY_MODERATOR } from "@/lib/copy/community-join";
import { walletInstallUrl } from "@/lib/wallet/dispatch";
import { humanizeLinkError } from "@/lib/wallet/linkFlow";

export function NftSignInToJoin({ group }: { group: GroupDetailResponse }) {
  const signIn = useSignInLink();
  return (
    <JoinStep text={`${ownToJoin(group.collection_stats)} Sign in first.`}>
      <Link href={signIn.href} onClick={signIn.onClick} className={`${BUTTON_ROLE.primary} w-full`}>
        SIGN IN TO JOIN
      </Link>
    </JoinStep>
  );
}

/** A sentence with nothing to press, e.g. after a moderator's removal. */
export function NftJoinNote({ text }: { text: string }) {
  return <JoinStep text={text} />;
}

interface Step {
  text: string;
  /** The text answers a press, so it is announced. */
  answers?: boolean;
  /** A second, smaller line under the button. */
  below?: string;
  button: { label: string; role: ButtonRole; press: () => void } | null;
}

export function NftJoinBox({
  group,
  join,
  humanizeJoinError,
}: {
  group: GroupDetailResponse;
  join: GatedJoinMutation;
  humanizeJoinError: (err: unknown) => string;
}) {
  const gated = useGatedJoin(group, join, { keepAnswerWhileConnecting: true });
  const { link, chain, busy } = gated;
  const stats = group.collection_stats;
  // From a card whose check found nothing (joinBoxHref): that check isn't
  // repeated here, so both ways on are offered.
  const wantsAnotherWallet = useSearchParams().get(ANOTHER_WALLET_PARAM) === "another";

  const refusal = join.error !== null ? joinRefusal(join.error) : null;
  const connectAnother = { label: "CONNECT ANOTHER WALLET", role: "secondary", press: gated.connectAndJoin } as const;
  const checkLinked = { label: "JOIN", role: "primary", press: gated.checkAndJoin } as const;

  let step: Step;
  if (join.isPending) {
    step = { text: "This can take a few seconds.", button: { ...checkLinked, label: "CHECKING YOUR WALLETS…" } };
  } else if (refusal === "removed") {
    step = { text: REMOVED_BY_MODERATOR, answers: true, button: null };
  } else if (refusal === "not_set_up") {
    step = { text: COMMUNITY_NOT_SET_UP, answers: true, button: null };
  } else if (join.error !== null && refusal === "not_found") {
    step = {
      text: notFoundCopy(join.error, chain !== undefined),
      answers: true,
      below: "You can still read about the collection and its public posts here.",
      button: chain !== undefined ? connectAnother : checkLinked,
    };
  } else if (refusal === "check_failed") {
    step = { text: CHECK_FAILED, answers: true, button: { ...checkLinked, label: "TRY AGAIN" } };
  } else if (gated.needsWallet && chain !== undefined) {
    step = {
      text: `${ownToJoin(stats)} Connect your ${chain.label} wallet and we’ll check it.`,
      button: { label: "CONNECT WALLET & JOIN", role: "primary", press: gated.connectAndJoin },
    };
  } else {
    step = { text: `${ownToJoin(stats)} We check the wallets you linked.`, button: checkLinked };
  }
  if (link.isPending && step.button !== null) {
    step = { ...step, button: { ...step.button, label: "WAITING FOR WALLET…" } };
  }

  // Every other refusal (rate limit, suspension, a change underneath) and a
  // wallet that didn't connect: said under the button, which stays.
  const problem = busy
    ? null
    : link.error !== null
      ? humanizeLinkError(link.error)
      : refusal === "other"
        ? humanizeJoinError(join.error)
        : null;

  return (
    <JoinStep text={step.text} answers={step.answers ?? false} below={step.below}>
      {step.button !== null && (
        // One button through every step, so focus stays on it. aria-disabled
        // while busy, not disabled: the browser blurs a disabled button.
        <button
          type="button"
          onClick={() => {
            if (!busy) step.button?.press();
          }}
          aria-disabled={busy}
          aria-busy={busy}
          className={`${buttonRoleClass(step.button.role, busy)} w-full`}
        >
          {step.button.label}
        </button>
      )}
      {/* It stays while the wallet is open and after a refusal that keeps the
          step, for the same reason: whoever pressed it has the focus on it. */}
      {wantsAnotherWallet && (refusal === null || refusal === "other") && !gated.needsWallet && chain !== undefined && (
        <button
          type="button"
          onClick={() => {
            if (!busy) connectAnother.press();
          }}
          aria-disabled={busy}
          aria-busy={busy}
          className={`${buttonRoleClass(connectAnother.role, busy)} mt-2 w-full`}
        >
          {connectAnother.label}
        </button>
      )}
      {problem !== null && (
        <p role="alert" className="bcc-mono mt-2 text-[12px] text-bcc-text-error">
          {problem}
        </p>
      )}
      {/* On a phone "not installed" is a dead end: offer the wallet app's own browser. */}
      {chain !== undefined && link.error !== null && walletInstallUrl(link.error) !== null && (
        <OpenInWalletApp chainType={chain.chainType} />
      )}
    </JoinStep>
  );
}

/** The box's shape: a sentence, the button under it at full width, a line below. */
function JoinStep({
  text,
  answers = false,
  below,
  children,
}: {
  text: string;
  answers?: boolean;
  below?: string | undefined;
  children?: ReactNode;
}) {
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const hasButton = children !== undefined;
  // An answer that takes the pressed button away (e.g. a removal) would drop
  // focus to the page; the sentence takes it.
  useEffect(() => {
    if (!answers || document.activeElement !== document.body) return;
    textRef.current?.focus();
  }, [answers, text]);
  return (
    <div className="md:w-[20rem]">
      <p
        ref={textRef}
        tabIndex={-1}
        role={answers ? "alert" : undefined}
        className="font-serif text-[15px] leading-normal text-bcc-text"
      >
        {text}
      </p>
      {hasButton && <div className="mt-3">{children}</div>}
      {below !== undefined && (
        <p className="mt-3 font-serif text-[14px] leading-normal text-bcc-text-secondary">{below}</p>
      )}
    </div>
  );
}
