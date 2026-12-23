/**
 * Typed wrapper for `GET /bcc/v1/me/validator-pages` (contract §4) —
 * the operator dashboard's only data source.
 *
 * Returns every validator page the signed-in member holds a VERIFIED
 * operator claim on, across every chain, followed (contract v1.NEXT) by
 * the pages they help manage as an active administrator or representative.
 * One account can hold as many as it can prove: the claims table's only
 * uniqueness is `(user_id, entity_type, entity_id)`, so nothing caps a
 * member at one validator page and this client must never assume otherwise.
 *
 * Server-component callers pass `token` (the NextAuth session bearer);
 * the server-safe `bccFetch` (not `bccFetchAsClient`) is the right
 * primitive for server-side rendering. As with `me-reliability-endpoints`,
 * we deliberately ship NO React Query hook: the dashboard is a server
 * component, so client re-fetching would add races with no UX benefit.
 *
 * Response types are declared locally rather than in the shared
 * `types.ts` — the established alternative convention (see
 * account-endpoints, auth-endpoints, endorse-endpoints).
 */

import { bccFetch, bccFetchAsClient } from "@/lib/api/client";

/** Chain identity for one claimed page. Values may be null when the
 *  validator row's chain row is absent. */
export interface MeValidatorPageChain {
  slug: string | null;
  name: string | null;
  /** `cosmos` | `evm` | `solana` | `polkadot` as the backend reports it. */
  type: string | null;
}

export interface MeValidatorPageValidator {
  id: number;
  moniker: string | null;
  operator_address: string;
}

/** `owner`: the member's own verified operator claim. `team_member`: a page
 *  they help manage. A row from an older server has no `relationship`, and
 *  is an owner row. */
export type MeValidatorPageRelationship = "owner" | "team_member";

/**
 * The validator's public figures, from the same builder as the card's
 * `onchain_signals`. `uptime_30d` and `commission_rate` are 0..1 RATIOS
 * (0.9873 is 98.73 %), never percents. Each figure is null when unknown.
 * `status` is the projected status: `"unknown"` while the chain has stopped
 * answering, and then the rank and delegator count are null. No stake and no
 * fetched date are sent.
 */
export interface MeValidatorPageSignals {
  status: string;
  uptime_30d: number | null;
  commission_rate: number | null;
  voting_power_rank: number | null;
  delegator_count: number | null;
  jailed_count: number | null;
}

/** Counts only, never a member identity. `pending` is null for a
 *  representative, who cannot see pending invites on the team screen. */
export interface MeValidatorPageTeamCounts {
  active: number;
  pending: number | null;
}

export interface MeValidatorPageRow {
  /**
   * The member's own claim on this row. `"operator"` on an owner row; on a
   * team row it is the member's team role. ⛔ Never label a row from this
   * field: use `relationship`.
   */
  claim_role: string;
  /** `"verified"` on an owner row, `"active"` on a team row. */
  claim_status: string;
  /**
   * v1.NEXT, optional so the frontend can deploy before or after the server.
   * Absent means an older server, which only sends owner rows.
   */
  relationship?: MeValidatorPageRelationship;
  /** v1.NEXT. The member's role on a `team_member` row; null on an owner row. */
  team_role?: "administrator" | "representative" | null;
  /**
   * The public page. **null** means the claim is held but the page is
   * missing — rendered as a discrepancy rather than dropped.
   */
  page_id: number | null;
  /**
   * `wp_posts.post_name`, frozen at mint. ⚠ Never rebuild this from the
   * current moniker; monikers drift and the slug does not follow.
   */
  page_slug: string | null;
  chain: MeValidatorPageChain;
  validator: MeValidatorPageValidator;
  /**
   * ⚠⚠ NOT A MEMBERSHIP CLAIM. The last status a provider reported for
   * this validator. It cannot establish whether the validator is in its
   * chain's current active set:
   *
   *   - it freezes for a row the index fetch stops returning;
   *   - `"inactive"` does NOT mean "absent from the fetch" — the Solana
   *     fetcher merges `current` and `delinquent` into one list and
   *     labels the delinquent ones `inactive`, so there it means PRESENT;
   *   - enrichment and the wallet-link path can write it at a time
   *     unrelated to any fetch.
   *
   * ⛔ Do not render an "in the active set" / "not in the current set"
   * badge from this field. Contract §4 says the same.
   */
  chain_reported_status: string;
  /** v1.NEXT. Absent means "no figures", not zero. */
  signals?: MeValidatorPageSignals;
  /** v1.NEXT. Null (or absent) means no figures, not zero. */
  team?: MeValidatorPageTeamCounts | null;
}

export interface MeValidatorPagesResponse {
  items: MeValidatorPageRow[];
  /** Length of `items`, not a database-wide count. Read is capped at 100. */
  total: number;
}

/**
 * Fetch the signed-in member's claimed validator pages.
 *
 * Anonymous callers get `bcc_unauthorized` 401 from the backend; the
 * page redirects to the login flow before reaching here.
 */
export function getMeValidatorPages(
  token: string | null,
  signal?: AbortSignal,
): Promise<MeValidatorPagesResponse> {
  return bccFetch<MeValidatorPagesResponse>("me/validator-pages", {
    method: "GET",
    token,
    ...(signal !== undefined ? { signal } : {}),
  });
}

/**
 * The same route from the browser, for the one client-side question the
 * nav asks: does this member hold any claim? Not a second dashboard: the
 * page itself still renders on the server.
 */
export function getMeValidatorPagesAsClient(signal?: AbortSignal): Promise<MeValidatorPagesResponse> {
  return bccFetchAsClient<MeValidatorPagesResponse>("me/validator-pages", { method: "GET", signal });
}
