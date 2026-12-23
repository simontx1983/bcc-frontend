"use client";

/**
 * SignedOutProfileActions — what a visitor who is not signed in gets in
 * place of a member's Vouch / Back / Report cluster.
 *
 * Signed out, every one of those three is locked for the same reason and
 * has the same remedy, so three disabled buttons each explained by its own
 * "Sign in to…" line read as a form nobody can submit (credibility audit
 * 2026-12-03, #4; still so on the second pass, 2026-12-08, #7). The way
 * forward is signing in, so the control does that and comes back here,
 * the F-321 / M-gr4 shape the Hall and community controls already use
 * (`HallMembershipControls`, `GroupMembershipStrip`).
 *
 * One enabled primary link, VOUCH leading because it is the page's most
 * likely visitor action (`AttestationActionCluster`), and one line saying
 * what signing in unlocks, so a visitor who came to report knows where
 * that lives. The signed-in cluster is untouched: a member who is not yet
 * eligible still sees each button locked with the server's own unlock
 * hint, because there the reasons differ per button.
 */

import Link from "next/link";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useSignInLink } from "@/lib/auth/sign-in-link";

// "members", not "operators": an operator is only the runner of a claimed
// page (owner ruling P10, docs/ai/DECISIONS.md); this is a member's page.
export const SIGNED_OUT_PROFILE_ACTIONS_LINE = "Members can vouch for, back and report other members.";

export function SignedOutProfileActions({ handle }: { handle: string }) {
  // The fallback is this profile: the link renders the same on the server,
  // and the click re-reads the live address (query included).
  const signIn = useSignInLink(`/u/${encodeURIComponent(handle)}`);

  return (
    // `contents`: the link is a button of the header's row, and the line goes
    // under the row with the other notes (DetailLayout, HEADER_ACTIONS).
    <div className="contents" data-testid="signed-out-profile-actions">
      <Link href={signIn.href} onClick={signIn.onClick} className={BUTTON_ROLE.primary}>
        SIGN IN TO VOUCH
      </Link>
      <p className="bcc-mono text-[11px] leading-snug tracking-[0.06em] text-bcc-text-secondary">
        {SIGNED_OUT_PROFILE_ACTIONS_LINE}
      </p>
    </div>
  );
}
