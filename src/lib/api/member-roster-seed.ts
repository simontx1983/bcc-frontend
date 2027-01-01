/**
 * member-roster-seed — a page's backers list for a signed-in member, from
 * the copy visitors share.
 *
 * The copy is read without a token, so it never holds anything of a
 * member's. It may stand in for the member's own read only when it is
 * provably the same list:
 *
 *   - the server says it is `complete`: nobody was left out, so there is
 *     nothing a member could see and a visitor could not. A backend from
 *     before the field sends none, which counts as "no";
 *   - it agrees with the member's own vouch and back on the page, which the
 *     card (read for this member, just now) carries. One given or taken back
 *     since the copy was made shows at once this way.
 *
 * Anything else gives no seed, and the browser reads the list as always.
 */

import { getAttestationRosterAnonSeed, PROFILE_ROSTER_PARAMS } from "@/lib/api/attestations-endpoints";
import { SEED_DEADLINE_MS, withinDeadline, type AnonSeed } from "@/lib/api/anon-seed";
import type { AttestationRosterResponse, AttestationTargetKind, ViewerAttestation } from "@/lib/api/types";

/** Whether the visitors' copy is the list this member would get. */
export function visitorRosterFitsMember(
  roster: AttestationRosterResponse,
  memberId: number,
  own: ViewerAttestation | undefined,
): boolean {
  if (roster.complete !== true || !own || !Number.isSafeInteger(memberId) || memberId <= 0) return false;
  const inCopy = roster.items
    .filter((item) => item.revoked_at === null && item.attestor.id === memberId)
    .map((item) => item.id);
  const mine = [own.vouch, own.stand_behind].flatMap((given) => (given ? [given.id] : []));
  return inCopy.length === mine.length && mine.every((id) => inCopy.includes(id));
}

/**
 * The seed, or `undefined` when the copy doesn't fit, the read failed or it
 * ran past its deadline. Never rejects, so a page can hand the promise down
 * without waiting for it.
 */
export function memberRosterSeed(
  target: { kind: AttestationTargetKind; id: number },
  member: { id: number; own: ViewerAttestation | undefined },
  revalidate: number,
): Promise<AnonSeed<AttestationRosterResponse> | undefined> {
  return withinDeadline(async () => {
    const seed = await getAttestationRosterAnonSeed(target.kind, target.id, PROFILE_ROSTER_PARAMS, revalidate);
    return visitorRosterFitsMember(seed.data, member.id, member.own) ? seed : undefined;
  }, SEED_DEADLINE_MS);
}
