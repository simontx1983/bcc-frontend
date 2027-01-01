/**
 * Refusals of a join that no wallet and no second try changes. Every surface
 * that joins a gated community says them with these words.
 */

/** NFT and delegator communities: `reason_code: opt_out_active`, a removal or a ban. */
export const REMOVED_BY_MODERATOR = "A moderator removed you from this community.";

/**
 * `bcc_gate_not_configured`: the community isn't tied to its collection yet,
 * so the server can't check anybody. Its own message says staff were told;
 * nobody is, so this doesn't.
 */
export const COMMUNITY_NOT_SET_UP = "This community isn't fully set up yet, so nobody can join it right now.";
