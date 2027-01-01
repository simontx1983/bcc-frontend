/**
 * BCC API types — TypeScript counterparts of the bcc-trust REST contract.
 *
 * Single source of truth for the response envelope shape (§L5) plus
 * the per-endpoint payloads we already consume. New endpoints add
 * their payload type here as they land.
 *
 * Architectural rule: these types describe what the SERVER sends,
 * not what the UI wants. If a UI component needs a derived field,
 * we either ask the backend for it (correct path) or compute it in
 * a presentation hook (NEVER mutate trust_score / tier / rank locally).
 */

// ─────────────────────────────────────────────────────────────────────
// Envelope (§L5) — every BCC response has this shape.
// ─────────────────────────────────────────────────────────────────────

export interface ApiMeta {
  version: string;
  /**
   * The server's per-request correlation id (bcc-trust #377 / #383): the
   * same value as the X-Request-Id header. Present on success envelopes
   * and on reshaped error envelopes. Optional for responses from servers
   * that predate it.
   */
  request_id?: string;
  /** kind → resolved post.ID for §D5 reactions. Absent on error responses. */
  reaction_types?: Record<string, number>;
}

export interface ApiSuccess<T> {
  data: T;
  _meta: ApiMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    status: number;
    /**
     * Optional structured context for the error. Per the §3.3.12
     * contract, `bcc_invalid_mention_target` carries `{user_id}` and
     * `bcc_too_many_mentions` carries `{max}`. Absent on errors that
     * don't surface structured payloads. Future error codes MUST
     * document the keys they place here.
     */
    data?: Record<string, unknown>;
  };
  _meta: ApiMeta;
}

/** Thrown by the client wrapper on any non-2xx envelope. */
export class BccApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly responseBody: ApiErrorBody | null;
  public readonly data: Record<string, unknown> | null;
  /**
   * Server correlation id (the `X-Request-Id` response header) for tying this
   * frontend error back to the backend logs / _meta.request_id. Null when the
   * response carried no header (e.g. a network failure before any response).
   */
  public readonly requestId: string | null;

  constructor(
    code: string,
    message: string,
    status: number,
    body: ApiErrorBody | null,
    requestId: string | null = null
  ) {
    super(message);
    this.name = "BccApiError";
    this.code = code;
    this.status = status;
    this.responseBody = body;
    this.requestId = requestId;
    this.data =
      body !== null && typeof body.error.data === "object" && body.error.data !== null
        ? body.error.data
        : null;
  }
}

// ─────────────────────────────────────────────────────────────────────
// Auth + onboarding (Phase 2)
// ─────────────────────────────────────────────────────────────────────

/**
 * Response shape for /auth/signup and /auth/login. Both endpoints
 * always carry the identifying fields; the `?` form previously here
 * was misleading — `authorize()` and `signup()` both treat them as
 * required and would throw on absence.
 *
 * If /auth/token (refresh) ever gets a frontend consumer, give it its
 * own type without `user_id` / `handle`.
 */
/**
 * POST /auth/verify-email — the /auth/login shape plus
 * `linked_wallet_count` (bcc-trust #398): how many wallets the verified
 * account has linked. A count only. `0` can also mean the wallet read
 * failed, so a client never acts destructively on 0; it prompts "is
 * this wallet yours?" only when the count is > 0. Optional so an older
 * backend (no field) simply shows no prompt.
 */
export interface VerifyEmailResponse extends AuthTokenResponse {
  linked_wallet_count?: number;
}

export interface AuthTokenResponse {
  user_id: number;
  handle: string;
  token: string;
  /** Seconds until exp from now. JwtToken::TTL_SECONDS = 604800 (7 days) for V1. */
  expires_in: number;
  token_type: "Bearer";
  /**
   * §I1 chrome signal — whether the viewer holds "Member in Good Standing"
   * status. Resolved fresh at login server-side from the reputation tier;
   * carried through the NextAuth JWT until the next login. Drives the
   * SiteFooter contextual stamp.
   *
   * Bounded-staleness V1 posture: if a user falls out of good standing
   * mid-session, the chrome stamp persists until next login (or until the
   * BCC JWT expires + the session re-authenticates).
   */
  in_good_standing: boolean;
  /**
   * Whether the user passes the admin routes' own capability check.
   * DISPLAY ONLY: it shows or hides the avatar menu's Admin group, and
   * the server re-checks every admin request. Optional: a backend from
   * before the field sends nothing, which reads as "hide".
   */
  can_moderate?: boolean;
  /**
   * Contract v1.136 (F-305): the member is suspended and signed in
   * READ-ONLY. DISPLAY ONLY: it shows the suspension notice (F-582); the
   * server refuses every write. Optional: absent means "unknown".
   */
  suspended?: boolean;
}

export interface HandleUpdateResponse {
  handle: string;
  /** ISO 8601 UTC. Null when the rename was a no-op (current === new). */
  next_change_at: string | null;
}

/**
 * §B4 wizard step 1 — the home-chain picker. Five at launch; the
 * server's allowlist is broader (mirrors HallsService::CHAIN_KEYWORDS)
 * so a settings-page change can hand the user one of the wider set
 * without a backend revision.
 */
export type HomeChain =
  | "cosmos"
  | "osmosis"
  | "injective"
  | "ethereum"
  | "solana";

export interface OnboardingCompleteRequest {
  /** Omitted = wizard step 1 was skipped; server stores nothing. */
  home_chain?: HomeChain;
}

export interface OnboardingCompleteResponse {
  completed: true;
  /** Echoed back so the client can confirm what the server stored. */
  home_chain: HomeChain | null;
  /**
   * The member's account state (Rank redesign Phase 5). A just-onboarded
   * user is a New Member (`new_member`, rank_label null) — Apprentice is
   * EARNED via the §5.2 readiness path, never granted by finishing the
   * wizard. Optional: old backends omit it (C8 — absence means "no
   * information", never "new member").
   */
  member_state?: MemberState;
  /**
   * Pre-rendered rank label (§E2 — e.g. "Apprentice", "Journeyman").
   * Null for New Members since the Phase 5 cutover (old backends sent a
   * plain string). Null/empty → don't render the line.
   */
  rank_label: string | null;
}

export interface OnboardingStatus {
  onboarded: boolean;
}

/**
 * GET/POST /me/tours-seen — the durable, cross-device half of the tour
 * "seen" store (the other half is localStorage; the effective set is
 * their union). `seen` is an append-only list of tour ids the viewer has
 * finished or skipped. Optional on the FE because the backend endpoint
 * ships after the frontend — until then the client degrades to
 * localStorage-only (see useToursSeen).
 */
export interface ToursSeenResponse {
  seen: string[];
}

// ─────────────────────────────────────────────────────────────────────
// Cards (§L5 polymorphic view-model)
// ─────────────────────────────────────────────────────────────────────

export type CardKind = "validator" | "project" | "creator" | "member" | "community";
/**
 * The five-band trust axis.
 *
 * The top band is `elite`, labelled "Elite": bcc-trust's
 * `ReputationTierMap::TIER_LABEL`, an owner decision ("Proven" was
 * considered and rejected; glossary §6). A frontend-only `proven` key
 * once sat here for a rename the server never shipped; it is gone. Show
 * the server's `reputation_tier_label` wherever the payload carries one.
 */
export type ReputationTier =
  | "elite"
  | "trusted"
  | "neutral"
  | "caution"
  | "risky";
// CardTier RETIRED (contract v1.57). The collectible-rarity vocabulary is
// gone; every tier surface speaks ReputationTier. See ReputationTierMap.php
// for the full rationale — the short version is that `risky` had no rarity
// slot, so the most safety-relevant state in the system rendered as nothing.

export type CardStatFormat =
  | "score"
  | "percent"
  | "currency_usd"
  | "currency_native"
  | "count"
  | "duration"
  | "text";

export interface CardStat {
  key: string;
  label: string;
  /** Pre-formatted display string. Renderers MUST use this verbatim (§A2). */
  value: string;
  /**
   * Underlying numeric — present for `score`, `percent`, `currency_usd`,
   * `currency_native`, `count`, `duration`. Used for sparklines, charts,
   * and tooltip exact-value displays. Display path is always `value`.
   */
  raw?: number;
  format: CardStatFormat;
}

/**
 * §2.9 background_kind — the strategy the frontend uses to color the
 * crest. `chain` resolves a chain color token; `tier` resolves a tier
 * color token; `solid` is a literal hex string in `background_value`.
 *
 * V1 emits only `tier` (member + entity cards share one vocabulary).
 * `chain` lights up alongside §K3 chain wiring in V1.5.
 */
export type CardCrestBackgroundKind = "chain" | "tier" | "solid";

export interface CardCrest {
  initials: string;
  monogram_color: string;
  background_kind: CardCrestBackgroundKind;
  /**
   * Slug or hex per `background_kind`:
   *   chain → chain slug ("cosmos", "osmosis", …)
   *   tier  → reputation_tier slug ("elite", "trusted", …)
   *   solid → "#rrggbb"
   */
  background_value: string;
  /**
   * Optional crest image (page avatar / member avatar). Null when no
   * avatar is set — the frontend falls back to the initials monogram
   * inside the hex. Page cards: PeepSoPagePhoto::get_page_avatar_url
   * first, then the post thumbnail. Member cards: get_avatar_url($userId).
   */
  image_url: string | null;
  /** F-187: the ipfs.io copy of an IPFS image, loaded if `image_url`
   *  fails; null otherwise. Optional only because a backend without
   *  F-187 omits it. Render through `FallbackImg`. */
  image_fallback_url?: string | null;
}

/**
 * Permission entry — the canonical {allowed, unlock_hint, reason_code}
 * shape returned by the server for every gated action. Consumers MUST
 * gate on `.allowed` — the entry itself is an object and is always
 * truthy in JS.
 */
export interface CardPermissionEntry {
  allowed: boolean;
  unlock_hint: string | null;
  reason_code: string | null;
}

/**
 * `can_review` can also be refused with `review_disputed` (the viewer's own
 * review there is disputed) or `review_wait` (they deleted a disputed one).
 * Only these two carry `next_action_at`: ISO 8601 UTC for the wait, else null.
 */
export interface ReviewPermissionEntry extends CardPermissionEntry {
  next_action_at?: string | null;
}

/**
 * A permission that also needs points earned on BCC. `points` are the
 * viewer's own, rounded down, and `minimum` is how many are needed. Both are
 * set for `points_required` and when allowed, otherwise null.
 */
export interface PointsPermissionEntry extends CardPermissionEntry {
  points: number | null;
  minimum: number | null;
}

export interface CardPermissions {
  can_review: ReviewPermissionEntry;
  /**
   * May the viewer give a `caution` review here? Only on ONE card (a page or
   * a profile). Null in every list, and missing on an older backend: not
   * asked, so behave as before. Read it with `readGate` (lib/points-gate).
   */
  can_review_caution?: PointsPermissionEntry | null;
  can_watch: CardPermissionEntry;
  /** §V1.5 — endorse this entity (page-cards only; member cards always denied). */
  can_endorse: CardPermissionEntry;
  can_post_as_entity: boolean;
  can_edit_bio: boolean;
  /**
   * Claimer-only gate for changing a page's image (validator/project/
   * creator). Granted to the verified claimer; `not_applicable` on member
   * cards (member self-avatars use /me/profile/avatar). Consumers gate on
   * `.allowed`. Backed by POST/DELETE /bcc/v1/pages/{id}/avatar.
   */
  can_edit_image: CardPermissionEntry;
  /**
   * bcc-trust page-data P1, page cards only: the page's Team management
   * entry, its links editor and its notification settings. The owner gets
   * `allowed: true`; everyone else `{allowed: false, unlock_hint: null}`
   * (hidden). No control reads these yet. Gate on `.allowed`; a refusal
   * with an `unlock_hint` is a lock to explain, never hide (§N7).
   */
  can_manage_team?: CardPermissionEntry;
  can_edit_links?: CardPermissionEntry;
  can_edit_notifications?: CardPermissionEntry;
  /**
   * §J.6 Trust Attestation Layer permission extensions. Optional on
   * the FE type during the Phase 1 backend rollout; backend ships
   * these gates in Week 2 of the Phase 1 plan. Per §N7 the
   * AttestationActionCluster hides each action when its permission
   * entry is absent, then surfaces it (enabled or disabled with
   * unlock_hint) once the gate ships. The sole negative action here is
   * `can_report`; vote-disputes are owner-only via `can_open_dispute`.
   */
  can_vouch?: CardPermissionEntry;
  can_stand_behind?: CardPermissionEntry;
  can_report?: CardPermissionEntry;
  /**
   * v1.136 (F-301), page cards only: may this viewer claim the page?
   * reason_code: suspended | signin_required | not_applicable, and since
   * F-515 not_claimable (checked first; its unlock_hint is the card's
   * claim_target.unclaimable_hint).
   */
  can_claim?: CardPermissionEntry;
  /**
   * §7 owner vote-dispute entry (DisputeCallout → OpenDisputeModal →
   * POST /disputes). For the page's owner, or the reviewed member on their
   * own card. When refused to them, `reason_code` is
   * `no_contestable_downvote` (no hint), `already_disputed`,
   * `dispute_limit_reached` (then `next_action_at`, ISO UTC, says when the
   * next one is possible), `reporter_limit_reached` or `unavailable`.
   * In a list of cards `allowed` only means the viewer owns the page.
   * This is the SOLE dispute gate (the dead can_dispute "attestation
   * cast" gate was retired). Optional during rollout; isAllowed()
   * treats absent as denied.
   */
  can_open_dispute?: CardPermissionEntry & { next_action_at?: string | null };
  /**
   * Validator-messaging gate — may the viewer open a DM about this
   * page? Additive/optional during the backend rollout, exactly like
   * `can_open_dispute`: consumers read it through `isAllowed()` /
   * `unlockHint()` / `reasonCode()` so an absent key degrades to
   * "action hidden".
   *
   * NOT the same field as `MemberPermissions.can_message` — that one
   * belongs to the /members profile block and carries the two-field
   * `MemberPermission` shape (no reason_code). This is the card
   * view-model's gate and carries the full `CardPermissionEntry`.
   *
   * `reason_code` values and their required UI treatment:
   *   - `null`                  → allowed; render the CTA
   *   - `auth_required`         → visible-disabled, "Sign in…" hint
   *   - `sender_chat_disabled`  → visible-disabled + server unlock_hint
   *   - `friends_only`          → hidden. Legacy: peepso-friends is
   *     removed, so the server no longer emits it. Still listed in
   *     the contract, so it is documented here rather than dropped.
   *   - `not_applicable`        → hidden
   *   - `self_action_blocked`   → hidden (viewer IS the operator)
   *   - `messaging_unavailable` → hidden. DELIBERATELY identical for
   *     "recipient has DMs off" and "mutually blocked". The payload is
   *     an info-leak shield; the frontend MUST NOT try to distinguish
   *     the two states or hint at which one applies.
   *   - `unavailable`           → hidden, no hint. The server couldn't
   *     check blocks right now (F-99), so the affordance is omitted
   *     entirely, never shown disabled. Sent with `unlock_hint: null`.
   *   - any other code          → hidden unless it carries a hint
   *     (this field is an open string, not a closed inventory).
   */
  can_message?: CardPermissionEntry;
}

/**
 * §4.4 member-card dossier block. Present (object) on `card_kind: "member"`
 * cards, `null` on validator/project/creator cards. Drives the BACK face
 * of a member CardFactory: the VERIFIED section, the ON THE FLOOR section,
 * the typed-role pills, the primary-hall chip, and the cold-start
 * "fresh account" fallback.
 *
 * The four sub-shapes are intentionally identical to the same-named
 * fields on `MemberSummary` (verifications / engagement /
 * owned_pages_by_type / primary_hall) — the backend hydrates them from
 * the same source so the relocated dossier renderer reads either type.
 */
export interface MemberDossier {
  verifications: MemberSummary["verifications"];
  engagement: MemberSummary["engagement"];
  owned_pages_by_type: MemberSummary["owned_pages_by_type"];
  primary_hall: MemberSummary["primary_hall"];
}

/**
 * Community-card dossier block. Present (object) on `card_kind:
 * "community"` cards, `null` on every other kind — mirrors the
 * `member_dossier` convention. Drives the community CardFactory front
 * strip (gate / verification labels), the JOIN cell of the community
 * action bar, and the BACK face (COLLECTION stats for NFT groups,
 * THE FLOOR facts for halls/plain groups).
 *
 * The sub-shapes are intentionally identical to the same-named fields
 * on `GroupDiscoveryItem` / `GroupDetailResponse` — the backend
 * hydrates them from the same `GroupsService` source.
 */
export interface CardCommunityDossier {
  type: GroupDiscoveryType;
  privacy: GroupDiscoveryPrivacy;
  member_count: number;
  verification: GroupVerification | null;
  chain_tag: string | null;
  trust_min: 25 | 50 | 75 | null;
  collection_stats: CollectionStats | null;
  /**
   * Topic Halls 2b (bcc-trust #908, contract §3.2.4): a Hall card's kind,
   * by the same rule as `HallItem.hall_kind` (GET /halls). `null` on every
   * other kind of community, and on a Hall whose kind is unknown. Optional:
   * absent on a backend before #908. The card's header word comes from
   * `kicker` (CHAIN HALL / TOPIC HALL / HALL), not from this field.
   */
  hall_kind?: HallKind | null;
  /** A topic Hall's display label, verbatim (e.g. "DeFi"); else `null`. Optional, as `hall_kind`. */
  topic_label?: string | null;
  /**
   * True when the current viewer is an active member of the group.
   * Always false for anonymous viewers. Drives the MEMBER ✓ state of
   * the community action bar and the pinned back-face member line.
   */
  viewer_is_member: boolean;
  /**
   * F-244 (bcc-trust #667, contract v1.NEXT §3.2.4) — the server's join
   * verdict for THIS viewer, computed by the same logic as the group page's
   * permissions (§4.7.5). Render the JOIN cell from these; never recompute
   * eligibility from `privacy` / `type` / `trust_min`. List-only
   * `can_join.reason_code` values: `verify_on_join` (holder group in a
   * list: allowed, and the join verifies the wallet) and `unavailable`
   * (membership unreadable: never offer Join). `suspended` (bcc-trust
   * #908, on every community card and §4.7.5): the viewer's account is
   * suspended, so every join door refuses it; an unknown suspension state
   * is `unavailable`. Optional for deploy skew;
   * `null` on a surface that has not adopted the verdict yet — treat both
   * as "ask the group page" (§3.2.4).
   */
  can_join?: CardPermissionEntry | null;
  can_request_join?: CardPermissionEntry | null;
  /** `null` for anonymous viewers and when the read failed. */
  viewer_membership_status?: GroupMembershipStatus | null;
}

export interface CardSocialProof {
  followed_by_in_network: number;
  vouched_by_in_network: number;
  held_by_in_network: number | null;
  /** Pre-rendered headline like "@simontx, @delegatordan +1 follow this". */
  headline: string | null;
}

/**
 * §N8 claim target — server-resolved (entity_type, entity_id, chain_slug)
 * triple needed by the frontend to drive the four-step claim modal.
 *
 * Null when the page is already claimed (no claim flow needed) or
 * when no on-chain entity backs the page (e.g., member or project
 * cards). Frontend uses this as the gate for rendering the Wanted
 * poster + Claim CTA on validator/creator profiles.
 */
export interface CardClaimTarget {
  entity_type: "validator" | "collection";
  entity_id: number;
  /** e.g. "cosmos", "osmosis", "ethereum". Drives the wallet picker. */
  chain_slug: string;
  /**
   * F-515 (contract v1.221), additive: whether BCC can prove an operator
   * on this validator's chain from the data it stores. Absent on an older
   * backend, which means "let the claim route decide".
   */
  claimable?: boolean;
  /** Why not, when `claimable` is false (operator_address_missing, …); else null. */
  unclaimable_reason_code?: string | null;
  /** Server copy for why not, naming the chain; rendered verbatim. Null when claimable. */
  unclaimable_hint?: string | null;
}

/**
 * Where a message about this page would actually go. Server-owned —
 * the frontend renders the decision, it does not compute it.
 *
 *   `queue`       → page is unclaimed; the message is parked for the
 *                   page's first verified operator.
 *   `operator`    → page is claimed; the message goes to a real
 *                   inbox. `operator` is non-null in THIS case only,
 *                   and only for a signed-in viewer.
 *   `unavailable` → messaging can't proceed. Deliberately collapses
 *                   two distinct server states into one payload —
 *                   render ONE generic line and never hint at which.
 *   `none`        → no messaging affordance on this surface at all.
 *
 * Why this block exists at all: `is_claimed` cannot distinguish a
 * never-claimed page from a previously-claimed one, so inferring claim
 * lifecycle client-side is structurally wrong. The frontend MUST branch
 * on `destination` and nothing else.
 */
export type CardMessagingDestination =
  | "queue"
  | "operator"
  | "unavailable"
  | "none";

/** The verified operator a message would reach: the handle, nothing else. */
export interface CardMessagingOperator {
  /** bcc_handle, no leading "@". */
  handle: string;
}

export interface CardMessaging {
  destination: CardMessagingDestination;
  /**
   * Non-null ONLY when `destination === "operator"` and the viewer is
   * signed in. Consumers must null-check rather than assume: a signed-out
   * card and every other destination carry no identity, on purpose.
   */
  operator: CardMessagingOperator | null;
}

/**
 * §K3 — one chain an operator runs on. Server returns a list of these
 * on `Card.chains` only when 2+ chains back the same page (the common
 * single-chain case is null). Drives <ChainTabs /> on the entity
 * profile.
 */
export interface CardChain {
  /** e.g. "cosmos", "osmosis". Stable identifier. */
  slug: string;
  /** Display label e.g. "Cosmos Hub", "Osmosis". */
  name: string;
  /**
   * Derived, non-identifying signal: the server holds a verified on-chain
   * operator identity for this chain.
   *
   * Replaced `operator_address` (2026-07-23). Validator rows are keyed to
   * a wallet link and the operator address is matched against the
   * claimant's verified wallet, so publishing it bound an on-chain
   * address to a named member — and the UI rendered it truncated, which
   * is a shortened wallet address by another name.
   * See docs/wallet-privacy-policy.md.
   */
  operator_verified: boolean;
}

/**
 * On-chain validator status reported by the chain (LCD/RPC). Mirrors
 * the values stored in bcc_onchain_validators.status — `unknown` is
 * surfaced when the indexer hasn't classified the row yet.
 */
export type ValidatorOnchainStatus = "active" | "inactive" | "jailed" | "unknown";

/**
 * §V1.6 validator-card on-chain signals block. All numeric fields use
 * the conventions:
 *   - `uptime_30d`, `commission_rate` — ratio in [0, 1], not percentage.
 *     A frontend formatter renders them as "99.7%" / "5.0%".
 *   - `total_stake`, `self_stake` — bigint preserved as STRING because
 *     Cosmos token denominations regularly exceed JS Number precision.
 *     The frontend formats with a chain-aware helper; never `parseFloat`.
 *   - `voting_power_rank` — 1-based; lower is "better."
 *   - `last_fetched_at` — ISO-8601 UTC; null on never-fetched rows.
 *
 * Any field except `status` may be null when the indexer hasn't filled
 * it yet (enrichment runs asynchronously after the initial bulk-upsert).
 */
export interface OnchainSignals {
  status: ValidatorOnchainStatus;
  /**
   * Contract §3.2 (v1.399), NEAR only: `status` is "inactive" although the
   * chain still lists the validator, because it did no work in this period.
   * False for every other reason and chain; absent from a server before it.
   */
  listed_without_work?: boolean;
  /**
   * A 0..1 ratio. On Cosmos it is the share of blocks signed, rounded down;
   * on NEAR, of expected blocks produced; null elsewhere.
   */
  uptime_30d: number | null;
  /**
   * Cosmos only: how many blocks `uptime_30d` was measured over and how many
   * were missed. Both null on every other chain. Optional only because a
   * server before them omits them.
   */
  uptime_window_blocks?: number | null;
  uptime_missed_blocks?: number | null;
  commission_rate: number | null;
  voting_power_rank: number | null;
  total_stake: string | null;
  self_stake: string | null;
  delegator_count: number | null;
  jailed_count: number | null;
  last_fetched_at: string | null;
  /**
   * Contract §3.2: the chain these figures belong to, on every validator card
   * (claimed pages and list cards too). On a page backed by several chains it
   * is the one they were read from. Null when the server has no slug for it;
   * absent from a backend before the field.
   */
  chain?: { slug: string; name: string } | null;
}

export interface ChainStopped {
  reason: "listed_as_shut_down" | "stopped_by_team";
  year: number | null;
}

/** One of an operator's own links. `label` is plain text as typed: draw it as text, don't decode it. */
export interface OperatorLink {
  label: string;
  url: string;
}

/** The limits the server checks when an operator's links are saved. */
export interface OperatorLinkLimits {
  /** How many links of their own. */
  max: number;
  label_max: number;
  url_max: number;
}

/** Stored text, entities and all: decode before showing, never as markup. */
export interface CardOperatorProfile {
  brand_name: string;
  bio: string;
  website_url: string;
  /** `youtube` is absent on a backend before the field. */
  socials: { x: string; discord: string; telegram: string; youtube?: string };
  /** In the operator's order, [] when there are none. Absent on a backend before the field. */
  links?: OperatorLink[];
  logo_url: string | null;
}

export interface Card {
  id: number;
  name: string;
  handle: string;
  /**
   * Contract §3.2: did a PERSON choose that `handle`, or did the indexer
   * generate it when it minted the page? `true` means generated.
   *
   * A minted validator page's slug is
   * `{moniker-slug}-{chain-slug}-{addr-tail-6}` (or
   * `{chain-slug}-validator-{addr-tail-6}` when the chain reports no
   * moniker). Nobody picked it.
   *
   * ⭐ SO: `name` IS THE IDENTITY, A MACHINE-MADE `handle` IS A URL. Where
   * both appear, do not present a `true` handle as a chosen name or an
   * `@`-style identity - `name` resyncs to the operator's current on-chain
   * moniker, while the handle is frozen at mint. Nothing in trust, ranking
   * or eligibility reads this.
   *
   * ⚠ It NEVER FLIPS, claiming included: the slug is frozen so an
   * already-shared `/v/{slug}` link survives a rebrand, and nothing on the
   * server renames a page. A `true` is permanent and safe to cache with the
   * rest of the card.
   *
   * ⚠⚠ TWO STATES, where `score_state` below has three - there is no
   * `null` here, and do not add one. The server reads this from the same
   * page record the card's kind, name and handle come from, so there is no
   * separate read that could fail on its own: if it could not be read,
   * there is no card.
   *
   * ⚠⚠ THE `?` IS PERMANENT, as `score_state`'s is. `member` and
   * `community` cards NEVER carry this key - they have no mint concept and
   * their handles are always chosen - and a backend predating the plugin
   * release omits it too. So do NOT make the field required after the
   * rollout: the type would then claim member and community cards carry a
   * key they never will.
   *
   * ⭐ But unlike `score_state`, `?? false` IS SAFE here. Absent means "not
   * machine-made" in every one of those cases, which is the same answer as
   * `false` - whereas `?? "unscored"` next door would invent a state the
   * server never sent. That is the whole difference between the two `?`s.
   *
   * ℹ Present on EVERY entity card, not only minted ones: the server does
   * not kind-gate it, so a project or creator card carries `false`. Gating
   * would have made "absent" mean two different things on an entity card.
   *
   * ℹ Read ONLY through `handleIsMachineMade` / `machineHandleChainLabel`
   * (components/cards/card-face-stats.ts): the card face, the entity page's
   * header and file rail, and the share image and title.
   */
  handle_is_machine_made?: boolean;
  card_kind: CardKind;
  /**
   * Structure A row 17: the card's cover photo, an absolute URL; null when
   * it has none (members: their profile cover; communities and pages:
   * their cover meta, never PeepSo's default). Absent on older backends.
   * The front face's portrait shows it in place of the halftone.
   */
  cover_photo_url?: string | null;
  /**
   * Short editorial bio for the back-face render — one paragraph, max
   * ~200 chars, server-truncated at word boundary with "…" suffix.
   * Empty string when the entity hasn't set a bio. Source per kind:
   *   - validator / project / creator → peepso-page post_excerpt
   *   - member → wp_users.description
   */
  bio: string;
  /**
   * What a validator's operator wrote about themselves (contract §3.2).
   * null on other kinds, on a page without one verified operator, and when
   * nothing is saved or the server is hiding it. Absent on older backends.
   */
  operator_profile?: CardOperatorProfile | null;
  trust_score: number;
  /**
   * Has anything ever MOVED `trust_score`? (contract v1.NEXT, §3.2)
   *
   * `"unscored"` — the server read ran and nothing has moved it yet.
   * `"scored"`   — something has.
   * `null`       — the read behind it could not be trusted.
   *
   * ⚠⚠ DO NOT DERIVE THIS FROM `trust_score === 50`. Fifty is the
   * neutral baseline and means at least three different things on the
   * server: nothing projected yet (the normal state of an indexer-created
   * page, which is seeded with no score row on purpose), a real score that
   * genuinely computed to the baseline, or a real score clamped to 50 for
   * an entity's first 60 days. Only the server knows which, so it answers
   * from whether a signal exists and the client renders the answer — the
   * same rule this file already states for the score and the tier:
   * "Frontend renders, never derives".
   *
   * ⚠ `null` is "we could not tell", NOT "no signals". Rendering
   * "Untested" for `null` would publish a fact nobody established; show
   * the score alone.
   *
   * ⚠ NOT the same word as `divergence_state`'s `"untested"`, which means
   * "≤ 2 active attestations" and is independent of this — a card can be
   * `well_regarded` there and `unscored` here at once. That is why the
   * value is `unscored` while the label a human reads is "Untested".
   *
   * ⚠⚠ THE `?` IS PERMANENT, NOT A ROLLOUT ARTEFACT. Two different
   * reasons make the key absent, and only one of them goes away:
   *
   *   - **`community` cards never send it, by design.** They carry no
   *     trust system — they emit `trust_score: 0` and no `score_state`
   *     key at all, exactly as they already emit a `null`
   *     `reputation_tier_label`. That does not change when the plugin
   *     release ships.
   *   - and, temporarily, a `member` or entity card built before the
   *     plugin release carrying the server half omits it too, like
   *     `reputation_score` below.
   *
   * ⚠ So do NOT tighten this to a required field in a later tidy-up: it
   * would type every community card wrongly.
   *
   * ⚠⚠ And in contract §3.2's own words: "a client must handle 'not
   * present' and not read its absence as `unscored`". That is the one a
   * `?? "unscored"` gets wrong — on a community card it would invent a
   * state the server never sent. Absent, `null` and `"unscored"` are THREE
   * different answers: no such state, could not tell, and nothing has moved
   * the score.
   *
   * ℹ Read through `scoreIsUnscored` (components/cards/card-face-stats.ts)
   * for ONE purpose: GOOD STANDING / UNDER REVIEW stays hidden while the
   * answer is `"unscored"`. Every kind prints the server's number and tier
   * whatever this says (Phillip, 2026-12-15).
   *
   * ℹ Card only. `MemberProfile` and `MemberSummary` also carry
   * `trust_score`, and the server does NOT yet emit `score_state` on
   * either — the profile hero is deliberately out of item 2's scope.
   */
  score_state?: "unscored" | "scored" | null;
  /**
   * §4.20 cosmetic rename of `trust_score`. Backend dual-emits during
   * the Phase 1 release cycle per §J.11. FE prefers `reputation_score`
   * when present; falls back to `trust_score`. Optional during the
   * Phase 1 backend rollout.
   */
  reputation_score?: number;
  /**
   * §J.3.2 asymmetric-display rule: positive-only public badge.
   * Absent (undefined / null) when the entity hasn't earned one.
   */
  reliability_standing?: ReliabilityStandingPublic | null;
  /**
   * §J.6 aggregate attestation counts. Optional during Phase 1
   * rollout; surfaces render empty-state copy when absent.
   */
  attestation_summary?: AttestationSummary;
  /**
   * §J.6 derived negative signals composing with the divergence_state
   * classification. Optional — backend ships when synthesis layer is
   * live.
   */
  negative_signals?: NegativeSignals;
  /**
   * §J.6 viewer-aware attestation relationship. Coexists with the
   * legacy `viewer_has_endorsed` boolean during the Phase 1
   * "endorse collapses into vouch" migration per §J.11.
   */
  viewer_attestation?: ViewerAttestation;
  reputation_tier: ReputationTier;
  /**
   * Null on `community` cards only — communities have no trust system, so
   * the trust fields are shape-stable placeholders and the strip renders
   * `kicker` instead. Every other card_kind always carries a real label.
   */
  reputation_tier_label: string | null;
  /**
   * Group-type kicker ("CHAIN HALL", "HOLDER GROUP", …; §3.2.4) — `community`
   * cards only.
   *
   * Until v1.57 this rode on `tier_label`, overloading a trust field to
   * carry a category word. It rendered fine, but it meant one field name
   * denoted two unrelated things depending on card_kind, and the rarity
   * retirement would have silently taken the kicker with it.
   */
  kicker?: string;
  rank_label: string | null;
  /**
   * Rank redesign Phase 5, the C8 disambiguator, as `MemberProfile.member_state`
   * has it: `new_member` → the card shows the NEW MEMBER chip (the same one
   * the profile page shows); `ranked` → the rank chip from `rank_label`.
   * Sent on every member card (contract §3.1, the server emits it from the
   * same member-state read as `rank_label`); optional only because entity
   * cards never carry it and an older backend omits it. ABSENT means "no
   * information": never read it as "new member", and never work "new member"
   * out of a null `rank_label`, which also means "no data".
   */
  member_state?: MemberState;
  is_in_good_standing: boolean;
  flags: string[];
  /** §N8 — true when an operator/creator has verified the page. */
  is_claimed: boolean;
  /**
   * §21.4 (v1.62) — present-and-true ONLY on member cards whose subject
   * is an actively listed mentor (opt-in AND live eligibility) at read
   * time. ABSENT otherwise — including on every card from a pre-Phase-7
   * backend — so treat `undefined` as "not a mentor", never re-derive.
   */
  is_mentor?: boolean;
  /** §N8 — non-null when the page is unclaimed AND a claim target resolves. */
  claim_target: CardClaimTarget | null;
  /**
   * §K3 — chains this operator runs on. Server returns the array only
   * when 2+ chains back the same page (one operator linked across
   * Cosmos + Osmosis + Injective, etc.). Null on single-chain pages
   * and on member cards. The frontend's <ChainTabs /> mounts only
   * when this is non-null.
   */
  chains: CardChain[] | null;
  /**
   * On-chain validator signals — status, uptime, commission, voting
   * rank, stake — sourced directly from the chain LCD/RPC and surfaced
   * on validator cards so unclaimed placeholders still tell the viewer
   * what the operator actually does on-chain. Null for non-validator
   * kinds and for validator pages with no resolvable on-chain row
   * (transient indexer state).
   *
   * Optional during the V1.6 backend rollout per the §A2/§L5 contract
   * conventions (mirrors `reputation_score?` / `attestation_summary?`).
   */
  onchain_signals?: OnchainSignals | null;

  /**
   * v1.294, SINGLE validator card only: the validator's network. For a
   * stopped network it is named even where the chain record is gone. Absent
   * on list reads and on an older backend.
   */
  chain?: { slug: string; name: string } | null;

  /**
   * v1.NEXT (stopped networks): the validator's network has stopped for
   * good, so no chain figure is current. SINGLE validator card only;
   * `null` on a running network. Optional: absent on list reads and on an
   * older backend.
   */
  chain_stopped?: ChainStopped | null;
  /**
   * v1.294, SINGLE validator and project cards only: whether a search engine
   * may index the page. Only an exact `false` is an instruction; `null` (the
   * server's read failed) and an absent key (list reads, older backend) say
   * nothing.
   */
  indexable?: boolean | null;
  /**
   * §D2 — true when the current viewer has already cast a review on
   * this page. Drives ReviewCallout's "WRITE A REVIEW" → "REMOVE
   * YOUR REVIEW" CTA swap. Always false for anonymous viewers.
   * v1.49: REAL on member cards too (a vote on the member's
   * self-page) — the old "always false on member cards" rule is
   * retired.
   */
  viewer_has_reviewed: boolean;
  /**
   * The viewer's own review here is disputed: deleting it ends the dispute.
   * On the card of one page or member only, never in a list. Absent means it
   * isn't known (an older server, or a failed read), not "no".
   */
  viewer_review_disputed?: boolean;
  /**
   * v1.49 — member cards only (absent on other kinds): the member's
   * self-page id, i.e. the page their reviews live on. This is the
   * `:id` passed to DELETE /me/reviews/:id to remove the viewer's
   * review of this member. The client never derives ID_BASE itself
   * (§L5). Optional during the v1.49 backend rollout.
   */
  review_target_id?: number;
  /**
   * §V1.5 — true when the current viewer has already vouched for this
   * page. AttestationActionCluster falls back on it when
   * `viewer_attestation` is absent. Always false for anonymous viewers and for member cards.
   */
  viewer_has_endorsed: boolean;
  /**
   * §V1.5 — server-rendered tooltip copy for when can_endorse.allowed
   * is false. Null when allowed. Mirrors the can_endorse.unlock_hint
   * value. Nothing reads it since the second Vouch button went.
   */
  endorse_unlock_hint: string | null;
  crest: CardCrest;
  stats: CardStat[];
  /**
   * §4.4 member dossier — populated (object) on `card_kind: "member"`
   * cards, `null` on validator/project/creator cards. Always present.
   * Drives the member CardFactory back face (VERIFIED / ON THE FLOOR
   * sections, typed-role pills, primary-local chip, cold-start fallback).
   */
  member_dossier: MemberDossier | null;
  /**
   * Community dossier — populated (object) on `card_kind: "community"`
   * cards, `null` on every other kind. Always present on the wire —
   * mirrors the `member_dossier` declaration style. Drives the
   * community CardFactory front signals strip, JOIN action bar, and
   * COLLECTION / THE FLOOR back face.
   */
  community_dossier: CardCommunityDossier | null;
  permissions: CardPermissions;
  /**
   * Server-owned messaging destination for this page. Optional during
   * the backend rollout (same convention as `onchain_signals?` /
   * `attestation_summary?`); absent is treated exactly like
   * `destination: "none"` — no messaging affordance renders.
   */
  messaging?: CardMessaging;
  social_proof: CardSocialProof | null;
  links: {
    self: string;
    watching?: string;
    review?: string;
  };
  /**
   * §3.2.5 server-authoritative endpoint hints for gated card mutations.
   * V1 frontend hardcodes URLs; V1.5 will switch to reading these so URL
   * changes don't require frontend deploys. Optional during the
   * transition.
   */
  actions?: Record<string, CardAction>;
  /**
   * The validator page's delegator group (one per page). Absent on
   * non-validator cards. Every value is the server's: `can_create` and
   * `can_edit_min_stake` are never recomputed here, and
   * `unavailable_reason` / `min_stake_display` render verbatim (§A2).
   */
  delegator_group?: DelegatorGroupBlock | null;
  /**
   * §4.32 validator announcements. **Presence of this block is the
   * feature gate** — no client flag, no environment variable.
   *
   * Absent on every backend shipping today (the feature is bcc-trust
   * A2/A3/A5, unstarted), so the Announcements section, the composer and the
   * detail route all render nothing. That is the designed state, not a
   * degraded one: same additive-optional convention as `messaging?` /
   * `onchain_signals?`, and the reason this slice is safe to ship ahead
   * of its backend.
   */
  announcements?: AnnouncementsBlock | null;
  /**
   * The validator page's everyday-post stream. Presence is the gate for
   * reading `GET /pages/:id/feed`, same convention as `announcements`:
   * absent on non-validator cards and on a backend that predates it, in
   * which case nothing fetches. `can_post` is the server's answer for THIS
   * viewer and is the only thing that mounts the page composer.
   */
  page_stream?: { can_post: boolean } | null;
  /**
   * PR C1: the verified owner's public verification label. Absent on every
   * backend before bcc-trust's page-data P1, and then no badge renders.
   */
  owner_verification?: PublicOwnerVerification | null;
  /**
   * PR C1 (bcc-trust page-data P1): the viewer's role on this page, from
   * the server's fail-closed role read. Until team members exist it's only
   * "owner" or null. Display context only: every control is gated by its
   * own permission entry, never by this.
   */
  viewer_page_role?: "owner" | "administrator" | "representative" | null;
  /**
   * F-255 (contract v1.NEXT, §3.2) — is the viewer watching this, and the
   * handle to unwatch it with (`DELETE /me/watching/:follow_id?source=`).
   * THE source of truth for every watch button: never derive it from a
   * page of `GET /me/watching` (there is no cap on watches, so any page is
   * partial). `null` = the server could not tell (read failed); render an
   * unknown state, not "Watch". `false` / `null` for anonymous viewers and
   * on one's own card. Optional for deploy skew; absent → unknown.
   */
  viewer_is_watching?: boolean | null;
  viewer_watch?: ViewerWatch | null;
}

/** The one validator a delegator group verifies against. */
export interface DelegatorGroupValidator {
  id: number;
  /** Moniker, falling back to the page title server-side. */
  name: string;
  chain_slug: string;
  chain_name: string;
}

/** A delegator group as the page card and the create/edit routes describe it. */
export interface DelegatorGroup {
  id: number;
  slug: string;
  /** Server-built route to the group. Rendered verbatim. */
  url: string;
  /** Raw decimal, for prefilling the edit field. Never for display. */
  min_stake: string;
  /** "1 ATOM" / "2.5 OSMO". Null when it can't be formatted. */
  min_stake_display: string | null;
  validator: DelegatorGroupValidator | null;
}

/** A supported validator bound to the page, for the create form. */
export interface DelegatorGroupOption {
  validator_id: number;
  /** Moniker, falling back to the page title server-side. Optional because an
   *  older cached card can lack it. */
  name?: string;
  chain_slug: string;
  chain_name: string;
  native_token: string | null;
}

/** `Card.delegator_group`. */
export interface DelegatorGroupBlock {
  group: DelegatorGroup | null;
  /** Current operator AND a supported option AND no group yet. */
  can_create: boolean;
  /** Current operator AND a group exists. */
  can_edit_min_stake: boolean;
  options: DelegatorGroupOption[];
  /** Server copy explaining an unsupported chain. Null when supported. */
  unavailable_reason: string | null;
}

/** POST /pages/:id/delegator-group request body. */
export interface CreateDelegatorGroupRequest {
  validator_id: number;
  /** Plain positive decimal, as text so no precision is lost on the way. */
  min_stake: string;
}

/** PATCH /pages/:id/delegator-group request body. */
export interface UpdateDelegatorGroupRequest {
  min_stake: string;
}

/** POST (201) and PATCH (200) /pages/:id/delegator-group success. */
export interface DelegatorGroupResponse {
  group: DelegatorGroup;
}

/**
 * §3.2.5 HATEOAS hint — one entry in `Card.actions`. Permission to
 * invoke is in `Card.permissions.<key>`; presence here does NOT imply
 * the viewer is allowed.
 */
export interface CardAction {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  href: string;
  body?: Record<string, unknown>;
  idempotent: boolean;
  requires_auth: boolean;
}

// ─────────────────────────────────────────────────────────────────────
// Onboarding suggestions
// ─────────────────────────────────────────────────────────────────────

/** A suggestions bucket, as `OnboardingSuggestionsBias.applied_to` names it. */
export type OnboardingSuggestionsBucket = "validators" | "projects" | "creators";

/**
 * F-439 — what a `?chain=` request actually changed. `applied_to` names a
 * bucket only when the chain really re-ranked it: it is `[]` when no
 * validator on that chain made the cut, or when discovery is on its
 * fallback path and cannot filter by chain. Label from this, never from
 * the chain the client asked for.
 */
export interface OnboardingSuggestionsBias {
  chain: string;
  applied_to: OnboardingSuggestionsBucket[];
}

export interface OnboardingSuggestions {
  validators: Card[];
  projects: Card[];
  creators: Card[];
  /**
   * F-439 — `null` when no chain was asked for. ABSENT on backends that
   * predate the chain bias: those ignore `?chain=` entirely, so an absent
   * key means the chips cannot change the suggestions.
   */
  bias?: OnboardingSuggestionsBias | null;
}

// ─────────────────────────────────────────────────────────────────────
// Feed (§F1–§F3, §N6) — cursor-paginated, scope-tabbed
// ─────────────────────────────────────────────────────────────────────

/**
 * Feed scope per §N6 — the three tabs the Floor exposes for logged-in
 * users. Anonymous visitors get the implicit `hot` feed instead.
 *
 *  - for_you   default. F1 ranking applied across content from cards
 *              the viewer follows + high-trust entities + recency
 *  - following strict-time-ordered posts from cards the viewer follows
 *              (excludes signals — those have their own tab)
 *  - signals   on-chain events only, time-ordered
 *  - groups    posts of every group and Hall the viewer is an active member of
 */
export type FeedScope = "for_you" | "following" | "signals" | "groups";

/**
 * Author block on every feed item. Loose — backend may expand this
 * over time and the frontend tolerates extra fields.
 */
export interface FeedAuthor {
  user_id: number;
  /**
   * The author's user id (the v1.5 polymorphic author block ships `id`;
   * `user_id` is retained for back-compat). Target of the byline Vouch
   * toggle — `target_id` for the `user_profile` attestation.
   */
  id?: number;
  handle: string;
  display_name?: string;
  avatar_url?: string;
  rank_label?: string | null;
  /**
   * REQUIRED as of v1.57. This was optional, and that was the bug: RankChip
   * fell back to the retired `card_tier` when it was absent, and since
   * `risky` had no card_tier the dot silently rendered neutral grey. A
   * risky author was indistinguishable from a neutral one on every feed
   * surface. AuthorBadgeResolver now always emits it.
   */
  reputation_tier: ReputationTier;
  /**
   * Pre-rendered tier label ("Neutral", "Trusted", "Elite"...).
   * Server-owned per §A2; the frontend never templates from the slug.
   * Resolved via ReputationTierMap so feed/comment/notification surfaces
   * share one source of truth with the canonical /users/:handle payload.
   */
  reputation_tier_label: string;

  /**
   * §N8 operator badge — true when the author holds a verified
   * operator/creator claim on any entity and (v1.371) shows the pages
   * they run (`show_operator_on_profile`). Drives the OPERATOR chip
   * next to the author name in feed cards. Server-resolved per §A2.
   */
  is_operator?: boolean;
  /**
   * Authed-only — the viewer's own vouch/stand_behind state on THIS
   * author's self-page, behind the byline Vouch toggle (vouch is author
   * credibility, not a post reaction). Omitted for anonymous viewers.
   */
  viewer_attestation?: ViewerAttestation;
  /**
   * Authed-only — whether the viewer may vouch for this author
   * (`{allowed, unlock_hint}`). Self/below-Neutral come back
   * `allowed=false`. Omitted for anonymous viewers.
   */
  can_vouch?: AuthorVouchPermission;
  /**
   * Author's numeric trust score (0–100 integer, same scale as
   * `MemberProfile.trust_score`). Contract pending — optional so every
   * surface degrades to the tier word alone when it is absent.
   */
  trust_score?: number | undefined;
}

/**
 * Trust-grammar reaction kinds — §D5. Coordinate any change with backend
 * ReactionGrammarMap::TRUST_KINDS (= [solid]). `solid` is the ONLY trust
 * reaction. `vouch` and `stand_behind` are NOT post reactions — they're
 * AttestationKinds cast via the person/entity attestation flow (the
 * byline Vouch toggle + §J profile actions; see AttestationKind below),
 * a separate system that moves trust scores.
 */
export type TrustReactionKind = "solid";

/**
 * Social-grammar reaction kinds — v1.5 curated subset (👍 ❤️ 😂 😮 🔥).
 * Coordinate any change with backend ReactionGrammarMap::SOCIAL_KINDS.
 */
export type SocialReactionKind = "like" | "love" | "haha" | "wow" | "fire";

/**
 * Union of every kind any grammar exposes. Used wherever a reaction
 * kind appears at the wire boundary (request body, response payload,
 * optimistic cache updates) — the per-grammar narrowing happens at
 * the rail layer (ReactionRail branches on `kind_grammar`).
 */
export type ReactionKind = TrustReactionKind | SocialReactionKind;

/**
 * v1.5 reaction grammar discriminator (api-contract-v1.md §2.11).
 *
 *   - "trust"  — restrained, intentional. solid only (vouch relocated to attestations).
 *   - "social" — expressive, emoji-forward. like / love / haha / wow / fire.
 *   - "tribal" — reserved for V2 (same_wallet, onchain_confirm, etc.).
 *                Currently no kinds; the discriminator exists so the
 *                rail's grammar-branch is forward-compatible.
 */
export type ReactionGrammar = "trust" | "social" | "tribal";

/**
 * Velocity-derived heat stage (1-5) backing the Stoke rail's static
 * size/brightness/glow. Omitted when the backend hasn't shipped Stoke
 * yet — the rail falls back to a flat single-stage fire in that case.
 */
export type HeatStage = 1 | 2 | 3 | 4 | 5;

/**
 * Reactions block aggregated by kind. The active grammar is named in
 * `kind_grammar`; `counts` keys and `viewer_reaction` values both
 * belong to that grammar (the server zero-fills counts for every
 * kind in the grammar, even when zero).
 *
 * `heat_stage`/`viewer_has_stoked`/`stoke_count` are the Stoke fields the
 * feed card actually renders (via ReactionRail). The `kind_grammar`/
 * `counts`/`viewer_reaction` trio is still hydrated on the wire by the
 * backend but is currently UNREAD by the frontend — the reaction rail
 * was replaced by Stoke. Kept on the type for wire fidelity; do not
 * assume a rendered control exists for it.
 */
export interface FeedReactions {
  kind_grammar: ReactionGrammar;
  counts: Record<string, number>;
  viewer_reaction: ReactionKind | null;
  /** Aggregate heat (1-5), velocity-weighted + time-decayed. Absent = Stoke not shipped yet. */
  heat_stage?: HeatStage;
  /** Does this viewer have a stoke on this post. Drives the flame's fill (ash <-> orange). Absent = Stoke not shipped yet. */
  viewer_has_stoked?: boolean;
  /** Total distinct stokers (public). Rendered as the count beside the flame. Absent = Stoke not shipped yet. */
  stoke_count?: number;
}

/**
 * Comment view-model returned by the §4.13 endpoints. One row per
 * visible comment on a parent post.
 *
 * V1 is flat: top-level only, no thread context surfaced (PeepSo's
 * UI shows replies-in-replies via @-mentions in body; the BCC drawer
 * mirrors that approach). No edit; delete + recreate is the model.
 */
export interface CommentAuthor {
  id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
  /**
   * Sprint 1 Identity Grammar cohesion — pre-rendered §E2 rank
   * ("Apprentice", "Journeyman"...). Optional during the rollout
   * window; stale frontends keep rendering the avatar+name pair.
   * Empty string and `null` are both treated as "no chip" by
   * AuthorBadge.
   */
  rank_label?: string | null;
  /**
   * Pre-rendered tier word ("Neutral", "Trusted", "Elite"...). Drives the
   * rank chip's tint on the comment row's AuthorBadge. Server-owned per §A2.
   */
  reputation_tier_label: string;

  /**
   * Author's reputation tier — REQUIRED as of v1.57, for parity with
   * FeedAuthor and for the same reason: optional meant RankChip could not
   * render a risky commenter. Frontend uses it as an opaque value; the
   * tier→label mapping stays server-side.
   */
  reputation_tier: ReputationTier;
  /**
   * Authed-only — the viewer's own vouch state on this commenter's
   * self-page, behind the byline Vouch toggle. Identical shape +
   * semantics to FeedAuthor; omitted for anonymous viewers. One vouch,
   * one weight, everywhere — already-VOUCHED here iff vouched from a
   * feed byline (and vice-versa).
   */
  viewer_attestation?: ViewerAttestation;
  /** Authed-only — whether the viewer may vouch for this commenter. */
  can_vouch?: AuthorVouchPermission;
  /** Commenter's numeric trust score (0–100). Contract pending — see FeedAuthor.trust_score. */
  trust_score?: number | undefined;
}

export interface Comment {
  /** Form: `comment_<int>`. Treat as opaque. */
  id: string;
  /** Same value as `id` — DELETE takes the id as a path param. */
  comment_id: string;
  /** Echoes the parent post's feed_id, not the comment's own. */
  feed_id: string;
  author: CommentAuthor;
  /** Plain text + newlines; PeepSo sanitizes server-side. May contain raw `@peepso_user_<id>(name)` tokens — overlay via `mentions` per §3.3.12. */
  body: string;
  /** §3.3.12 mention overlay. Always present (`[]` when no mentions). */
  mentions: Mention[];
  /** ISO-8601 UTC. */
  posted_at: string;
  permissions: {
    can_delete: FeedItemPermission;
    /** Missing on a backend that takes no reports on comments: not offered. */
    can_report?: FeedItemPermission;
  };
  /**
   * Comment Stoke state (§3.5) — a plain X-"like" toggle, NOT the post
   * rail's velocity signal (no `heat_stage`). Both optional during
   * rollout: absent (stale backend) → the row hides its stoke rail.
   * `viewer_has_stoked` drives the flame fill; `stoke_count` the count
   * beside it (hidden at 0).
   */
  stoke_count?: number;
  viewer_has_stoked?: boolean;
  /**
   * §9.2 "Mark helpful" endorsement state on this comment — a deliberate,
   * credibility-gated mark that feeds the author's Rank helping category.
   * Distinct from `stoke_count`/`viewer_has_stoked` (cosmetic like): a
   * different action with a different meaning. Both optional during the
   * rollout window — the comment view-model does not hydrate them yet
   * (backend follow-up), so absent → the Helpful control renders a neutral
   * unmarked state and learns the truth from the POST/DELETE response.
   * `viewer_has_marked` drives the control's active fill; `helpful_count`
   * the count beside it (hidden at 0).
   */
  helpful_count?: number;
  viewer_has_marked?: boolean;
  /**
   * Attached media (§3.5, v1.41) — one photo XOR gif per comment.
   * Additive-optional: absent on text-only comments (and pre-1.2.26
   * backends), so a stale frontend renders the comment unchanged.
   */
  media?: CommentMedia;
  /**
   * §3.5 threading (Slice 2) — the parent comment this is a reply to, in
   * the same `comment_<int>` form as `id`; `null`/absent = top-level.
   * Additive-optional: a pre-threading backend omits it, so every row
   * reads as a root and the drawer renders the flat list unchanged.
   * The frontend threads the flat list client-side (`lib/comments/thread.ts`).
   */
  parent_id?: string | null;
  /**
   * §3.5 threading — count of DIRECT replies to this comment (not the whole
   * subtree). Drives the "Follow the thread" drill-down control once a
   * thread passes the visual-indent cap. Absent → treated as 0.
   */
  reply_count?: number;
}

/**
 * A comment's single attachment (§3.5) — a photo (uploaded WP attachment)
 * or a gif (remote Giphy CDN URL). Render `<img src={url}>` for both.
 * `width`/`height` ride on `photo` only (from the attachment metadata; the
 * gif renders at natural size) — use them to reserve layout + avoid reflow.
 */
export interface CommentMedia {
  kind: "photo" | "gif";
  url: string;
  width?: number;
  height?: number;
}

/**
 * Comment list sort (§4.13 `sort` param). `relevant` is the server
 * default — a lean stoke×recency heuristic; `top` is most-stoked;
 * `new` is chronological.
 */
export type CommentSort = "relevant" | "top" | "new";

/**
 * Response shape for `GET /posts/:feed_id/comments`. Cursor mirrors
 * the feed cursor encoding so the same `lib/api/client` cursor
 * helpers work without modification.
 */
export interface CommentsResponse {
  items: Comment[];
  next_cursor: string | null;
}

export interface CreateCommentRequest {
  feed_id: string;
  body: string;
  /**
   * §3.5 optional attachment — one photo XOR gif (photo wins if both).
   * `attachment_id` is a WP attachment the viewer uploaded via the shared
   * `POST /blog/cover-image` route; `gif_url` is a remote Giphy CDN URL.
   */
  attachment_id?: number;
  gif_url?: string;
  /**
   * §3.5 threading (Slice 2) — when set, this comment is a reply to that
   * parent comment (`comment_<int>` form). Omitted for a top-level comment.
   * The server validates it resolves to a live comment on the SAME parent post.
   */
  parent_id?: string;
  /**
   * Client-only optimistic-render hint — the resolved media the composer
   * already holds (uploaded photo URL + dims, or the picked gif URL), used
   * to paint the attachment on the optimistic row instantly. NOT sent on
   * the wire (createComment only serializes `attachment_id`/`gif_url`); the
   * server's canonical `media` block replaces it on success.
   */
  media?: CommentMedia;
}

export interface CreateCommentResponse {
  comment: Comment;
}

export interface DeleteCommentResponse {
  comment_id: string;
}

/**
 * Response for `POST`/`DELETE /comments/:id/stoke` — the comment's
 * stoke pair only (no post-rail reaction envelope, no `heat_stage`).
 * Patched onto the matching row in the comments cache.
 */
export interface CommentStokeResponse {
  stoke_count: number;
  viewer_has_stoked: boolean;
}

/**
 * Response for `POST`/`DELETE /feed/:id/helpful` and
 * `POST`/`DELETE /comments/:id/helpful` (§9.2) — the deliberate
 * "Mark helpful" endorsement pair, identical for all four verbs. NOT a
 * reaction envelope: a Helpful mark is a distinct, credibility-gated
 * signal feeding the content author's Rank helping category, kept apart
 * from cosmetic Stoke/reactions on purpose. Patched onto the matching
 * feed item / comment row (or held as the live truth on a stale backend
 * that doesn't yet hydrate the pair on its view-models).
 */
export interface HelpfulMarkResponse {
  helpful_count: number;
  viewer_has_marked: boolean;
}

/**
 * Polymorphic feed item. The `body` shape varies per `post_kind` —
 * left as `Record<string, unknown>` here so the renderer can branch
 * on kind without locking every variant's shape.
 *
 * Stable across kinds: id, post_kind, posted_at, author, links.
 *
 * Known body shapes (informational; not enforced at this layer):
 *   - status      → { text: string, attached_card?: Card }
 *   - watch_batch → { card_count, more_count }
 *   - page_claim  → { entity_type, role, page_id }
 *   - review      → { grade, text, page_id }
 *   - dispute     → { reason, page_id, status }
 *   - blog_excerpt
 *       Floor context  → { title, excerpt, full_text: null, author_handle, wp_post_id, category?, tags?, chain_tags?, disclosure?, sources?, cover_image_url? }
 *       Blog tab ctx   → { title, excerpt, full_text: string, wp_post_id, category?, tags?, chain_tags?, disclosure?, sources?, cover_image_url? }
 *       Article page   → as the blog tab, plus updated_at?; full_text is empty when the reader may only have the summary
 *   - announcement → { title, summary, published_at }; `links.self` is its own page (§4.32.8)
 *     For an article the frontend reads `full_text` to decide whether to render the full
 *     text (blog tab, article page) or the excerpt with a "Read article"
 *     link (Floor) — see §D6 / FeedItemNormalizer. The new
 *     post-PR-A fields (title, category, tags, chain_tags, disclosure,
 *     sources, cover_image_url) are nullable/optional for backward
 *     compat with blog posts created before the schema expansion.
 */
/**
 * Per-action permission entry on a FeedItem. Mirrors the backend
 * shape: `{allowed, unlock_hint}` per key. Known keys: `can_report`
 * (read by ReportButton), `can_delete`, `can_repost` and `can_quote`
 * (RepostButton), `can_view_analytics`, for the post's author only
 * (PostDetail), and `can_interact` (contract
 * v1.393): only on a community's post and only for a signed-in reader, may
 * they react and comment; its hint is there when joining would help. A
 * missing `can_interact` means unknown, not no. The earlier can_react/can_reply/can_share keys
 * were removed 2026-06-11 — never emitted with real values, never read,
 * and `share` had no feature. Unknown keys default to
 * `{allowed: false, unlock_hint: null}` if a future backend ships one
 * before the frontend types are bumped.
 */
export interface FeedItemPermission {
  allowed: boolean;
  unlock_hint: string | null;
}

// ─────────────────────────────────────────────────────────────────────
// Post view counts (contract §4): the places views are sent with, and the figures an
// author reads about their own post. Both routes take the activity number.
// ─────────────────────────────────────────────────────────────────────

/**
 * The places in `POST /posts/views`. There is deliberately no cold-start
 * value: cold-start views are recorded as `feed`.
 */
export type PostViewSource = "feed" | "hot" | "tag" | "profile" | "group" | "direct";

/**
 * One source's row (contract §4): the author's per-source floor.
 *
 * Under 5, `views` is `null` and named in `below_floor`: show "<5". A `null`
 * that is not named could not be read: never "<5", never 0.
 */
export interface PostReachSourceRow {
  views: number | null;
  /** Always present; `[]` when the row is not floored. */
  below_floor: "views"[];
}

/** `reach` — a failed read is `available: false`, never zeros. */
export type PostAnalyticsReach =
  | {
      available: true;
      /** The exact total. */
      views: number;
      /**
       * Only the sources the server sends; a missing source had nothing
       * recorded. ⚠ The server sends them in display order (shown views
       * first, then the floored rows by name), so keep that order and never
       * re-sort: sorting would rank two "<5" rows against each other.
       */
      by_source: Partial<Record<PostViewSource, PostReachSourceRow>>;
    }
  | { available: false };

/** The four engagement counts; any of them may be listed in `unreadable`. */
export type PostEngagementCount = "reactions" | "comments" | "reposts" | "saves";

/**
 * `engagement`. A count listed in `unreadable` is `null`.
 */
export type PostAnalyticsEngagement =
  | {
      available: true;
      unreadable: PostEngagementCount[];
      reactions: number | null;
      comments: number | null;
      reposts: number | null;
      saves: number | null;
    }
  | { available: false };

/** `trust` is permanently unavailable per post: trust is earned on the profile. */
export interface PostAnalyticsTrust {
  available: false;
  reason: "trust_is_profile_scoped" | (string & {});
}

/**
 * `GET /me/posts/:id/analytics` — owner only (a foreign, missing or
 * malformed id is the same 404). Three INDEPENDENT sections: never summed,
 * blended or ranked against each other.
 */
export interface PostAnalytics {
  act_id: number;
  reach: PostAnalyticsReach;
  engagement: PostAnalyticsEngagement;
  trust: PostAnalyticsTrust;
}

/**
 * Recent-reactor entry on a FeedItem's social_proof block. Drives the
 * stacked-avatar rail (Sprint 1 cohesion — replaces the text-only
 * "X and 3 others reacted" headline as the primary signal).
 *
 * `avatar_url` may be an empty string when the user hasn't set an
 * avatar — matches the existing avatar_url convention used elsewhere
 * (FeedAuthor.avatar_url, CommentAuthor.avatar_url).
 */
export interface FeedSocialProofReactor {
  handle: string;
  display_name: string;
  avatar_url: string;
}

/**
 * SocialProof block on a FeedItem. The text headline (§O4) and the
 * stacked-avatar list (Sprint 1) are independent surfaces — either
 * may be present without the other depending on whether the viewer
 * has network connection (headline) and whether the post has any
 * reactions yet (recent_reactors).
 *
 * Both fields are optional during the v1.6 rollout window; stale
 * frontends that only read `headline` keep working. New frontends
 * read `recent_reactors` first and fall back to the headline.
 */
export interface FeedSocialProof {
  headline?: string | null;
  recent_reactors?: FeedSocialProofReactor[];
}

export interface FeedItem {
  /**
   * Whether a search engine may index this post's page. Sent by the
   * single-post read only (`GET /feed/{id}`), never by a list feed.
   * Read it through `postIsIndexable()`.
   */
  indexable?: boolean;
  id: string;
  post_kind: string;
  external_id: number;
  posted_at: string;
  scope_tags: string[];
  author: FeedAuthor;
  body: Record<string, unknown>;
  reactions: FeedReactions;
  /**
   * §9.2 "Mark helpful" endorsement state on this post — a deliberate,
   * credibility-gated mark that feeds the author's Rank helping category.
   * Deliberately NOT part of `reactions`: a Helpful mark is an endorsement
   * of usefulness, not a cosmetic Stoke/reaction, and the two must not be
   * conflated. Both optional during the rollout window — the feed
   * view-model does not hydrate them yet (backend follow-up), so absent →
   * the Helpful control renders a neutral unmarked state and learns the
   * truth from the POST/DELETE response. `viewer_has_marked` drives the
   * control's active fill; `helpful_count` the count beside it (hidden at 0).
   */
  helpful_count?: number;
  viewer_has_marked?: boolean;
  /**
   * Contract §3.3: how many times this post has been read.
   *
   * ⭐ PRESENT ONLY WHEN THE FIGURE MAY BE SHOWN. Otherwise the key is
   * ABSENT - not 0, not null. Render nothing when it is missing, and
   * NEVER `?? 0`: a zero would be a published lie about a post somebody
   * is reading.
   *
   * ⚠⚠ ABSENT IS DELIBERATELY AMBIGUOUS, and a client must not try to
   * resolve it. Four situations produce it: the post is under the floor of
   * ten views, the server could not read the figure, the viewer may not
   * see engagement signal on that post (a non-member of the group it was
   * posted in), or the post is outside the authored list the server
   * publishes counts for (e.g. `watch_batch`, `page_claim`, also
   * `dispute_signed`). Telling them apart would publish the very number the
   * floor withholds - a value meaning "under ten" says the post has
   * between one and nine views. All four mean: show nothing.
   *
   * ⚠⚠ PERMANENTLY OPTIONAL. Do not make this field required: the key is
   * absent on every post below the floor, which is most of them, and on
   * every kind outside that authored list. Nothing about a later release
   * changes that.
   *
   * ⚠ NOT the same shape as `comment_count` below, and the difference is
   * deliberate: that one sends 0 when empty wherever it is sent, because a
   * zero comment count is true and harmless. This one withholds instead.
   * Both are optional, for different reasons - `comment_count` is omitted
   * only for the `announcement` kind (§4.32.15), while this is omitted
   * whenever the figure may not be shown.
   *
   * ⚠ Total views, never unique viewers and never a per-source breakdown.
   * The author's own analytics (`GET /me/posts/:id/analytics`) carry those
   * from the first view; this is the public figure.
   *
   * ⚠ Indicative, not audited. On `/feed/hot` it rides a payload cached
   * 300s behind a CDN and our own revalidation, so it can lag by up to
   * about fifteen minutes. Absent on the profile Blog tab, which does not
   * run the server's feed hydration pipeline.
   *
   * ℹ Nothing records views until a client sends them (§4). Until
   * one does, every post is under the floor and this key is absent
   * everywhere - the expected state, not a bug. ⚠ And that is a reason to
   * handle "absent", NOT a rollout window after which the field could be
   * tightened: see the permanence note above.
   *
   * ℹ Shown by `PostActionBar`, on every surface with a post's action row.
   */
  view_count?: number;
  /**
   * v1.5 — number of visible (non-trashed) comments on the post at
   * response-time. Server-computed via batched COUNT(*) GROUP BY.
   * The feed card surfaces this as a chip; clicking the chip
   * lazy-mounts <CommentDrawer /> which fetches the actual list
   * via §4.13.
   *
   * ⚠ OPTIONAL, because §4.32.15 has the feed projection **omit** it for
   * the `announcement` kind. Announcement comments live in their own
   * comment type rather than as activity comments, while this field is
   * hydrated from the ACTIVITY comment count — which for an announcement
   * is structurally zero and known to be wrong. The contract's rule is
   * "source the count from the actual announcement discussion, or emit no
   * count at all; never emit the activity count", and until the comment
   * integration exists the projection emits nothing.
   *
   * So an absent value means UNKNOWN, not zero. Callers must pass it
   * through as `undefined` rather than coercing it with `?? 0`: the
   * rendered output is the same (the count slot hides at 0 too), but a
   * fabricated 0 reads as "nobody replied" to anything that later decides
   * to show a figure, and that is exactly the wrong claim on a notice
   * with a live discussion.
   *
   * ⚠⚠ This is the `FeedItem` field only. `Announcement.comment_count`
   * (§4.32.3) is REQUIRED on the list, rotator and detail responses and
   * is sourced from the announcement's own discussion — correct, and it
   * stays. The two share a name and have different origins.
   */
  comment_count?: number;
  permissions: Record<string, FeedItemPermission>;
  /** On the viewer's own review only; as on `Card`. */
  viewer_review_disputed?: boolean;
  links: {
    self: string;
    author: string;
  };
  social_proof?: FeedSocialProof;
  attached_card?: Card;
  /**
   * Group context for posts authored inside a PeepSo group (§3.3 v1.5).
   * **Omitted** (not null) when the post is not in a group. Drives the
   * "On-Chain Verified" badge on the feed card. Server-side ranking is
   * unaffected by this field in v1 — it's metadata for badge rendering.
   */
  group?: GroupBlock;
  /**
   * The validator page this post was written for. Null when the post has
   * no page marker or the page no longer resolves to a published page;
   * absent on a backend that predates the field. `label` and `url` are
   * server-rendered and shown verbatim. Since v1.371 it is there only
   * while the author is the page's one verified operator and shows the
   * pages they run (`show_operator_on_profile`). The post itself stays.
   */
  page_context?: FeedPageContext | null;

  // ── Reposts ────────────────────────────────────────────────────────
  // Every field here, and `permissions.can_repost` / `can_quote`, is about
  // the item's ROOT (a post that is no repost is its own root), so a repost
  // carries the original's figures. All absent on a kind that can't be
  // reposted, on the profile Blog tab, and when the lookup failed: no
  // repost controls then.
  /**
   * On a repost, the original as a full item whose own `repost_of` is null;
   * otherwise null. `author` and `body` on THIS item are the reposter's.
   * No field tells plain and quote apart: see `isPlainRepost`.
   */
  repost_of?: FeedItem | null;
  /**
   * True on a QUOTE whose original this viewer can't read (`repost_of` is
   * then null). Nothing says whose post it was. A plain repost of such an
   * original is never sent.
   */
  repost_of_unavailable?: boolean;
  /** Members with a plain repost of the root. Null: unknown, never 0. */
  repost_count?: number | null;
  /** Quotes of the root. Null: unknown, never 0. */
  quote_count?: number | null;
  /** Whether the viewer has a PLAIN repost of the root; a quote doesn't count. */
  viewer_has_reposted?: boolean;
}

/**
 * `POST|DELETE /feed/{id}/repost`. `root_feed_id` ("feed_<n>") is the post
 * the figures belong to; it differs from the id sent when that was a repost.
 * A count can be null after a write that worked.
 */
export interface RepostState {
  root_feed_id: string;
  repost_count: number | null;
  quote_count: number | null;
  viewer_has_reposted: boolean;
}

/** `POST /feed/{id}/quote`: 1 to 500 characters after trimming. */
export interface QuoteRepostRequest {
  body: string;
}

export interface QuoteRepostResponse extends RepostState {
  /** The new post. */
  quote_feed_id: string;
}

export interface FeedPageContext {
  id: number;
  name: string;
  handle: string;
  url: string;
  label: string;
}

export interface FeedPagination {
  next_cursor: string | null;
  has_more: boolean;
}

export interface FeedResponse {
  items: FeedItem[];
  pagination: FeedPagination;
}

// ─────────────────────────────────────────────────────────────────────
// Trending hashtags — GET /bcc/v1/hashtags/trending. PeepSo-hashtag
// derived; `tag` carries NO leading "#" (the renderer adds it). `count`
// is the server-computed occurrence tally used only for a hover title,
// not for any client-side ranking (rows render in server order).
// ─────────────────────────────────────────────────────────────────────

export interface TrendingHashtag {
  tag: string;
  count: number;
}

export interface TrendingHashtagsResponse {
  items: TrendingHashtag[];
}

// ─────────────────────────────────────────────────────────────────────
// Suggested members — GET /bcc/v1/suggestions/users (AUTH REQUIRED).
// Server-personalized recommender; rows render in server order (no
// client-side ranking). `suggestion_reason` is a pre-rendered
// presentation pair ({ code, label }) — the FE shows the label
// verbatim, never derives copy from the code. `reputation_tier` / `reputation_tier_label`
// / `rank_label` are the same server-owned identity-presentation fields
// the directory cards carry. `is_in_good_standing` is a server verdict.
// ─────────────────────────────────────────────────────────────────────

export interface SuggestionReason {
  code: string;
  label: string;
  /**
   * Present only when `code === "mutual_follows"` — a small (≤3) sample
   * of the mutual connections behind "Watched by N you watch", for the
   * tiny overlapping-avatar strip. Absent for every other reason code.
   */
  avatars?: { handle: string; avatar_url: string }[];
}

export interface SuggestedMember {
  id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
  reputation_tier: ReputationTier;
  reputation_tier_label: string;
  /** Null for New Members (Phase 5) — omit the chip, render nothing. */
  rank_label: string | null;
  is_in_good_standing: boolean;
  suggestion_reason: SuggestionReason | null;
  /** F-255: honoured when the server sends it; suggestions normally exclude watched members. */
  viewer_is_watching?: boolean | null;
  viewer_watch?: ViewerWatch | null;
}

export interface SuggestedMembersResponse {
  items: SuggestedMember[];
}

// ─────────────────────────────────────────────────────────────────────
// Highlights (§O2 / §O2.1)
//
// "What to care about RIGHT NOW" strip atop the Floor feed. Three
// fixed-priority slots; max one item per slot; empty slots collapse.
// Server is the brain (per §A4); the frontend renders 0–3 items in
// the order returned. NEVER re-shuffle.
// ─────────────────────────────────────────────────────────────────────

export type HighlightSlot = "negative" | "positive" | "external";

/**
 * HighlightAction — server-described mutation hook (§A2). The strip's
 * dismiss button reads `actions.dismiss.href`; the frontend doesn't
 * hard-code the URL.
 */
export interface HighlightAction {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  href: string;
  idempotent: boolean;
  requires_auth: boolean;
}

export interface HighlightItem {
  /** Stable id — `h-{slot}-{stable_hash}`. URL-safe, ≤128 chars. */
  id: string;
  slot: HighlightSlot;
  /** Free-form server tag for analytics — not branched on by the UI. */
  category: string;
  /** Pre-rendered title + body strings. No client-side templating (§A2). */
  title: string;
  body: string;
  cta: {
    label: string;
    /** App route. Cast through Route at the call site for typedRoutes. */
    href: string;
  };
  actions: {
    dismiss: HighlightAction;
  };
}

export interface HighlightsResponse {
  items: HighlightItem[];
}

export interface DismissHighlightResponse {
  status: "dismissed";
  id: string;
  /** ISO 8601 UTC. The id stays dismissed until this timestamp passes. */
  expires_at: string;
}

// ─────────────────────────────────────────────────────────────────────
// Celebrations (§O1.2) — Heavy-intensity moments delivered out-of-band
// from the originating action, since rank-up subscribers run async per
// §A3. The frontend reads `celebration` on /me/badges; renders the toast;
// fires /me/celebrations/consume with its id to clear the stash.
//
// Single-slot per user — a second celebration that lands before the
// first is consumed overwrites. Stacking Heavy moments dilutes them.
// ─────────────────────────────────────────────────────────────────────

/**
 * Stable kind identifier for the Heavy celebration. Today rank_up is
 * the only producer; tier_upgrade will join as the
 * corresponding listeners land.
 */
export type CelebrationKind = "rank_up" | "tier_upgrade";

export interface Celebration {
  /** Names this one celebration: remembered once shown, and sent to consume. */
  id: string;
  kind: CelebrationKind;
  /** Server-rendered headline. Frontend renders verbatim (§A2). */
  label: string;
  /** Asset key the frontend maps to a Lucide / SVG icon. */
  icon: string;
}

export interface ConsumeCelebrationResponse {
  ok: true;
}

// ─────────────────────────────────────────────────────────────────────
// Cards list (§G1/§G2 directory) — paginated, filtered.
//
// Same per-item Card view-model as `/cards/:type/:id`, just batched.
// The endpoint (GET /bcc/v1/cards) accepts a small filter set; the
// server runs a single discovery query and hydrates each row.
// ─────────────────────────────────────────────────────────────────────

/** Card kinds the directory surfaces. Members aren't "browsed" here. */
export type DirectoryKind = "validator" | "project" | "creator";

/**
 * Sort modes accepted by the cards-list endpoint. `self_stake` (bonded
 * self-stake, DESC) is validator-only — meaningful on Explore ▸ Validators
 * (`/explore/validators`), where every result is a validator.
 */
export type DirectorySort =
  | "trust"
  | "newest"
  | "endorsements"
  | "followers"
  | "self_stake";

/**
 * Tier values the directory accepts.
 *
 * v1.57: all FIVE tiers, including `risky`. The old rarity-slug filter had
 * no way to express risky, so the one cohort an operator most needs to
 * review was the one the directory could not surface.
 */
export type DirectoryTier = ReputationTier;

/**
 * Validator on-chain status values selectable as a filter — the
 * `OnchainSignals.status` union minus `unknown` (not user-selectable).
 */
export type ValidatorStatusFilter = Exclude<ValidatorOnchainStatus, "unknown">;

export interface CardsListQueryParams {
  kind?: DirectoryKind;
  tier?: DirectoryTier;
  sort?: DirectorySort;
  q?: string;
  page?: number;
  per_page?: number;
  /**
   * §G2 — restrict results to operators in good standing (tier ≥
   * neutral on the server). Composes with `tier` via AND server-side.
   */
  good_standing_only?: boolean;
  /**
   * Chain slug filter — restricts validator results to a single chain
   * (`akash`, `cosmos`, `osmosis`, …). Server validates against active
   * chains and 400s on unknown slugs. Meaningful for `kind=validator`
   * today; future kinds (creator/NFT collections) extend the same shape.
   */
  chain?: string;
  /**
   * Validator-only on-chain status filter (`active`|`jailed`|`inactive`).
   * Server 400s on any other value. No-op on non-validator kinds.
   */
  status?: ValidatorStatusFilter;
  /**
   * Validator-only bonded self-stake floor (≥ 0). Excludes validators
   * below the threshold and those with no stake reading. Server 400s on
   * negatives.
   */
  min_self_stake?: number;
}

export interface CardsListPagination {
  page: number;
  per_page: number;
  /** How many cards match the filters, across all pages. */
  total: number;
  total_pages: number;
  has_more: boolean;
}

export interface CardsListResponse {
  items: Card[];
  pagination: CardsListPagination;
}

// ─────────────────────────────────────────────────────────────────────
// Search suggestions (§G1 nav-bar autocomplete)
//
// Smaller than the full Card view-model — autocomplete needs name +
// tier badge + click-through, not stats or permissions. Emitted by
// /bcc/v1/cards/search, which wraps bcc-search and maps the flat
// reputation-tier / category-slug response into card_kind
// per §A2.
// ─────────────────────────────────────────────────────────────────────

/**
 * Kinds a suggestion row can carry (v1.70): the three page kinds plus
 * `community` + `member`. Deliberately a SEPARATE union from
 * `DirectoryKind` — the /directory surface (VALID_KINDS, filter chips,
 * useDirectory) must keep rejecting community/member, so widening
 * DirectoryKind would let an invalid `kind` reach `GET /cards`.
 */
export type SuggestionKind = DirectoryKind | "community" | "member";

export interface SearchSuggestion {
  id: number;
  name: string;
  handle: string;
  card_kind: SuggestionKind;
  /** Trust band — all five, risky included (v1.57). `"neutral"` on
   *  community rows is the §3.2.4 shape-stable placeholder, a pure
   *  color key — never rendered as a trust claim (the null label below
   *  suppresses the chip). Member rows carry their REAL tier. */
  reputation_tier: ReputationTier;
  /** Null ONLY on community rows (no trust system) — the null is what
   *  suppresses the tier chip. Members/pages always carry the label. */
  reputation_tier_label: string | null;
  trust_score: number | null;
  /** Owner-email verification — present on page-kind rows ONLY (v1.70).
   *  OMITTED (not false) on member rows: /search/users doesn't provide
   *  the authoritative email signal and no bounded batch reader exists,
   *  so omission means unavailable, not unverified. Omitted on
   *  community rows: no owner-email meaning on this surface. */
  is_verified?: boolean;
  /** Verified operator/creator claim (§ verified-wins) — distinct from
   *  the email-verified `is_verified` flag. Drives the VerifiedBadge.
   *  Constant false on member/community rows (§3.2 — not
   *  on-chain-claimable). */
  is_claim_verified: boolean;
  /** A validator page's chain, by its display name. Null: not a validator,
   *  or not known now. Omitted on member and community rows, and by a
   *  server or a cached answer without the field. */
  chain_name?: string | null;
  /** Pre-built headless route (`/v/:slug`, `/p/:slug`, `/c/:slug`;
   *  v1.70 adds `/halls/:slug` | `/communities/:slug` | `/u/:handle`),
   *  server-validated as a relative internal path. */
  href: string;
}

/**
 * A name that several pages share (`group=name`), in the place of its best
 * page. It carries no trust, check mark, chain or link: those belong to each
 * page, and the pages may have different owners. At least two pages, in the
 * order to show them.
 */
export interface SearchNameGroup {
  card_kind: "name_group";
  name: string;
  /** How many pages the search found, which can be more than `pages` holds. */
  page_count: number;
  /** There may be more than `page_count`. */
  page_count_is_minimum: boolean;
  pages: SearchSuggestion[];
}

export interface SearchSuggestionsResponse {
  /** A server without `group` never sends a name group. */
  items: Array<SearchSuggestion | SearchNameGroup>;
  /**
   * F-421: true when at least one vertical (pages, communities, members)
   * could not be read, so `items` may be missing matches; an empty
   * `items` then means "unknown", not "no matches". The response is
   * `no-store` when true. OPTIONAL: a server without the field (production
   * until the trust half ships) means false.
   */
  incomplete?: boolean;
}

// ─────────────────────────────────────────────────────────────────────
// Multi-vertical search (/bcc/v1/search/* — bcc-search vertical rows)
//
// These endpoints were built to return raw `{ results, meta }` shapes,
// but the wire has carried them §L5-ENVELOPED ({ data: { results, … },
// _meta }) since 2026-05 — bcc-trust's Envelope wraps every /bcc/v1
// route. The frontend reaches them via `bccSearchFetchAsClient`, which
// is SHAPE-TOLERANT (unwraps the envelope when present, passes raw
// through — fixed 2026-08-05). The interfaces below describe the INNER
// payload either way. Used by the /search results page and the
// GlobalSearch dropdown's pre-search trending surface.
//
// Each vertical has its own row shape:
//   - Project rows mirror what bcc-search's SearchController returns
//     (the same shape the /cards/search wrapper consumes internally).
//   - User rows are scoped to display data the autocomplete needs;
//     full profile data is at /v/:slug on click-through.
//   - Group rows include slug + description for the wider results-page
//     card.
//
// Trending uses the same project shape — bcc-search's trending mode is
// "top-scored pages regardless of query," so result rows match `?q=…`
// project results.
// ─────────────────────────────────────────────────────────────────────

export interface ProjectSearchResult {
  page_id: number;
  page_name: string;
  /** Public page handle. Optional while older search responses remain cached. */
  handle?: string;
  page_url: string;
  /** Non-nullable per SearchController::buildResults — falls back to an
   *  empty string when no avatar resolves, not null. */
  avatar_url: string;
  trust_score: number | null;
  tier: string | null;
  endorsements: number;
  verified: boolean;
  /** Verified operator/creator claim (§ verified-wins) — distinct from
   *  the email-verified `verified` flag. Drives the VerifiedBadge. */
  is_claim_verified: boolean;
  followers: number;
  category: string | null;
  category_slug: string | null;
  /** As `SearchSuggestion.chain_name`. */
  chain_name?: string | null;
}

/** As `SearchNameGroup`, on `/search`. Recognised by `pages`. */
export interface ProjectNameGroup {
  page_name: string;
  page_count: number;
  page_count_is_minimum: boolean;
  pages: ProjectSearchResult[];
}

export interface ProjectSearchResponse {
  results: Array<ProjectSearchResult | ProjectNameGroup>;
  categories: Array<{ slug: string; name: string }>;
}

export interface UserSearchResult {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
  profile_url: string;
}

export interface UserSearchResponse {
  results: UserSearchResult[];
  meta: { count: number; query: string };
}

/**
 * Public community-kind vocabulary (§3.2.4) as emitted by the groups
 * vertical (v1.70) — resolved server-side from `_bcc_group_kind` meta.
 */
export type GroupKind = "hall" | "nft" | "validator" | "system" | "user";

export interface GroupSearchResult {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  avatar_url: string | null;
  /** Relative in-app route (v1.70): `/halls/{slug}` for halls, else
   *  `/communities/{slug}`. Never an absolute WP URL. */
  group_url: string;
  /** Optional for cache-skew tolerance: a warm pre-v1.70 server cache
   *  entry may lack these for up to its 45s TTL after deploy. */
  kind?: GroupKind;
  /** Server-rendered §A2 kicker (e.g. "CHAIN HALL") — render verbatim,
   *  never map `kind` → words client-side. */
  kind_label?: string;
}

export interface GroupSearchResponse {
  results: GroupSearchResult[];
  meta: { count: number; query: string };
}

// Trending mode of /bcc/v1/search — same response shape as a project
// search but `query` is ignored. 5-minute server cache with LKG.
export type TrendingResult = ProjectSearchResult;
export interface TrendingResponse extends Omit<ProjectSearchResponse, "results"> {
  /** Never grouped. */
  results: ProjectSearchResult[];
}

// ─────────────────────────────────────────────────────────────────────
// Notifications (§I1)
//
// Server-rendered messages per §A2 — the frontend never templates a
// notification headline from the type code. Each type has a server-
// resolved `link` field for click-through; the bell UI just renders
// the row + navigates.
// ─────────────────────────────────────────────────────────────────────

export type NotificationKind =
  | "bcc_reaction"
  | "bcc_review"
  | "bcc_review_reply"
  | "bcc_card_watched"
  | "bcc_rank_up"
  | "bcc_rank_demoted"
  | "bcc_rank_recovery_started"
  | "bcc_rank_recovery_reminder"
  | "bcc_rank_decay_warning"
  | "bcc_rank_finding_issued"
  | "bcc_rank_appeal_outcome"
  | "bcc_rank_finding_reversed"
  | "bcc_welcome"
  | "bcc_mention"
  | "bcc_hall_post"
  | "bcc_comment_received"
  | "bcc_attestation_vouch_received"
  | "bcc_attestation_stand_behind_received"
  | "bcc_attestation_revoked"
  | "bcc_attestation_reaffirmed"
  | "bcc_holder_community_live"
  | "bcc_delegator_group_removed"
  | "bcc_content_auto_hidden"
  | "bcc_claim_badge_removed"
  | "bcc_announcement_hidden"
  | "bcc_announcement_restored"
  // Validator admin V1 (bell only). To every admin: an owner linked,
  // revoked or link cancelled. To the member: ownership granted or removed.
  | "bcc_validator_owner_linked"
  | "bcc_validator_owner_revoked"
  | "bcc_validator_owner_link_cancelled"
  | "bcc_validator_ownership_granted"
  | "bcc_validator_ownership_removed"
  // Validator team. To the invitee: a member or BCC staff invited them to
  // join a validator page's team. Bell only; the link opens their validator pages.
  | "bcc_validator_team_invited"
  // To a member whose accepted role on such a team ended. Bell only; the
  // link opens the page.
  | "bcc_validator_team_ended"
  // To a member whom staff made the owner of a community that had none. Bell
  // only; the link opens the community.
  | "bcc_community_owner_appointed"
  // E-342. To a member on whose profile somebody wrote. Bell only; the link
  // opens that post in the profile's "Posts from others".
  | "bcc_profile_post";

export interface NotificationActor {
  id: number;
  handle: string;
  display_name: string;
  /** May be empty when the user hasn't set an avatar. */
  avatar_url: string;
}

export interface NotificationItem {
  id: number;
  type: NotificationKind;
  /** Pre-rendered headline per §A2. Render verbatim. */
  message: string;
  /** ISO 8601 UTC. May be empty when the source row was malformed. */
  created_at: string;
  read: boolean;
  actor: NotificationActor;
  /** Server-built click-through. Always relative; safe to pass to <Link>. */
  link: string;
  /**
   * F-245 (bcc-trust #660): false when the post a REACTION / MENTION /
   * COMMENT_RECEIVED row points at is gone or hidden from this viewer.
   * Absent (older backend) means available.
   */
  target_available?: boolean;
}

export interface NotificationsListPagination {
  has_more: boolean;
  /** Pass back as `cursor` to fetch the next page. Null when exhausted. */
  next_cursor: string | null;
}

export interface NotificationsListResponse {
  items: NotificationItem[];
  pagination: NotificationsListPagination;
}

export interface NotificationsUnreadCountResponse {
  unread_count: number;
}

export interface NotificationsMarkReadResponse {
  ok: true;
  updated: number;
}

// ─────────────────────────────────────────────────────────────────────
// Creator gallery (§H1)
//
// Server-shaped per §A2: floor prices, volume, holder counts come back
// as pre-formatted strings. The frontend renders them verbatim — no
// chain-token-symbol mapping in TypeScript, no Intl.NumberFormat per
// row. `is_stale` flags when the visible page has any row past its
// expires_at; the server has already dispatched a background refresh.
// ─────────────────────────────────────────────────────────────────────

export type CreatorGallerySort =
  | "total_volume"
  | "floor_price"
  | "unique_holders"
  | "total_supply"
  | "collection_name";

export interface CreatorGalleryItem {
  id: number;
  contract_address: string;
  chain_slug: string;
  chain_name: string;
  /** Collection name with fallback to truncated contract ("0xabcd…1234"). */
  name: string;
  image_url: string | null;
  /** F-187: the ipfs.io copy of an IPFS image, loaded if `image_url`
   *  fails; null otherwise. Optional only because a backend without
   *  F-187 omits it. Render through `FallbackImg`. */
  image_fallback_url?: string | null;
  total_supply: number | null;
  /** Pre-formatted "1.5 ETH". Null when floor price isn't available. */
  floor_price_label: string | null;
  /** Pre-formatted "2.4M ETH volume". Null when volume isn't available. */
  total_volume_label: string | null;
  /** Pre-formatted "8,231 holders". Null when count isn't available. */
  unique_holders_label: string | null;
  /** Server-built explorer link. Null when chain has no explorer URL. */
  explorer_url: string | null;
}

export interface CreatorGalleryPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_more: boolean;
}

export interface CreatorGalleryResponse {
  items: CreatorGalleryItem[];
  pagination: CreatorGalleryPagination;
  /** True when the visible page has any expired rows. Server has
   *  already dispatched a background refresh; the frontend can show a
   *  light "Refreshing…" hint. Frequently false on a hot creator. */
  is_stale: boolean;
  /** ISO 8601 UTC timestamp of the most-recent fetched_at across the
   *  visible page. Null when the gallery is empty. */
  last_refreshed_at: string | null;
}

// ─────────────────────────────────────────────────────────────────────
// NftPiece (§3.7 / §H1, V2 Phase 6) — per-piece detail view-model.
//
// One row per uniquely-identified NFT, addressed by
// (chain_slug, contract_address, token_id). Returned by §4.17
// `GET /bcc/v1/nft-pieces/{chainSlug}/{contractAddress}/{tokenId}`.
//
// Wire shape is snake_case verbatim per §3.7. The frontend renders
// every server-formatted string as-is (`address_short`,
// `meta.indexer_state_label[chain]`); no client-side derivation of
// presentation. `permissions` is `{}` in V2 Phase 6 — no per-piece
// viewer-aware actions yet.
// ─────────────────────────────────────────────────────────────────────

/**
 * One trait/value pair on an NFT piece (OpenSea convention).
 * `rarity_pct` is OPTIONAL — present only when the indexer has
 * computed the trait's frequency across the collection. `attributes`
 * is `[]` (never `null`) when the piece has no metadata.
 */
export interface NftPieceAttribute {
  trait_type: string;
  /** Wire type accepts string | number | boolean per §3.7. */
  value: string | number | boolean;
  rarity_pct?: number;
}

/**
 * Co-owner row in `NftPiece.owners[]`.
 *
 * The server now always returns `owners: []`. Every field this type once
 * carried — `wallet_address`, `address_short`, `balance` — was a wallet
 * identifier or a holding bound to one, on an ANONYMOUS endpoint. Use
 * the aggregate `owners_count` instead; it identifies nobody.
 *
 * Kept as an empty shape so `owners[]` stays a typed array rather than
 * disappearing from the contract.
 *
 * See docs/wallet-privacy-policy.md.
 */
export type NftPieceCoOwner = Record<string, never>;

/**
 * Dominant holder for the NFT piece. `null` when no on-chain holder is
 * known yet (cold-cache, freshly minted, indexer behind).
 *
 * `is_linked` is DEPRECATED and always `null` from contract v1.NEXT on.
 * It used to say whether the holding wallet belongs to a BCC member, and
 * holder wallets are public on-chain, so it was a wallet→member signal.
 * Older servers still send a boolean; do not render either value.
 *
 * Removed 2026-07-23: `wallet_address`, `address_short`, `balance`, and
 * the `user` block. The `user` block was the severe one — it resolved
 * the holder's BCC identity from a PRIVATE wallet link and published a
 * member↔holding join on an anonymous, enumerable endpoint. Verifying a
 * wallet is not consent to broadcast what it holds; holdings are
 * disclosed only through the explicit opt-in NFT showcase.
 *
 * See docs/wallet-privacy-policy.md.
 */
export interface NftPieceOwner {
  /** @deprecated Always `null` from v1.NEXT; never render it. */
  is_linked: boolean | null;
}

/**
 * GET /bcc/v1/nft-pieces/{chainSlug}/{contractAddress}/{tokenId}
 * — full piece-detail view-model (§3.7).
 *
 * Routing identity is `(collection.chain_slug, collection.contract_address,
 * token_id)`; `id` is opaque (`nft_piece_<chain>_<short-contract>_<tokenId>`)
 * and treated as a string by the frontend.
 *
 * `token_id` is a STRING — CW-721 token IDs are arbitrary, ERC-1155
 * token IDs exceed `Number.MAX_SAFE_INTEGER`. NEVER coerce to Number.
 *
 * `meta.indexer_state` keys are chain slugs (e.g. `"ethereum"`); the
 * value is one of the §3.6 status strings. `meta.indexer_state_label`
 * carries the server-pre-formatted label per §S — render verbatim
 * when non-empty, never invent copy.
 */
export interface NftPiece {
  /** Opaque identifier — `nft_piece_<chain>_<short-contract>_<tokenId>`. */
  id: string;
  collection: {
    /** Numeric collection row id; null for read-time chains (Cosmos)
     *  with no persistent backing row. */
    id: number | null;
    /** Collection display name; null when the chain has no metadata yet. */
    name: string | null;
    /** Slug of the creator who owns this collection's profile, when
     *  one exists. Null for collections without a claimed creator —
     *  frontend falls back to `(chain_slug, contract_address)` for
     *  breadcrumb routing. */
    creator_handle: string | null;
    chain_slug: string;
    /** Canonical chain-form address (EVM lowercased, Solana base58,
     *  Cosmos bech32). */
    contract_address: string;
    /** ∈ {`ERC-721`, `ERC-1155`, `SPL`, `CW-721`}; null on cold cache. */
    token_standard: string | null;
    /** Admin-managed flag. Unverified pieces are still served; the
     *  field is a tier hint, not a hard gate. */
    is_verified: boolean;
  };
  /** STRING per §3.7. Never coerce to Number. */
  token_id: string;
  /** Display name; null when the piece has no metadata. UI falls back
   *  to `Untitled #{token_id}`. */
  name: string | null;
  /** Plain-text description; null when absent. UI hides the section
   *  entirely on null — never render an empty paragraph. */
  description: string | null;
  /** Full-resolution asset URL (absolute per §1.7); null on cold cache.
   *  F-165: always `https://` or null, never `ipfs://`. */
  image_url: string | null;
  /** F-165: when `image_url` is an IPFS image on the configured
   *  gateway, the public ipfs.io copy to load if it fails; null otherwise.
   *  Optional only because a backend without F-165 omits it. Render through
   *  `FallbackImg`, never a key-added or proxied URL. */
  image_fallback_url?: string | null;
  /** CDN-resized thumbnail (≤512 px on the long edge); falls back to
   *  `image_url` when no resize is available. */
  image_url_thumb: string | null;
  /** F-165: the ipfs.io fallback for `image_url_thumb`; same
   *  rules as `image_fallback_url`. */
  image_url_thumb_fallback_url?: string | null;
  /** OpenSea-convention trait list. `[]` (never `null`) on no metadata. */
  attributes: NftPieceAttribute[];
  /** Single dominant holder; null on cold cache for ERC-721/CW-721. */
  owner: NftPieceOwner | null;
  /** Total distinct holder count. `1` for ERC-721/CW-721 with a known
   *  holder; `0` when no holder is known. ERC-1155: count of wallets
   *  with `balance > 0`. */
  owners_count: number;
  /** ERC-1155 only: top-N holders by balance, server-capped at N=10.
   *  Empty (`[]`) for ERC-721 / CW-721. */
  owners: NftPieceCoOwner[];
  /** Per-chain marketplace links, server-curated from
   *  `bcc_onchain_chains.marketplace_template`. `[]` when no template. */
  marketplace_links: { name: string; url: string }[];
  /** Relative path to the creator's mint surface with the token
   *  pre-selected. Null when no mint surface exists. */
  mint_link: string | null;
  /** Reserved for future viewer-aware actions; `{}` in V2 Phase 6. */
  permissions: Record<string, never>;
  meta: {
    /** True for chains with no persistent indexer (Cosmos in V2
     *  Phase 6 — read-time + V1-transient per pattern-registry). */
    read_time: boolean;
    /** §3.6 status by chain slug. ∈ {`healthy`, `syncing`, `degraded`}. */
    indexer_state: Record<string, "healthy" | "syncing" | "degraded">;
    /** Server-pre-formatted human copy per §S — render verbatim when
     *  non-empty; never substitute client copy. Empty string for
     *  healthy chains. */
    indexer_state_label: Record<string, string>;
    /** §3.7: server-pre-formatted multi-holder summary (e.g.,
     *  `"Held by 8 collectors"`). `null` for ERC-721 / CW-721 / SPL
     *  and for ERC-1155 with `owners_count <= 1`. Frontend renders
     *  verbatim; presence (non-null) is the signal to also render
     *  `owners[]` co-owner tiles. The FE MUST NOT compose its own
     *  count-with-noun string from `owners_count` (§S). */
    owners_summary_label: string | null;
  };
}

// ─────────────────────────────────────────────────────────────────────
// Halls (§E3) — PeepSo Groups projected through BCC's union-hall lens.
//
// Single-graph rule (LOCKED): membership lives in PeepSo's
// peepso_group_members ledger. The only per-user state BCC stores is
// wp_usermeta.bcc_primary_hall_group_id. The `viewer_membership`
// block on each item is a server-side derivation (membership +
// primary-flag) — not a client-side join.
// ─────────────────────────────────────────────────────────────────────

/**
 * Membership block on a HallItem. `null` when the viewer is anonymous
 * (no session). Authenticated viewers always get a non-null block; the
 * `is_member` flag inside it is the actual membership state.
 */
export interface HallMembership {
  is_member: boolean;
  is_primary: boolean;
  /** ISO 8601 UTC. Only populated when is_member is true. */
  joined_at: string | null;
}

/**
 * What a Hall is about (contract §4.7 `GET /halls`, v1.260 topic Halls):
 * `"chain"`, a chain's Hall; `"topic"`, a subject such as DeFi.
 */
export type HallKind = "chain" | "topic";

/** A topic Hall's subject (§4.7, v1.260). */
export interface HallTopic {
  slug: string;
  /** The display name an admin gave it (the slug when it has none). Render verbatim. */
  label: string;
}

export interface HallItem {
  id: number;
  slug: string;
  /** Server-rendered name, e.g. "Cosmos Hall". */
  name: string;
  /** Chain slug (e.g. "cosmos"); null when the group carries no chain tag.
   *  Resolved server-side from the `_bcc_chain_tag` group meta via
   *  ChainRepository — NOT parsed from the display name. */
  chain: string | null;
  /**
   * v1.260 (topic Halls): `"chain"` (then `topic` is null), `"topic"` (then
   * `chain` is null and `validator_count` / `collection_count` are 0), or
   * `null` when the Hall has neither or the response could not read it:
   * show no kind-specific label then, and never guess one from the name or
   * slug. Optional: absent on a backend before v1.260.
   */
  hall_kind?: HallKind | null;
  /** A topic Hall's subject; `null` for a chain Hall or an unknown kind. Optional, as `hall_kind`. */
  topic?: HallTopic | null;
  member_count: number;
  /**
   * Indexed on-chain content for this Hall's chain. A Hall with one
   * member reads as dead; "261 validators" reads as somewhere worth
   * opening — and that is true on day one because the indexers already
   * populated it. `0` when the Hall has no chain or nothing is indexed
   * for it.
   *
   * ⚠ `collection_count` is not for display: it counts every collection
   * known on the chain, checked or not, also those with no page to open.
   * A number a visitor sees is the NFT group list's own total
   * (HallAllCollectionsLink).
   *
   * v1.NEXT (stopped networks): `validator_count` is `null` on the Hall of
   * a network that has stopped: show no figure, never a 0.
   */
  validator_count: number | null;
  collection_count: number;
  viewer_membership: HallMembership | null;
  links: {
    self: string;
  };
  /**
   * The Hall's community Card (§3.2.4), from the same builder as the
   * GET /groups items, so Explore ▸ Chain Halls shows the same card as every
   * other list. A chain Hall's card carries a `validators` stat (SA4 sends
   * it after `posts_7d`); a topic Hall's omits it. The card face orders a
   * Hall's row Members · Posts (7d) · Validators itself (CardFrontFace),
   * so the server's stat order doesn't decide it. Additive: absent on a
   * backend before it, and the tab then keeps its plain Hall panel.
   */
  card?: Card | null;
}

/** One entry in a Hall's validator preview (§4.7). */
export interface HallValidatorPreview {
  id: number;
  moniker: string;
  logo_url: string | null;
  /**
   * String, not number — delegated stake exceeds float precision.
   * Format for display; never do arithmetic on it client-side.
   */
  total_stake: string | null;
  delegator_count: number | null;
  uptime_30d: string | null;
  voting_power_rank: number | null;
  commission_rate: string | null;
}

/** One entry in a Hall's collection preview (§4.7). */
export interface HallCollectionPreview {
  id: number;
  name: string | null;
  image_url: string | null;
  /** F-187: the ipfs.io copy of an IPFS image, loaded if `image_url`
   *  fails; null otherwise. Optional only because a backend without
   *  F-187 omits it. Render through `FallbackImg`. */
  image_fallback_url?: string | null;
  contract_address: string;
}

/**
 * Offset pagination — Halls is a directory, not a stream (per §1.5
 * pagination contract; cursor pagination is reserved for the feed).
 */
export interface HallsPagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface HallsResponse {
  items: HallItem[];
  pagination: HallsPagination;
}

/**
 * Operator-authored chain identity for a Hall (contract v1.73, additive).
 *
 * This is a COMMUNITY / identity block, never financial: there is no price,
 * market-cap, or supply data here and none may be derived client-side. Every
 * content-authored field is nullable until an operator fills it in, and the
 * whole block is `null` for a chainless Hall. Older backends omit the key
 * entirely, so it is OPTIONAL on the response — treat `undefined` and `null`
 * identically (render nothing new).
 *
 * `color` is an operator-set hex accent, already sanitized server-side; the
 * frontend still revalidates it before use and only ever applies it as an
 * inline `style` value — never injected into a `<style>` block or innerHTML.
 * `description` is plain text (server `sanitize_textarea_field`) — render as
 * text, never as HTML.
 */
export interface ChainProfile {
  slug: string;
  name: string;
  /** Native token symbol (e.g. "ATOM"); null until set. */
  native_token: string | null;
  /** One of "cosmos" | "evm" | "solana" | "thorchain" | "polkadot" | "near". */
  chain_type: string;
  explorer_url: string | null;
  /** Operator-uploaded icon media; null until set. */
  icon_url: string | null;
  /** Operator-set hex accent; null until set. Validate before rendering. */
  color: string | null;
  /** Operator-authored "About this chain" plain-text prose; null/empty until set. */
  description: string | null;
}

/**
 * Detail response — a SUPERSET of a directory `HallItem`: every list
 * field, plus the chain-content previews the detail page renders above
 * the feed. Anything typed `HallItem` still accepts a detail response,
 * so shared renderers keep working.
 *
 * Both previews are capped server-side (6) and ordered by stake /
 * holder count. They are a "worth a look" teaser, NOT a directory —
 * link to `/explore/validators?chain=` and `/cards` for the full lists rather
 * than paginating here. Empty arrays (never null) when the Hall has no
 * chain or nothing is indexed.
 */
export interface HallDetailResponse extends HallItem {
  validators: HallValidatorPreview[];
  collections: HallCollectionPreview[];
  /**
   * Operator-authored chain identity (contract v1.73). OPTIONAL + nullable:
   * `undefined` on old backends that predate the block, `null` for a
   * chainless Hall. Additive — the page renders nothing new when absent.
   */
  chain_profile?: ChainProfile | null;
}

/**
 * POST /me/halls/:id/primary success shape. Carries the updated
 * viewer_membership block so a single cache patch reflects the new
 * `is_primary` state on every Hall card without a refetch.
 */
export interface SetPrimaryHallResponse {
  ok: true;
  group_id: number;
  /** Always populated (server only succeeds when the viewer is a member). */
  viewer_membership: {
    is_member: true;
    is_primary: true;
    joined_at: string | null;
  };
}

/**
 * DELETE /me/halls/primary success shape. Idempotent; clears the
 * pointer regardless of whether one was set.
 */
export interface ClearPrimaryHallResponse {
  ok: true;
  group_id: null;
}

/**
 * POST /me/halls/:id/membership success shape. Carries the updated
 * viewer_membership block so the detail page can patch its local
 * state without refetching the whole Hall.
 *
 * A new join is never primary (`is_primary: false`). The join is
 * idempotent, though: a member who joins again gets the same 200 with
 * their current state, so `is_primary` is `true` when this Hall is
 * already their primary (contract §4.7, F-664).
 */
export interface JoinHallResponse {
  ok: true;
  group_id: number;
  viewer_membership: {
    is_member: true;
    is_primary: boolean;
    joined_at: string | null;
  };
}

/**
 * DELETE /me/halls/:id/membership success shape. `primary_cleared`
 * is true when the user just left their own primary Hall: the server
 * clears `bcc_primary_hall_group_id` once PeepSo has accepted the leave.
 * Idempotent: leaving a Hall you are not in returns the same shape.
 */
export interface LeaveHallResponse {
  ok: true;
  group_id: number;
  primary_cleared: boolean;
  viewer_membership: {
    is_member: false;
    is_primary: false;
    joined_at: null;
  };
}

// ─────────────────────────────────────────────────────────────────────
// Holder Groups (§4.7.1) — NFT-gated PeepSo groups.
//
// Backend term: "holder groups." Frontend label: "Communities."
// Wire/type names stay aligned with the backend (HolderGroup*) so a
// debug session can match a JSON response field to its TS shape without
// translation. UI labels live in the components, not in the types.
//
// Three buckets in the GET response — the server has already filtered
// each row into exactly one of them; the frontend MUST NOT re-bucket
// client-side (privacy gate is server-authoritative per §S / §A2):
//   - joined          — viewer is a current member
//   - eligible_to_join — viewer holds the gating NFT but isn't a member
//   - opted_out       — viewer left (`opt_out_kind: "left"`, may rejoin)
//                       or was mod-removed (`"removed"`, may not)
// ─────────────────────────────────────────────────────────────────────

/**
 * Group verification badge (server-authoritative copy per §A2).
 * `label` MUST be rendered verbatim — never abbreviate to "Verified"
 * alone. Contract §4.7.1 line 1460 explicitly bans the abbreviation.
 */
export interface GroupVerification {
  kind: "on_chain";
  label: string;
}

/**
 * Group context block on a `FeedItem` (§3.3 v1.5).
 *
 * Present when the post is a wall post inside a PeepSo group; omitted
 * for non-group posts. `verification` is null for non-NFT-gated kinds
 * (system / user / hall) and populated for NFT-gated holder groups.
 *
 * `type` reuses the same union as `GroupDiscoveryItem.type` — same
 * server-side enum (`GroupType` on the backend), no parallel string
 * literal union.
 */
export interface GroupBlock {
  /** group_id — matches §4.7.x endpoint paths. */
  id: number;
  type: GroupDiscoveryType;
  verification: GroupVerification | null;
  /**
   * Display name of the group (contract v1.67). Present ONLY when the
   * viewer may know the group exists — a non-secret group, or one the
   * viewer is a member of. For a secret group a non-member/anon viewer
   * receives just `{id,type,verification}` (no `name`/`link`), so this
   * is additive-optional and the attribution line is suppressed when
   * absent (§S privacy: the server decides visibility, not the client).
   */
  name?: string;
  /**
   * Server-built relative route to the group (contract v1.68):
   * `/halls/{slug}` for halls, else `/communities/{slug}`. Rendered VERBATIM
   * — the block carries no slug, so the frontend never constructs this
   * URL itself. Paired with `name` (see visibility note above); may be
   * absent even when `name` is present, in which case the attribution
   * renders as plain text rather than a broken link.
   */
  link?: string;
}

/**
 * Per-group activity block (anti-ghost-town signal). Heat thresholds
 * are server-tuned via the `bcc_group_heat_thresholds` filter — the
 * frontend renders the bucket but doesn't compute it (§S no-business-
 * logic rule).
 *
 * Note: the contract doc (§4.7.1 lines 1465–1469) reserves an
 * `active_members_last_7d` field for v2.5 — the current backend does
 * NOT emit it. When the backend starts emitting it, widen this type.
 *
 * Unreadable counts: activity counts leave out posts moderation has
 * hidden. When the server can't read that list it sends no numbers —
 * `posts_last_7d`, `heat`, `heat_label` and `last_activity_at` all null —
 * rather than a guess. Null means "unknown": render no number and no heat
 * label (never 0, never "Quiet"), and sort the row after known ones.
 * Read it through components/groups/group-activity.ts.
 */
export interface GroupActivity {
  /** Null when the server couldn't count (see above). */
  posts_last_7d: number | null;
  /** ISO 8601 UTC. Null when no posts in window, timestamp invalid, or unreadable. */
  last_activity_at: string | null;
  /** Null when the server couldn't count (see above). */
  heat: "cold" | "warm" | "hot" | null;
  /**
   * Server-authoritative display string for the heat bucket
   * ("Hot" / "Warm" / "Quiet" by default; filterable server-side via
   * `bcc_group_heat_label`). Frontend renders verbatim per §A2 — no
   * client-side `heat === "hot" ? "Hot" : ...` mapping. Null with `heat`.
   */
  heat_label: string | null;
}

/**
 * One holder-group row. Same shape across all three buckets in the GET
 * response — the bucket name is the only thing that distinguishes
 * "joined" from "eligible" from "opted_out."
 */
export interface HolderGroupItem {
  group_id: number;
  slug: string;
  name: string;
  member_count: number;
  collection: {
    /** Chain slug (e.g. "ethereum"). Null when chain row missing. */
    chain: string | null;
    /** Always populated — the gate config requires it. */
    contract: string;
    name: string | null;
    image_url: string | null;
    /** F-187: the ipfs.io copy of an IPFS image, loaded if `image_url`
     *  fails; null otherwise. Optional only because a backend without
     *  F-187 omits it. Render through `FallbackImg`. */
    image_fallback_url?: string | null;
  };
  verification: GroupVerification;
  activity: GroupActivity;
  /**
   * F-158. Present ONLY on `opted_out` rows: `"left"` means the viewer
   * left it themselves and an explicit Join is allowed (eligibility
   * still applies); `"removed"` means a moderator removed them and a
   * Join is refused. Absent (an older backend) is treated as
   * `"removed"`, so no Join is offered.
   */
  opt_out_kind?: "left" | "removed";
}

/** GET /me/holder-groups — three pre-bucketed lists. */
export interface MyHolderGroupsResponse {
  joined: HolderGroupItem[];
  eligible_to_join: HolderGroupItem[];
  opted_out: HolderGroupItem[];
}

/**
 * One delegator-community row of GET /me/validator-groups (§4.7.8). The
 * shape mirrors `HolderGroupItem` with `validator_stats` in place of
 * `collection`. Only the `validator_stats` fields the list reads are
 * declared (`GroupValidatorStats`); the server also sends status,
 * commission, total stake and delegator count. The block is typed nullable
 * because the group detail's is (a validator not yet indexed).
 */
export interface ValidatorGroupItem {
  group_id: number;
  slug: string;
  name: string;
  member_count: number;
  validator_stats: GroupValidatorStats | null;
  verification: GroupVerification;
  activity: GroupActivity;
  /**
   * Present ONLY on `opted_out` rows (v1.95): `"left"` means the viewer left
   * and an explicit Join is allowed; `"removed"` means a moderator removed
   * them and a Join is refused. Absent is treated as `"removed"`.
   */
  opt_out_kind?: "left" | "removed";
}

/**
 * GET /me/validator-groups — three pre-bucketed lists, none re-bucketed
 * client-side. A community whose delegation check could not be completed
 * is OMITTED from `eligible_to_join`: absence is not ineligibility.
 */
export interface MyValidatorGroupsResponse {
  joined: ValidatorGroupItem[];
  eligible_to_join: ValidatorGroupItem[];
  opted_out: ValidatorGroupItem[];
}

/**
 * One row of GET /me/collection-stances/panel (§4.31, v1.32) — a
 * collection the viewer's linked wallets hold, with the state that
 * decides which button pair renders:
 *   - state "live"     → verified + community exists → Join community
 *                        (drives the existing POST /me/holder-groups/
 *                        {group_id}/join)
 *   - state "waitlist" → not yet activated → Join the waitlist
 * `viewer_stance` is the viewer's current declaration (toggleable);
 * `waitlist_count` is public social proof. Collections the operator
 * hid or the community soft-hid never appear here.
 */
export interface CollectionStancePanelItem {
  chain_id: number;
  chain_slug: string;
  contract_address: string;
  name: string | null;
  image_url: string | null;
  /** F-165: when `image_url` is an IPFS image on the configured
   *  gateway, the public ipfs.io copy to load if it fails; null otherwise.
   *  Optional only because a backend without F-165 omits it. Render through
   *  `FallbackImg`, never a key-added or proxied URL. */
  image_fallback_url?: string | null;
  collection_verified: boolean;
  state: "live" | "waitlist";
  group_id: number | null;
  waitlist_count: number;
  viewer_stance: "waitlist" | "spam" | null;
}

/**
 * Why an empty `items` array is not self-explanatory.
 *
 * The panel used to return `items` alone. When the backend could not read a
 * wallet's holdings it sent `items: []`, and this UI rendered that as a
 * verdict — "No collections detected in your linked wallets yet." A provider
 * outage was shown to the user as a fact about their wallet.
 *
 *   complete    every source finished; an empty list is TRUSTWORTHY
 *   partial     at least one source did not finish; ABSENCE PROVES NOTHING
 *   unavailable nothing finished; no determination was possible
 *
 * Only `complete` licenses "you hold nothing".
 *
 * ⚠ OPTIONAL ON PURPOSE, and not nullable. It is absent only when an older
 * backend is still deployed, which makes either deployment order safe; `null`
 * is not a member of the vocabulary because a nullable status would bring
 * back the very ambiguity the field exists to remove.
 *
 * Pinned byte-for-byte against the backend in
 * `src/lib/api/__contracts__/collection-stance-panel.contract.json`.
 */
export type CollectionHoldingsStatus = "complete" | "partial" | "unavailable";

export interface CollectionStancePanelResponse {
  items: CollectionStancePanelItem[];
  holdings_status?: CollectionHoldingsStatus;
}

/** POST /me/collection-stances body + success echo. */
export interface SetCollectionStanceRequest {
  chain_id: number;
  contract_address: string;
  stance: "waitlist" | "spam";
}

export interface CollectionStanceResponse {
  chain_id: number;
  contract_address: string;
  stance: "waitlist" | "spam" | null;
}

/**
 * POST /me/holder-groups/:id/join success.
 * `code` distinguishes a fresh join from an idempotent re-join; both
 * are 200, callers may surface a different toast per code.
 */
export interface JoinHolderGroupResponse {
  joined: true;
  group_id: number;
  code: "ok" | "already_member";
}

/**
 * POST /me/holder-groups/:id/leave success.
 * No `viewer_membership` block (unlike Halls) because holder groups
 * have no primary-pointer concept — just join/leave with TTL'd opt-out.
 */
export interface LeaveHolderGroupResponse {
  left: true;
  group_id: number;
}

/**
 * POST /me/validator-groups/:id/join success. Both codes are 200, same
 * shape as the holder-group join.
 */
export interface JoinValidatorGroupResponse {
  joined: true;
  group_id: number;
  code: "ok" | "already_member";
}

/** POST /me/validator-groups/:id/leave success. */
export interface LeaveValidatorGroupResponse {
  left: true;
  group_id: number;
}

/** GET /me/holder-groups/preferences. */
export interface HolderGroupPreferences {
  auto_join: boolean;
}

/**
 * POST /me/groups/:id/join success (§4.7.3 plain group membership).
 * Residual case for non-NFT, non-Hall PeepSo groups. Closed/secret
 * groups are rejected server-side with `bcc_permission_denied` —
 * surface `error.message` verbatim (it points at PeepSo's request
 * flow), never substitute a generic 403 string.
 */
export interface JoinPlainGroupResponse {
  joined: true;
  group_id: number;
}

/**
 * POST /me/groups/:id/leave success (§4.7.3).
 * Owners are rejected with `bcc_permission_denied`; render
 * `error.message` verbatim.
 */
export interface LeavePlainGroupResponse {
  left: true;
  group_id: number;
}

/**
 * Privacy mode for the community create flow. Four canonical modes:
 *
 *   - open    — anyone signed in can join; feed reads publicly
 *   - closed  — discoverable, but admin approves each join
 *   - secret  — invite-only; hidden from /communities discovery
 *   - trust   — open join gated on a reputation-score threshold
 *               (paired with `trust_min`: 25 | 50 | 75)
 *
 * Each mode is IMMUTABLE after creation — the choice locks at the
 * moment of `POST /me/groups`.
 */
export type CommunityPrivacy = "open" | "closed" | "secret" | "trust";

/**
 * V1.6 — POST /me/groups payload for creating a plain peepso-group.
 * Server validates name (3–100 chars), description (≤2000 chars),
 * privacy (one of four CommunityPrivacy modes), and trust_min when
 * privacy=trust (must be 25, 50, or 75).
 *
 * `chain` is REQUIRED and IMMUTABLE — the chain tag locks at creation
 * and can't be changed later. The /communities chain filter joins on
 * `_bcc_chain_tag` post_meta so a tagged community surfaces when its
 * chain is selected in the discovery dropdown. Slug must match an
 * active row in `bcc_onchain_chains`.
 */
export interface CreatePlainGroupRequest {
  name: string;
  description?: string;
  privacy?: CommunityPrivacy;
  /** Required when privacy === 'trust'; one of 25 | 50 | 75. */
  trust_min?: 25 | 50 | 75;
  chain: string;
}

/** Server response for POST /me/groups (HTTP 201 on success). */
export interface CreatePlainGroupResponse {
  group_id: number;
  slug: string;
  name: string;
  privacy: CommunityPrivacy;
  /** Slug of the chain tag the community was locked to at creation. */
  chain_tag: string;
  /**
   * Trust threshold the join is gated on. Non-null only when
   * `privacy === 'trust'`; null for the other three modes.
   */
  trust_min: 25 | 50 | 75 | null;
}

/**
 * CL-FN06 — POST /me/groups/:id/post-policy success. Echoes the
 * policy's post-write value (server truth; render this, don't assume
 * the request landed as sent).
 */
export interface SetGroupPostPolicyResponse {
  ok: true;
  public_all_members_enabled: boolean;
}

// ─────────────────────────────────────────────────────────────────────
// Rank Phase 7 (contract v1.62, §21.2–§21.4) — community custody,
// ranked Hall feed, mentor listing. All additive: every new field is
// optional so the FE stays correct against the pre-Phase-7 prod
// backend (which never emits them).
// ─────────────────────────────────────────────────────────────────────

/**
 * §21.2 — stable machine deny reason on a 403 `bcc_forbidden` from
 * `POST /me/groups` (create) rides in `error.data.reason`. Copy is
 * authored at the call site per §γ; unknown values must fall back to
 * generic copy, never crash.
 */
export type CommunityCustodyDenyReason =
  | "suspended"
  | "new_member"
  | "below_neutral"
  | "in_recovery"
  | "cap_reached"
  | "cooldown_active";

/**
 * §21.2 — giver-side deny reasons on `POST /me/groups/{id}/transfer`
 * (403 `bcc_forbidden`, `error.data.reason`). The giver chain checks
 * suspension / New Member / recovery only — cap + cooldown never block
 * GIVING a community away.
 */
export type TransferGiverDenyReason = "suspended" | "new_member" | "in_recovery";

/**
 * §21.2 — receiver-side deny reason on the transfer route (403
 * `bcc_forbidden`, `error.data.reason`). Custody hardening collapsed
 * the former six-way receiver breakdown into ONE opaque reason: the
 * server no longer discloses WHY a target member is ineligible (a
 * privacy property — the owner shouldn't learn the receiver's rank,
 * standing, recovery, or cap state). Still prefixed `receiver_` so one
 * 403 channel serves both parties.
 */
export type TransferReceiverDenyReason = "receiver_ineligible";

/** Request body for POST /me/groups/{id}/transfer. */
export interface TransferCommunityRequest {
  /** Must ALREADY be an active member of the group (consent proxy). */
  to_user_id: number;
}

/** Success payload for POST /me/groups/{id}/transfer. */
export interface TransferCommunityResponse {
  ok: true;
  group_id: number;
  new_owner_id: number;
}

/**
 * §21.3 — Hall feed channel selector. A Hall carries TWO feeds:
 * `main` (any member posts; EXCLUDES ranked posts) and `ranked`
 * (Journeyman+ AND tier ≥ Neutral post; everyone reads). Anything but
 * the literal "ranked" collapses to "main" server-side, so omitting
 * the param entirely is the canonical "main" spelling on the wire.
 */
export type HallFeedChannel = "main" | "ranked";

/**
 * §21.3 — deny reasons on a 403 `bcc_forbidden` when posting with
 * `hall_feed: "ranked"` (`error.data.reason`). A ranked post targeting
 * a non-Hall group is a 400 `bcc_invalid_request` instead (shape
 * error, not a capability gate).
 */
export type RankedFeedDenyReason =
  | "suspended"
  | "new_member"
  | "below_journeyman"
  | "below_neutral"
  | "in_recovery";

/**
 * §21.4 — mentor-listing eligibility deny reason on
 * `GET /me/profile-prefs` (`mentor_eligibility_reason`). Null while
 * eligible; the listing pauses LIVE when any condition fails — there
 * is no materialized flag to un-stick.
 */
export type MentorEligibilityReason =
  | "suspended"
  | "new_member"
  | "below_veteran"
  | "below_trusted"
  | "in_recovery";

// ─────────────────────────────────────────────────────────────────────
// §4.7.2 — Profile Groups Tab (`GET /users/{slug}/groups`)
//
// Cross-kind list of groups the target user is an active member of
// (holder + hall + user + system). Each row carries server-built
// action URLs (varying by `type`) and viewer-aware `permissions` per
// §A4 / §N7. V1 frontends may hardcode endpoint paths; V1.5 will
// switch to following `actions[].url`.
// ─────────────────────────────────────────────────────────────────────

/** Server-built action endpoint pointer (per §A2). */
export interface GroupActionUrl {
  url: string;
}

export interface GroupActions {
  join: GroupActionUrl;
  leave: GroupActionUrl;
}

/**
 * Single permission entry (per §A4 / §N7). `unlock_hint` is the
 * server-authoritative copy when `allowed === false` — render
 * verbatim, never substitute.
 */
export interface GroupPermissionEntry {
  allowed: boolean;
  unlock_hint: string | null;
  /**
   * Stable machine-readable reason. Known values per contract §4.7.2:
   * `already_member`, `not_self`, `not_eligible`, `requires_approval`,
   * `invite_only`. Unknown values are tolerated for forward compat.
   */
  reason_code: string | null;
}

export interface GroupPermissions {
  can_join: GroupPermissionEntry;
  can_leave: GroupPermissionEntry;
}

/**
 * One row in `GET /users/:slug/groups`. Same shape across all four
 * group kinds — `type` discriminates which action URLs in `actions{}`
 * point at, and `verification` is null for non-NFT kinds.
 *
 * Reuses `GroupDiscoveryType` / `GroupDiscoveryPrivacy` / `GroupVerification`
 * declared elsewhere — same backend enums (`GroupType`, `PeepSoPrivacy`,
 * `GroupVerification`) apply across §4.7.x.
 */
export interface UserGroupItem {
  group_id: number;
  slug: string;
  name: string;
  type: GroupDiscoveryType;
  /**
   * Server-authoritative display string for the `type` enum
   * ("On-Chain Holders" / "Hall" / "System" / "Group" by default;
   * filterable via `bcc_group_type_label`). Frontend renders verbatim
   * per §A2 — no client-side enum→label mapping.
   */
  type_label: string;
  member_count: number;
  privacy: GroupDiscoveryPrivacy;
  verification: GroupVerification | null;
  actions: GroupActions;
  permissions: GroupPermissions;
}

/** GET /users/:slug/groups response. No pagination per contract. */
export interface UserGroupsResponse {
  items: UserGroupItem[];
}

// ─────────────────────────────────────────────────────────────────────
// User Albums (§3.1 Photos → Albums sub-tab) — read-only view of a
// member's PeepSo photo albums. Privacy filter happens server-side so
// non-visible rows never reach the frontend; `privacy_label` is the
// caller-facing chip on tiles the viewer can see.
// ─────────────────────────────────────────────────────────────────────

/**
 * Album privacy slug — same vocabulary as MemberPrivacy enums so
 * one render branch covers both surfaces.
 *   public         = visible to everyone (anon + members)
 *   site_members   = visible to logged-in viewers
 *   friends_only   = legacy PeepSo level 30. peepso-friends is removed,
 *                    so the server treats it as owner-only. No UI
 *                    offers it.
 *   only_me        = visible to owner only (frontend never sees these
 *                    rows when viewing someone else's profile)
 */
export type AlbumPrivacy =
  | "public"
  | "site_members"
  | "friends_only"
  | "only_me";

/**
 * One album row from GET /users/:handle/albums.
 *
 * `cover_url` is `""` when the album has no cover photo set OR when
 * the cover lives on S3 and the V1 PHP resolver can't construct a URL
 * for it; the frontend falls back to a stylized empty-cover tile in
 * both cases.
 */
export interface UserAlbum {
  id: number;
  title: string;
  description: string | null;
  photo_count: number;
  cover_url: string;
  privacy: AlbumPrivacy;
  /**
   * Server-authoritative display label ("Public" / "Members" /
   * "Friends" / "Private"; filterable via `bcc_album_privacy_label`).
   * Frontend renders verbatim per §A2 — no client-side enum→label
   * mapping.
   */
  privacy_label: string;
  /**
   * True for PeepSo's auto-created albums (Stream, Profile, Cover).
   * The UI surfaces these the same as user-created albums; the flag
   * is plumbed through for downstream sorting / filtering features.
   */
  is_system_album: boolean;
  /** MySQL TIMESTAMP string from peepso_photos_album.pho_created. */
  created_at: string;
}

/** GET /users/:slug/albums response. No pagination per contract — the
 *  server caps the result set at PeepSoAlbumRepository's bounded query. */
export interface UserAlbumsResponse {
  items: UserAlbum[];
}

/**
 * A photo id on the wire: text, or a number from an older server. Read it
 * with `exactPhotoId()` (lib/api/photo-id), never `Number()`: PeepSo's photo
 * ids are larger than `Number.MAX_SAFE_INTEGER`.
 */
export type WirePhotoId = string | number;

/**
 * One photo row from GET /users/:handle/albums/:id/photos.
 *
 * `photo_url` is `""` when the photo lives on S3 and V1's PHP resolver
 * can't construct a URL for it — frontend gracefully omits the image.
 * `source_post` is null when the photo has no parent activity post
 * (rare; only when the post was deleted out from under the album row).
 */
export interface AlbumPhoto {
  id: WirePhotoId;
  photo_url: string;
  source_post: {
    id: number;
    url: string;
  } | null;
}

/** GET /users/:slug/albums/:id/photos response. */
export interface AlbumPhotosResponse {
  items: AlbumPhoto[];
}

// ─────────────────────────────────────────────────────────────────────
// User Endorsements (§J.6 given direction) — pages this user has
// endorsed. Distinct from AttestationRoster (received direction).
// Anonymous-readable per §J trust-graph doctrine; tier + trust_score
// carried for the badge marker but the UI renders rows with equal
// visual weight regardless of tier (no leaderboard treatment).
// ─────────────────────────────────────────────────────────────────────

/**
 * One row from GET /users/:handle/endorsements. Mirrors the
 * `/endorsements/mine` shape — same hydration helper on the server
 * (`UserEndorsementsEndpoint::hydrate`).
 *
 * `created_at` is a MySQL UTC datetime string (`YYYY-MM-DD HH:MM:SS`)
 * per the WordPress `endorsement_created_at` column convention;
 * `formatRelativeTime` normalizes at the boundary.
 */
export interface UserEndorsementItem {
  id: number;
  page_id: number;
  page_title: string;
  page_url: string;
  avatar_url: string;
  trust_score: number | null;
  tier: string;
  weight: number;
  context: string;
  reason: string | null;
  created_at: string | null;
}

/** GET /users/:handle/endorsements response. */
export interface UserEndorsementsResponse {
  items: UserEndorsementItem[];
  total: number;
}

// ─────────────────────────────────────────────────────────────────────
// User Follows (§3.1 Watching tab) — paginated lists of the people a
// member is being watched by (followers) and the people they're
// keeping tabs on (following). Same `MemberSummary` shape as the
// /members directory + /groups/:id/members so the row rendering is
// homogeneous across surfaces.
//
// Privacy: when `watching_hidden` is set on the target's profile,
// non-self viewers get 403 `bcc_permission_denied` with the
// reason_code surfaced in the error body — the frontend renders the
// "watching is private" empty-state instead of treating it as failure.
// ─────────────────────────────────────────────────────────────────────

export interface UserFollowsResponse {
  /**
   * §4.4 — each row is now the full member `Card` view-model (with the
   * `member_dossier` block) so the watching panels render the canonical
   * CardFactory trading card, identical to /members and the entity
   * watchers panel. `CardWatchersResponse` aliases this type.
   */
  items: Card[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
    has_more: boolean;
  };
}

// ─────────────────────────────────────────────────────────────────────
// Entity card tabs (§Phase 2 entity tab parity) — Reviews / Disputes /
// Watchers panels on /v, /p, /c. Backend mirrors the user-side
// architecture: same pagination shape, same MemberSummary hydration for
// authors / flaggers / watchers — just filtered by card target instead
// of by user.
// ─────────────────────────────────────────────────────────────────────

/**
 * The three entity-card kinds the §Phase 2 tab endpoints accept.
 * Wire shape mirrors the §J.6 target_kind taxonomy.
 */
export type EntityCardKind = "validator_card" | "project_card" | "creator_card";

/**
 * Target kinds `/entities/{kind}/{id}/reviews` accepts (v1.48).
 * `user_profile` reads a member's RECEIVED reviews — its id is the RAW
 * user id (the server translates to the member's self-page). Public,
 * like entity reviews; `reviews_hidden` governs only the written list
 * on /users/{handle}/reviews.
 */
export type ReviewTargetKind = EntityCardKind | "user_profile";

/**
 * One row in `/entities/{kind}/{id}/reviews`. Author is the full
 * MemberSummary so the panel renders a real operator card per row
 * (avatar, handle, rank, trust score) — same shape /members directory
 * uses. Grade is server-resolved per §A2.
 */
export interface CardReview {
  id: number;
  /** The letter for the reviewer's choice: A is trust, C is caution. */
  grade: "A" | "C";
  text: string;
  posted_at_label: string;
  author: MemberSummary;
  /**
   * F-345 — the reviewed party's ONE public response, or null. Optional
   * until bcc-trust #686 is deployed everywhere: absent reads as "no
   * reply", exactly like null.
   */
  reply?: ReviewReply | null;
  /**
   * v1.174 — the VIEWER's own reply after the page changed hands: no
   * longer the page's response, shown to its author only, deletable, not
   * editable. Absent or null = none.
   */
  viewer_stale_reply?: ReviewReply | null;
  /** F-345 — viewer-scoped. Absent = no composer (same as a denial). */
  permissions?: { can_reply?: CardPermissionEntry };
}

/**
 * F-345 — the reviewed party's ONE public response to a review (contract
 * "Replies (v1.159, F-345)"). One per review, no thread: it takes no
 * comments or reactions.
 *
 * `feed_id` ("feed_<act_id>") is only the REPORT target (its number goes to
 * POST /me/reports as `feed_item`); no feed shows a reply.
 *
 * `permissions` is server-decided per viewer; the client never compares
 * `author` with the viewer. The reply shown is always the one whose author
 * currently answers for the page — a stale reply (the page changed hands)
 * comes back as `reply: null` for everyone (its author sees it as
 * `viewer_stale_reply`, v1.174), and the current party gets `can_reply`.
 *   - can_edit:   author in good standing (not_author · sender_restricted)
 *   - can_delete: author, not gated on suspension (not_author)
 *   - can_report: signed in, not the author, not restricted
 *                 (sign_in_required → hint "Sign in to report." · own_reply ·
 *                 sender_restricted)
 * Ships with `reply` itself, so it is always present on a reply.
 *
 * Who it is from (SA5, page-attributed replies): `author_kind` "member"
 * (or absent: today's backend sends none) carries `author`; "page" carries
 * `page` and NO `author` key: the reply is shown as the page's own
 * response, because the author's profile level doesn't admit this viewer.
 * Render the page's name and avatar, link the page; never read person
 * fields from it. Only on `/entities/{kind}/:id/reviews`, only in `reply`.
 */
export type ReviewReply = ReviewReplyMember | ReviewReplyPage;

interface ReviewReplyShared {
  id: number;
  body: string;
  posted_at: string;
  edited_at: string | null;
  feed_id: string;
  permissions: {
    can_edit: CardPermissionEntry;
    can_delete: CardPermissionEntry;
    can_report: CardPermissionEntry;
  };
}

export interface ReviewReplyMember extends ReviewReplyShared {
  author_kind?: "member";
  author: MemberSummary;
}

export interface ReviewReplyPage extends ReviewReplyShared {
  author_kind: "page";
  page: ReviewReplyPageAuthor;
}

/** The reviewed page itself (the card the tab sits on). */
export interface ReviewReplyPageAuthor {
  id: number;
  card_kind: "validator" | "project" | "creator";
  name: string;
  handle: string;
  /** The crest image, or "" when none. */
  avatar_url: string;
}

/** POST|PATCH /reviews/{id}/reply body. 1–1000 chars after trim. */
export interface ReviewReplyRequest {
  body: string;
}

/** POST (201) | PATCH (200) /reviews/{id}/reply response. */
export interface ReviewReplyResponse {
  reply: ReviewReply;
}

/** DELETE /reviews/{id}/reply response. */
export interface DeleteReviewReplyResponse {
  deleted: true;
}

/** GET /entities/{kind}/{id}/reviews response. */
export interface CardReviewsResponse {
  items: CardReview[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

// CardDispute / CardDisputesResponse removed — the entity Disputes tab
// (GET /entities/{kind}/{id}/disputes) was retired 2026-07-08. Active-
// dispute context for an entity now lives in the §J negative-signals
// summary on the card view-model.

/**
 * GET /entities/{kind}/{id}/watchers response. Same shape as
 * UserFollowsResponse (offset-based, MemberSummary rows) so the panel
 * reuses the list/grid toggle pattern. Empty for unclaimed cards (no
 * graph anchor — see CardWatchersService).
 */
export type CardWatchersResponse = UserFollowsResponse;

/** PATCH /me/holder-groups/preferences body. */
export interface HolderGroupPreferencesPatch {
  auto_join: boolean;
}

/**
 * PATCH /me/holder-groups/preferences response.
 *
 * `reconciled.joined` reflects the immediate sync sweep when the user
 * just toggled auto_join ON — the server runs the reconcile inline so
 * the user doesn't wait for the next cron tick. When toggling OFF,
 * both fields are 0 (no work to do).
 */
export interface HolderGroupPreferencesUpdateResponse {
  auto_join: boolean;
  reconciled: {
    joined: number;
    skipped: number;
  };
}

// ─────────────────────────────────────────────────────────────────────
// Groups Discovery (§4.7.4) — cross-kind community browse.
//
// Anonymous OR Bearer. Server filters out `secret` privacy and ranks by
// activity: posts in the last 7 days DESC, member_count DESC, then the
// newest group (id DESC). Being verified is NOT a sort key (contract
// §4.7.4 and its v1.NEXT entry; F-631). The client renders the order it
// is given and never re-sorts. Closed groups
// appear with name + member_count visible; their content stays private
// at PeepSo's layer. `verification` is null for non-NFT-gated groups
// (system/user/hall kinds); when present, render `label` verbatim.
// ─────────────────────────────────────────────────────────────────────

/**
 * Group kind discriminator (matches GroupType enum on the backend).
 *
 *   - "nft"    — NFT-gated holder group (always carries verification block)
 *   - "hall"   — chain Hall (browse via /halls/[slug])
 *   - "system" — system-managed group (membership-everyone or similar)
 *   - "user"   — user-created PeepSo group
 *   - "validator" — delegator community for a validator page. Joining
 *                 is verified live via POST /me/validator-groups/:id/join,
 *                 never the plain group join (which 400s on this kind).
 */
export type GroupDiscoveryType = "nft" | "hall" | "system" | "user" | "validator";

/**
 * Privacy level. `secret` is documented for completeness but the
 * discovery endpoint excludes secret groups server-side, so callers
 * should never see it in this response.
 */
export type GroupDiscoveryPrivacy = "open" | "closed" | "secret";

/**
 * Market-data block for NFT-gated discovery cards (§4.7.4). Drives
 * the flip-card "back" surface.
 *
 * Two parallel sets of fields:
 *   - **Raw values** (`floor_price`, `unique_holders`, etc.) — preserved
 *     for sorting, charts, future tooling. Each independently nullable
 *     since the upstream fetch can leave any column unpopulated.
 *     Currency-bearing fields are strings (full decimal precision).
 *   - **`*_display` strings** — server-pre-formatted for direct
 *     rendering per §A2 / §S. Frontend renders verbatim — no client-
 *     side number-formatting decisions. Em-dash (`"—"`) when the
 *     underlying value is missing/zero so "0.00 STARS" never surfaces
 *     as a fake-low signal.
 *
 * `distribution_pct` is the server-computed `holders / supply * 100`
 * (rounded), exposed as a number alongside `holders_display` for any
 * downstream chart use. Frontend never recomputes this client-side.
 */
export interface CollectionStats {
  token_standard: string | null;
  total_supply: number | null;
  unique_holders: number | null;
  floor_price: string | null;
  floor_currency: string | null;
  total_volume: string | null;
  listed_percentage: number | null;
  royalty_percentage: number | null;
  distribution_pct: number | null;
  /** Gate threshold (NFTs required to qualify for the holder group). */
  min_balance: number | null;
  floor_display: string | null;
  volume_display: string | null;
  holders_display: string | null;
  supply_display: string | null;
  listed_display: string | null;
  royalty_display: string | null;
  /** "1 NFT" / "5 NFTs" — server-formatted gate threshold. */
  min_balance_display: string | null;
  /**
   * Canonical marketplace link for the underlying NFT collection.
   * `null` when the chain isn't mapped server-side (Solana, NEAR, and
   * the long-tail cosmos chains in V1). Frontend renders the URL with
   * `target="_blank" rel="noopener noreferrer"` and stops propagation
   * on click so opening the marketplace doesn't flip the card back.
   */
  marketplace: { url: string; label: string } | null;
}

export interface GroupDiscoveryItem {
  group_id: number;
  slug: string;
  name: string;
  type: GroupDiscoveryType;
  member_count: number;
  privacy: GroupDiscoveryPrivacy;
  /**
   * Server-authoritative verification badge. Null on non-verified
   * groups; when present, render `label` verbatim per contract §4.7.1
   * line 1460 (banned from abbreviation to "Verified" alone).
   */
  verification: GroupVerification | null;
  /**
   * Plain-text group description (post body, tag-stripped, truncated
   * to ~200 chars with em-dash ellipsis). Null when the group has no
   * description. Applies to all kinds.
   */
  description: string | null;
  /**
   * Cover-art URL (per §4.7.4). NFT-type cards return their underlying
   * collection's image_url; non-NFT kinds return null in V1 (the
   * frontend renders an initials block as fallback). PeepSo group
   * avatars for non-NFT kinds is V1.5.
   */
  image_url: string | null;
  /** F-187: the ipfs.io copy of an IPFS image, loaded if `image_url`
   *  fails; null otherwise. Optional only because a backend without
   *  F-187 omits it. Render through `FallbackImg`. */
  image_fallback_url?: string | null;
  /**
   * Market-data block for NFT cards. Null for `hall`/`system`/`user`
   * kinds — there's no equivalent for those.
   */
  collection_stats: CollectionStats | null;
  activity: GroupActivity;
  /**
   * Chain-tag slug the group is bound to (e.g. "cosmos", "akash").
   * Resolved server-side from either `_bcc_gate_chain_id` (NFT holder
   * groups) or `_bcc_chain_tag` (user-created plain groups). Null when
   * the group has no chain tag (Halls, legacy untagged groups).
   * Lookup label via `COMMUNITY_CHAIN_CATALOG.find(o => o.slug === tag)`.
   */
  chain_tag: string | null;
  /**
   * BCC reputation-score threshold required to join. Set only on plain
   * groups created with privacy="trust"; null otherwise. Trust-gated
   * groups use PeepSo's open privacy under the hood, so `privacy` here
   * is "open" even when `trust_min !== null` — `trust_min` is the
   * canonical signal that the group is reputation-gated. Mirrors the
   * `CreatePlainGroupResponse.trust_min` wire shape.
   */
  trust_min: 25 | 50 | 75 | null;
  /**
   * §L5 polymorphic card view-model (card_kind "community") — the
   * server renders every discovery item as a full trading card so
   * /communities composes CardFactory directly. Carries the
   * `community_dossier` block (gate / verification / collection
   * stats / viewer_is_member).
   */
  card: Card;
}

/**
 * Same offset shape as HallsPagination (§1.5 contract). Kept as a
 * distinct interface so a future contract change to one surface
 * doesn't silently move the other.
 */
export interface GroupsDiscoveryPagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface GroupsDiscoveryResponse {
  items: GroupDiscoveryItem[];
  pagination: GroupsDiscoveryPagination;
}

// ─────────────────────────────────────────────────────────────────────
// Watching (§C2 — projection of PeepSo follows + bcc_pull_meta sidecar)
// ─────────────────────────────────────────────────────────────────────
//
// Renamed from "Binder" 2026-05-13 per the §1.1.1 additive-deprecation
// runway. The storage table retains its legacy physical name
// `bcc_pull_meta`; the logical concept is "watch metadata."

/**
 * WatchingItem — a single row in /me/watching.
 *
 * Identifier-only by default (§C2): no name/trust/tier/crest fields
 * here. To render a full card, either fetch the view-model via
 * `actions.view.href` (`GET /cards/:kind/:id`) or ask the list
 * endpoint to hydrate inline.
 *
 * v1.76 opt-in hydration: `GET /me/watching?include=cards` attaches a
 * fully-built `card` view-model to each row so a card surface renders
 * from one request instead of N+1 lookups. The default (no `include`)
 * stays identifier-only — the cheap read the CardGrid follow-map and
 * the watch CTAs rely on. Hydrated pages cap at `page_size=24`
 * server-side.
 *
 * Field semantics (locked, see WatchingService::buildItem doc):
 *   - card_handle         always set (bcc_handle)
 *   - card_slug           set when page-backed AND kind is recognized; null otherwise
 *   - card_id             always the followee user_id (NOT post_id)
 *   - is_resolved         true when page-backed (validator/project/creator)
 *   - is_legacy           true when no bcc_pull_meta sidecar (pre-V1 follow);
 *                         these MUST NOT be surfaced as recent watches
 *   - reputation_tier_at_watch  tier captured at watch time (snapshot).
 *                         Null for legacy follows OR when the followee was
 *                         risky-tier at watch time. Drives both the tile
 *                         color (`var(--tier-${...})`) and label.
 *   - reputation_tier_label_at_watch pre-rendered display string (§A2) — server picks
 *                         the label, frontend renders verbatim
 *   - watched_at          ISO 8601 UTC, or null when is_legacy
 */
export interface WatchingItemAction {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  href: string;
  idempotent: boolean;
  requires_auth: boolean;
}

/**
 * V1.6 watch dual-source discriminator. `peepso` items come from
 * PeepSo user→user follows (the legacy path — claimed pages + member
 * follows). `page` items come from `bcc_page_follows`, the BCC-owned
 * pre-claim placeholder follow table.
 *
 * The frontend MUST echo this value back to DELETE /me/watching/{id}
 * as the `source` query param because follow_id auto-increment ranges
 * overlap across the two tables. Optional during the V1.6 rollout —
 * absence implies 'peepso' (backward-compatible default).
 */
export type WatchingFollowSource = "peepso" | "page";

/** F-255 — the viewer's follow of a card / profile, as DELETE /me/watching takes it. */
export interface ViewerWatch {
  follow_id: number;
  source: WatchingFollowSource;
}

export interface WatchingItem {
  follow_id: number;
  follow_source?: WatchingFollowSource;
  card_kind: CardKind;
  is_resolved: boolean;
  card_id: number;
  card_handle: string;
  card_slug: string | null;
  page_id: number | null;
  reputation_tier_at_watch: ReputationTier | null;
  reputation_tier_label_at_watch: string | null;
  batch_id: string | null;
  watched_at: string | null;
  is_legacy: boolean;
  /**
   * v1.76 inline card view-model — present only when the request asked
   * for `include=cards`.
   *
   *   absent  → hydration was not requested (default identifier-only read)
   *   null    → hydration WAS requested but the target can't be built
   *             (deleted page, kind/id mismatch, unclaimed placeholder)
   *   Card    → renderable view-model, identical to /cards and /members rows
   *
   * `null` is the only availability discriminator for a card surface —
   * `is_resolved` means "page-backed", which is a different question.
   */
  card?: Card | null;
  links: {
    /** Frontend route for the card detail page. */
    card: string;
  };
  actions: {
    /** API endpoint to fetch the full Card view-model. */
    view: WatchingItemAction;
  };
}

export interface WatchCardResponse {
  status: "watched" | "already_watching";
  item: WatchingItem;
}

export interface UnwatchCardResponse {
  status: "unwatched";
  follow_id: number;
}

export interface WatchingPagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface WatchingResponse {
  items: WatchingItem[];
  pagination: WatchingPagination;
}

// ─────────────────────────────────────────────────────────────────────
// Posts (§D1 — composer write side, V1 status only)
// ─────────────────────────────────────────────────────────────────────

/** §D2 character cap on status posts — mirrored client-side for the counter. */
export const STATUS_POST_MAX_LENGTH = 500;

/** §D2 character cap on review bodies. */
export const REVIEW_BODY_MAX_LENGTH = 4000;

/** §D6 — blog excerpt bounds (Floor renders this; full body is unbounded server-side at 60k). */
export const BLOG_EXCERPT_MIN_LENGTH = 80;
export const BLOG_EXCERPT_MAX_LENGTH = 500;
export const BLOG_FULL_TEXT_MAX_LENGTH = 60_000;
/** §D6 — title cap on long-form posts. Mirrors PHP `PostsService::BLOG_TITLE_MAX_LENGTH`. */
export const BLOG_TITLE_MAX_LENGTH = 120;
/** §D6 — free-form tag caps. Mirrors `PostsService::BLOG_TAGS_MAX` + `BLOG_TAG_LEN_MAX`. */
export const BLOG_TAGS_MAX = 5;
export const BLOG_TAG_LEN_MAX = 24;
/** §D6 — chain-tag cap. Mirrors `PostsService::BLOG_CHAIN_TAGS_MAX`. */
export const BLOG_CHAIN_TAGS_MAX = 3;
/** §D6 — disclosure block caps. Mirrors the PHP-side constants. */
export const BLOG_DISCLOSURE_TICKERS_MAX = 20;
export const BLOG_DISCLOSURE_TICKER_LEN_MAX = 12;
export const BLOG_DISCLOSURE_NOTE_MAX = 500;
/** §D6 V1.5 — citation/sources caps. Mirrors `PostsService::BLOG_SOURCES_MAX` + `BLOG_SOURCE_LEN_MAX`. */
export const BLOG_SOURCES_MAX = 20;
export const BLOG_SOURCE_LEN_MAX = 280;

export type PostKind = "status" | "review" | "blog";

/**
 * §D6 blog category — the discriminator for "what kind of post is this."
 * Distinct axis from `PostKind` (which discriminates FeedItem body shape);
 * a `blog_excerpt` FeedItem always has one of these categories.
 *
 * Mirrors the PHP enum `app/Domain/Core/ValueObjects/BlogCategory`.
 */
export type BlogCategory =
  | "news"      // short-form, time-sensitive
  | "analysis"  // long-form research / deep dives (reputation builder)
  | "guide"     // actionable evergreen content
  | "opinion"   // author POV / editorial
  | "tools"     // product surveys / tool reviews
  | "events";   // conference recap / preview / coverage

/**
 * §D6 — chain-tag rendering payload. Hydrator resolves the join
 * `bcc_blog_chain_tags → bcc_onchain_chains` and ships the display
 * fields inline so cards/post pages render without a second fetch.
 */
export interface BlogChainTag {
  id: number;
  slug: string;
  name: string;
  /** Hex (#RRGGBB) for chip styling. Null when the chain row has no curated color. */
  color: string | null;
  /** Absolute URL to the chain logo. Null when missing. */
  icon_url: string | null;
}

/**
 * §D6 — author-declared disclosure block. Stored verbatim, rendered
 * as a fixed footer aside on the post. Empty disclosure renders
 * "NO DISCLOSURES" downstream — the silence is itself information.
 */
export interface BlogDisclosure {
  /** Uppercased symbols. ≤ 20 entries; each ≤ 12 chars. */
  tickers: string[];
  /** Free-text caveat. ≤ 500 chars. */
  note: string;
}

/**
 * §D6 blog-edit view-model — `GET /posts/{id}` (owner-only edit-read).
 *
 * The flat body fields the composer needs to hydrate `?edit=<id>` on a
 * cold load / deep link (not in the per-user blog feed cache, or a
 * DRAFT that never appears there at all), plus `status`. Deliberately
 * NOT a FeedItem: no reactions / social_proof / permissions / links —
 * and a draft has no `peepso_activities` row to back a FeedItem anyway.
 */
export interface BlogEditViewModel {
  wp_post_id: number;
  title: string;
  excerpt: string;
  full_text: string;
  category: BlogCategory | null;
  tags: string[];
  chain_tags: BlogChainTag[];
  disclosure: BlogDisclosure | null;
  cover_image_url: string | null;
  cover_image_id: number | null;
  sources: string[];
  status: "draft" | "publish";
}

/** §D2 review grade — symbolic key, server maps to vote_type internally. */
export type ReviewGrade = "trust" | "caution";

/**
 * §4.7.6 — group-post visibility. Only honored when `group_id` is set;
 * the server defaults to `members_only` when omitted.
 *
 *   - members_only — only group members can see the post.
 *   - public_group — anyone can see it on the group page.
 *   - public_all   — surfaces in the group AND the main feed.
 */
export type GroupPostVisibility = "members_only" | "public_group" | "public_all";

export interface CreateStatusRequest {
  kind?: "status";
  content: string;
  /**
   * §4.7.6 — when present and > 0, the post lands inside that PeepSo
   * group's wall (server sets `peepso_group_id` post-meta). The viewer
   * MUST be an active member of the group; the server returns 403
   * `bcc_permission_denied` otherwise. Omit / 0 → posts to viewer's
   * own wall (existing behavior).
   */
  group_id?: number;
  /**
   * §4.7.6 — group-post visibility. Only honored when `group_id` is set;
   * defaults to `members_only` server-side when omitted.
   */
  visibility?: GroupPostVisibility;
  /**
   * §21.3 (v1.62) — Hall feed channel. Send `"ranked"` ONLY when
   * `group_id` targets a Hall; the server 403s (`bcc_forbidden` +
   * `RankedFeedDenyReason`) on capability failure and 400s on non-Hall
   * targets. Omit for the main channel (canonical wire spelling).
   */
  hall_feed?: HallFeedChannel;
  /**
   * Post on a validator page: the post carries the page marker and shows
   * on that page's feed as well as the author's wall and the Floor. Only
   * the page's current operator may send it (403 `bcc_forbidden` +
   * `reason_code: not_claimer`). Combined with `group_id` it is a 400.
   */
  target_page_id?: number;
}

interface CreateReviewRequestBase {
  kind: "review";
  grade: ReviewGrade;
  /** Long-form review body (1..REVIEW_BODY_MAX_LENGTH after trim). Required. */
  content: string;
}

/** Review targeting an ENTITY card (validator / project / creator). */
export interface CreateEntityReviewRequest extends CreateReviewRequestBase {
  /** peepso-page id of the entity being reviewed. */
  target_page_id: number;
}

/**
 * Review targeting a MEMBER self-page (Slice 2, Architecture A — a person
 * is a trust subject). Same endpoint + grade→vote mapping as the entity
 * path; only the target differs. The server resolves `target_user_id` to
 * the member's lazily-provisioned self-page id.
 */
export interface CreateMemberReviewRequest extends CreateReviewRequestBase {
  target_kind: "user_profile";
  /** user_id of the member being reviewed. */
  target_user_id: number;
}

export type CreateReviewRequest =
  | CreateEntityReviewRequest
  | CreateMemberReviewRequest;

/**
 * Args for the `createReview` wrapper — `kind` is fixed by the wrapper.
 * Spelled as a union of per-member `Omit`s because `Omit<Union, K>`
 * collapses to the members' COMMON keys (dropping the target fields);
 * this keeps each variant's `target_page_id` / `target_user_id`.
 */
export type CreateReviewArgs =
  | Omit<CreateEntityReviewRequest, "kind">
  | Omit<CreateMemberReviewRequest, "kind">;

/**
 * §D6 — long-form blog post. `content` carries the full_text (rendered
 * inside the per-user blog tab); `excerpt` carries the Floor teaser
 * (rendered on /feed and /feed/hot). Server enforces length bounds.
 */
export interface CreateBlogRequest {
  kind: "blog";
  /**
   * Title — server stores in `wp_posts.post_title`. Optional in the
   * request schema for backward compat with pre-PR-A blog posts, but
   * the V1 composer REQUIRES it and refuses to submit when empty.
   * ≤ BLOG_TITLE_MAX_LENGTH chars after trim.
   */
  title?: string;
  /** 80..BLOG_EXCERPT_MAX_LENGTH chars after trim. */
  excerpt: string;
  /** 1..BLOG_FULL_TEXT_MAX_LENGTH chars after trim. Markdown source. */
  content: string;
  /**
   * Post category — the primary filter axis on /directory?kind=blog.
   * Optional on the wire for backward compat; the V1 composer requires
   * a pick. Server enums the string against `BlogCategory`.
   */
  category?: BlogCategory;
  /**
   * Free-form tags. 0..BLOG_TAGS_MAX entries, each ≤ BLOG_TAG_LEN_MAX
   * chars, alnum + dash only. Server lowercases and dedupes.
   */
  tags?: string[];
  /**
   * Chain slugs (NOT IDs) — resolved server-side via ChainRepository.
   * 0..BLOG_CHAIN_TAGS_MAX entries; unknown slugs return
   * `bcc_invalid_request`. Slug stability is part of the §9 contract
   * (renames flow through the chain registry, not the post).
   */
  chain_tags?: string[];
  /** Author-declared disclosure. Null/omitted means "no disclosures." */
  disclosure?: BlogDisclosure | null;
  /**
   * Numbered citations. Each entry is a free-form string (URL or short
   * reference). 0..BLOG_SOURCES_MAX entries, each ≤ BLOG_SOURCE_LEN_MAX
   * chars. Server trims, drops empties, dedupes by exact match.
   */
  sources?: string[];
  /**
   * WP attachment ID. Server verifies the author owns the attachment
   * before pinning via `set_post_thumbnail()`. Optional in V1.
   */
  cover_image_id?: number;
  /**
   * Publish state. Defaults to "publish" when omitted (backward compat).
   * Drafts skip the activity-row insertion (no Floor surface) until
   * the author flips to publish.
   */
  status?: "draft" | "publish";
}

export type CreatePostRequest =
  | CreateStatusRequest
  | CreateReviewRequest
  | CreateBlogRequest;

/**
 * §D6 — owner-edit payload for `PATCH /bcc/v1/posts/{id}`. Partial
 * update semantics: every field is optional; an omitted field means
 * "leave unchanged." Server enforces ownership; `bcc_forbidden` when
 * the viewer isn't `post_author`.
 *
 * Field semantics (matching the PR-B backend):
 *  - `tags = []` and `chain_tags = []` mean **clear** (semantically
 *    distinct from omitting the field).
 *  - `disclosure: null` means **clear** the existing disclosure.
 *  - `cover_image_id: 0` means **un-pin** the cover image (legacy
 *    callers can also send `null`; server normalizes both).
 *
 * Excludes `kind` (always `blog` for this route) and `id` (URL
 * parameter, not in the body).
 */
export interface UpdateBlogRequest {
  title?: string;
  excerpt?: string;
  content?: string;
  category?: BlogCategory;
  tags?: string[];
  chain_tags?: string[];
  disclosure?: BlogDisclosure | null;
  /**
   * Numbered citations. `sources: []` clears; non-empty replaces;
   * omitting the field leaves the existing list unchanged. Same
   * three-state tunnel as `tags` / `chain_tags`.
   */
  sources?: string[];
  cover_image_id?: number | null;
  status?: "draft" | "publish";
}

/**
 * §D6 — `POST /bcc/v1/blog/cover-image` response. Multipart upload
 * returns the attachment id (later passed back in
 * `CreateBlogRequest.cover_image_id` / `UpdateBlogRequest.cover_image_id`)
 * plus the resolved URL + dimensions for the composer preview.
 */
export interface BlogCoverImageUploadResponse {
  attachment_id: number;
  url: string;
  width: number;
  height: number;
}

/**
 * §D6 — `GET /bcc/v1/blog/chain-options` response. Anonymous-readable
 * picker source; mirrors `bcc_onchain_chains` active rows. Returned in
 * a stable display order keyed off the curated `is_active` set.
 */
export interface BlogChainOption {
  id: number;
  slug: string;
  name: string;
  color: string | null;
  icon_url: string | null;
}

export interface BlogChainOptionsResponse {
  items: BlogChainOption[];
}

/**
 * Minimal §L5 post-create response. The endpoint deliberately returns
 * pointers rather than a fully-hydrated FeedItem — the frontend
 * invalidates its feed query and re-fetches via FeedRankingService,
 * which is the single source of truth for the hydrated FeedItem
 * (avoids duplicating reactions/permissions hydration).
 *
 * Status returns post_id + act_id (peepso CPT post + activity).
 * Reviews return vote_id + page_id + grade — the `feed_id` is filled
 * by the async ActivityStreamWriter subscriber once the activity row
 * lands; until then it's null and the client just refetches.
 */
export type CreatePostResponse =
  | {
      ok: true;
      kind?: "status";
      feed_id: string;
      post_id: number;
      act_id: number;
    }
  | {
      ok: true;
      kind?: "review";
      feed_id: string | null;
      vote_id: number;
      page_id: number;
      grade: ReviewGrade;
    }
  | {
      ok: true;
      kind?: "blog";
      post_id: number;
      excerpt_length: number;
      full_text_length: number;
    };

// ─────────────────────────────────────────────────────────────────────
// Photo posts (v1.5 — multipart, separate endpoint per §4.14)
// ─────────────────────────────────────────────────────────────────────

/**
 * Alt-text cap on photo posts (§3.3.9 / §4.18). Mirrors
 * `PhotoAltRepository::ALT_TEXT_MAX_LENGTH` and the
 * `bcc_photo_alts.alt_text` VARCHAR(500). A11y best practice is
 * 125–150 chars — the cap is generous enough for descriptions of
 * complex images while blocking alt-stuffing abuse.
 */
export const PHOTO_ALT_MAX_LENGTH = 500;

/**
 * Multipart photo-post request. Caption is optional (photo-only is a
 * real social use case). Server enforces the same caps.
 *
 * §4.7.6 — `group_id` (when present and > 0) scopes the post to a
 * PeepSo group's wall; member-only on the server. Omit / 0 → viewer's
 * own wall.
 */
export interface CreatePhotoPostRequest {
  file: File;
  caption?: string;
  group_id?: number;
  /**
   * §4.7.6 — group-post visibility. Only honored when `group_id` is set;
   * defaults to `members_only` server-side when omitted.
   */
  visibility?: GroupPostVisibility;
  /** §21.3 (v1.62) — Hall feed channel; see CreateStatusRequest.hall_feed. */
  hall_feed?: HallFeedChannel;
}

/**
 * Minimal photo-post response. Same `feed_id` echo pattern as status
 * + a `photo_id` (peepso_photos.pho_id) for callers that want to
 * reference the photo directly.
 */
export interface CreatePhotoPostResponse {
  ok: true;
  feed_id: string;
  post_id: number;
  act_id: number;
  photo_id: WirePhotoId;
}

/**
 * Body shape for `post_kind === "photo"` (api-contract-v1.md §3.3.9).
 * Server-resolved per §A2 — every visible field comes from the
 * view-model, no client-side derivation.
 */
export interface PhotoBody {
  /** Optional caption text. `null` for photo-only posts. */
  caption: string | null;
  /** Canonical full image URL. Empty string on degraded reads. */
  photo_url: string;
  /** Always null in V1 — alt text deferred to V2 a11y per §3.3.9. */
  alt: string | null;
  /** §3.3.12 mention overlay extracted from caption. Always present. */
  mentions: Mention[];
}

// ─────────────────────────────────────────────────────────────────────
// GIF posts (v1.5 — JSON, separate endpoint per §4.15)
// ─────────────────────────────────────────────────────────────────────

/**
 * JSON request body for POST /posts/gif. Server requires the URL to
 * contain `giphy.com` (matches PeepSo's own check). Caption optional.
 *
 * §4.7.6 — `group_id` (when present and > 0) scopes the post to a
 * PeepSo group's wall; member-only on the server. Omit / 0 → viewer's
 * own wall.
 */
export interface CreateGifPostRequest {
  url: string;
  caption?: string;
  group_id?: number;
  /**
   * §4.7.6 — group-post visibility. Only honored when `group_id` is set;
   * defaults to `members_only` server-side when omitted.
   */
  visibility?: GroupPostVisibility;
  /** §21.3 (v1.62) — Hall feed channel; see CreateStatusRequest.hall_feed. */
  hall_feed?: HallFeedChannel;
}

/**
 * Minimal GIF-post response. Shares the status response shape — no
 * photo_id (GIFs aren't stored in `peepso_photos`; they live as
 * post_meta on the wp_post).
 */
export interface CreateGifPostResponse {
  ok: true;
  feed_id: string;
  post_id: number;
  act_id: number;
}

/**
 * Body shape for `post_kind === "gif"` (api-contract-v1.md §3.3.10).
 * GIF posts are status posts (act_module_id=1) promoted to `gif` by
 * the body hydrator's metadata semantic override (§3.3.11) when the
 * wp_post carries a `peepso_giphy` post_meta.
 */
export interface GifBody {
  /** Optional caption. `null` for GIF-only posts. */
  caption: string | null;
  /** Giphy CDN URL — render with <img src> directly. */
  gif_url: string;
  /** Forward-stable enum; V1 always `'giphy'`. */
  provider: "giphy";
  /** §3.3.12 mention overlay extracted from caption. Always present. */
  mentions: Mention[];
}

// ─────────────────────────────────────────────────────────────────────
// Mentions (v1.5 — Phase 1d, api-contract-v1.md §3.3.12 + §4.4)
// ─────────────────────────────────────────────────────────────────────

/**
 * Hard cap on @-mentions per post body / caption / comment.
 * Server enforces; UI hint mirrors so the composer can disable submit
 * with a "max N mentions" affordance before round-tripping.
 *
 * Per §3.3.12 — over-cap returns `bcc_too_many_mentions` with
 * `{max: 10}` echoed in the error payload.
 */
export const MENTIONS_PER_POST_MAX = 10;

/**
 * Wire format token written into the post body. Must match exactly
 * what PeepSo's `Tags::after_save_post` regex extracts so the
 * notification dispatcher fires.
 *
 * Source of truth: `peepso/classes/tags.php` `get_tag_template`.
 *
 * The handle goes in, not the display name. Only the id says who is meant
 * (notification and overlay), and the overlay brings today's name.
 *
 * Round brackets are taken out, because every parser ends the token at the
 * first ")". It can't be empty either, or the token isn't read.
 */
export function buildMentionToken(userId: number, handle: string): string {
  const name = handle.replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  return `@peepso_user_${userId}(${name || `member-${userId}`})`;
}

/**
 * Reads those tokens: every one in a text, as PeepSo's parser finds them
 * (peepso/classes/tags.php). Captures the user id and what stands in the
 * brackets: a handle, or a name in older posts.
 */
export const MENTION_TOKEN_RE = /@peepso_user_[a-z]*(\d+)\(([^)]+)\)/gi;

/**
 * §3.3.12 Mention overlay row.
 *
 * **INVARIANT**: `range` references **raw stored body offsets** (UTF-16
 * code units, matching JavaScript `String.prototype.substring`). Future
 * formatting layers (markdown, emoji, embeds, contentEditable) MUST
 * overlay AROUND these ranges, never through them. Always render via
 * `text.substring(range[0], range[1])` against the raw body.
 */
export interface Mention {
  user_id: number;
  /** BCC handle at response time. Frontend routes to `/u/:handle`. */
  handle: string;
  /** Display name at response time. Render this; ignore the `(name)` literal in the wire token. */
  display_name: string;
  /** For hovercard / popover usage. */
  avatar_url: string;
  /** [start, end] in UTF-16 code units. End-exclusive. */
  range: [number, number];
}

/**
 * §4.4 GET /users/mention-search response — slim candidate row used
 * by the composer's autocomplete dropdown. Distinct from the directory
 * `MemberSummary` shape (no follower counts, no rank, no card tier —
 * the picker is keystroke-driven and shouldn't enumerate group
 * affiliation or rep tier through repeated prefix queries).
 */
export interface MentionSearchCandidate {
  user_id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
}

export interface MentionSearchResponse {
  items: MentionSearchCandidate[];
}

/**
 * Body shape for `post_kind === "status"` (api-contract-v1.md §3.3.1).
 * Frontends MAY narrow `FeedItem.body` to this when `post_kind` is
 * `"status"`. Renderers that just walk `body.text` + `body.mentions`
 * don't need the type — they can read from the loose
 * `Record<string, unknown>` body field directly.
 */
export interface StatusBody {
  text: string;
  /** Reserved for future link/card embeds. Always `[]` in V1. */
  embeds: unknown[];
  /** §3.3.12 mention overlay. Always present (`[]` when no mentions). */
  mentions: Mention[];
}

/**
 * Giphy integration config returned by GET /integrations/giphy
 * (api-contract-v1.md §4.16). Drives the composer's GIF button visibility
 * + the picker's API calls.
 */
export interface GiphyIntegrationConfig {
  /** True when admin enabled `giphy_posts_enable` AND set an API key. */
  enabled: boolean;
  /** Empty string when disabled. */
  api_key: string;
  /** Giphy content rating: 'g' | 'pg' | 'pg-13' | 'r'. */
  rating: string;
  /** Max GIFs per page in the picker grid. Default 25. */
  display_limit: number;
}

/**
 * Single Giphy GIF result — narrowed to the fields the picker needs.
 * Giphy's full API response has many more fields; we deliberately
 * surface only the subset BCC's UI uses.
 */
export interface GiphySearchResult {
  id: string;
  /** Original/full GIF URL — what we POST to /posts/gif. */
  url: string;
  /** Tiny preview URL for the picker grid (saves bandwidth). */
  preview_url: string;
  width: number;
  height: number;
  /** Alt-text-style description from Giphy. May be empty. */
  title: string;
}

// ─────────────────────────────────────────────────────────────────────
// Wallet challenge / claim (§B5 + §N8)
// ─────────────────────────────────────────────────────────────────────

/**
 * §4 GET /chains: one enabled chain. The server's active-chain list: it
 * says which chains are ENABLED, not which this client can sign for (that is
 * `lib/wallet/chain-catalog.ts`). `chain_type` is the server's own tag (it
 * calls THORChain `thorchain`; the client signs it as Cosmos), so a
 * signing flow is picked from the client's catalog, never from this field.
 * Response data is an array of these under the standard `{ data, _meta }`
 * envelope; the client unwraps it.
 */
export interface ChainRecord {
  id: number;
  slug: string;
  name: string;
  chain_type: string;
  /** EIP-155 chain id in 0x-hex form; null for non-EVM chains. */
  chain_id_hex: string | null;
  explorer_url: string | null;
  native_token: string | null;
  icon_url: string | null;
}

export type ChainsResponse = ChainRecord[];

export interface WalletNonceResponse {
  nonce: string;
  /** UTF-8 message to sign (Keplr signArbitrary input). */
  message: string;
  chain_slug: string;
  chain_id: number;
  wallet_address: string;
  /** ISO-8601, ~5 minute TTL. */
  expires_at: string;
}

/**
 * A text for a wallet sign-in or sign-up. `nonce` is its code, which goes
 * back with the signature; null when there is none to send back.
 */
export interface WalletSignInText {
  message: string;
  nonce: string | null;
}

export interface LinkWalletRequest {
  wallet_address: string;
  /** base64 signature returned by Keplr's signArbitrary. */
  signature: string;
  wallet_type?: string;
  label?: string;
  /**
   * Chain-specific verification context. Cosmos signature verification
   * reads `pub_key` + `chain_id` from HERE and only here (WalletVerifier
   * on the backend). There is deliberately no top-level `pub_key`: the
   * validator ClaimFlow once sent one, the verifier ignored it, and every
   * Cosmos claim failed. Build this with `lib/wallet/linkFlow`.
   */
  extra?: Record<string, unknown>;
}

export interface LinkWalletResponse {
  wallet_link_id: number;
  chain_slug: string;
  chain_name: string;
  address: string;
  verified: true;
}

// Wallet-as-credential auth (post-2026-04-30 V1 extension).
// /auth/wallet-login + /auth/wallet-signup return AuthTokenResponse —
// same shape as /auth/login + /auth/signup, so the session-bridging
// path can stay agnostic to which credential type minted the JWT.

export interface WalletLoginRequest {
  /** bech32/hex address — must match the one the challenge was issued for. */
  wallet_address: string;
  /** base64 signature from the wallet's signArbitrary. */
  signature: string;
  /** The code of the signed text (WalletSignInText). Left out when there is none. */
  nonce?: string;
  /** Wallet-specific verification data (Keplr pub_key, etc.). */
  extra?: Record<string, unknown>;
}

export interface WalletSignupRequest {
  wallet_address: string;
  signature: string;
  /** As in WalletLoginRequest. */
  nonce?: string;
  /** §B6 handle rules — server is authoritative. */
  handle: string;
  display_name?: string;
  /** Optional. When blank, server mints a deterministic placeholder. */
  email?: string;
  extra?: Record<string, unknown>;
}

export interface ClaimPageRequest {
  /** peepso-page id. */
  id: number;
  entity_type: "validator" | "collection";
  entity_id: number;
}

/**
 * POST /pages/:id/claim → 200: the payload under the standard envelope's
 * `data` (contract §4, `POST /bcc/v1/pages/:id/claim`). There is no `ok`
 * field. `status` is `already_verified` when the member already held the
 * verified claim (nothing new was written).
 */
export interface ClaimPageResponse {
  claim_id: number;
  page_id: number;
  entity_type: "validator" | "collection";
  entity_id: number;
  /**
   * `operator` (a validator) or `creator` (a collection). A wallet that only
   * holds a collection is refused (403, reason `holder_not_owner`), so a
   * successful claim is never `holder`.
   */
  role: "operator" | "creator";
  is_primary: boolean;
  status: "verified" | "already_verified";
  message: string;
  /** The claimer's public identity. */
  claimed_by: { user_id: number; handle: string };
}

/**
 * §N9 watchlist identity-snapshot — GET /me/watching/summary.
 *
 * All fields are pre-computed server-side per §A2/§L5. Tier
 * percentages are integer-rounded and may not sum to exactly 100.
 */
export interface WatchingTierSlot {
  count: number;
  /** 0-100 integer percentage of the watchlist. */
  percent: number;
}

export interface WatchingTierDistribution {
  legendary: WatchingTierSlot;
  rare: WatchingTierSlot;
  uncommon: WatchingTierSlot;
  common: WatchingTierSlot;
  /** Legacy follows watched before tier_at_watch was tracked. */
  unknown: WatchingTierSlot;
}

export interface WatchingMonthlyActivity {
  reviews: number;
  solids_received: number;
  disputes_signed: number;
}

export interface WatchingSummaryResponse {
  total: number;
  /** Legacy rarity distribution retained for older clients. */
  tier_distribution: WatchingTierDistribution;
  /** v1.NEXT: recorded reputation tiers across both watch sources. */
  reputation_distribution?: WatchingReputationDistribution;
  monthly_activity: WatchingMonthlyActivity;
}

export interface WatchingReputationDistribution {
  total: number;
  buckets: Array<{
    /** null means no usable reputation-tier snapshot, never an inferred tier. */
    tier: ReputationTier | null;
    label: string;
    count: number;
    /** Integer-rounded; a positive count can round to zero percent. */
    percent: number;
  }>;
}

// ─────────────────────────────────────────────────────────────────────
// Member state + rank catalog (§4.8 — Rank redesign Phase 5)
//
// Rank is EARNED: a member with a rank_state row is `ranked`; one
// without is a `new_member` — an explicit account state, NOT an error
// shape. C8 disambiguator: when `member_state` is ABSENT on a payload
// (old backend, partial hydration, failure) the frontend renders
// NOTHING rank-related — it never fabricates "New Member" from missing
// data.
// ─────────────────────────────────────────────────────────────────────

export type MemberState = "new_member" | "ranked";

/**
 * One catalog rung from GET /bcc/v1/ranks. The server catalog is the
 * ONLY rung source (plan invariant 33) — the frontend derives no
 * thresholds, labels, or ladder ordering. Render `label`/`description`
 * verbatim, order by `order`.
 */
export interface RankCatalogRank {
  /** Wire slug (`apprentice` | `journeyman` | `veteran`). Opaque to the FE. */
  key: string;
  label: string;
  description: string;
  auto_assigned: boolean;
  order: number;
}

/**
 * Viewer block on GET /bcc/v1/ranks. All-null for anonymous viewers
 * (distinct from a New Member, whose member_state is the explicit
 * `new_member` string).
 */
export interface RankCatalogViewer {
  member_state: MemberState | null;
  rank: string | null;
  rank_label: string | null;
}

/** GET /bcc/v1/ranks response — catalog + the viewer's member state. */
export interface RankCatalogResponse {
  ranks: RankCatalogRank[];
  viewer: RankCatalogViewer;
}

// ─────────────────────────────────────────────────────────────────────
// User view-model (§3.1) — GET /bcc/v1/users/:handle response.
//
// This is the FLAT, locked-contract shape the backend returns.
// Earlier scaffolding here described a richer "Phase 4" view-model
// with `card`, `standing`, `stats`, `shift_log`, etc. — none of those
// fields exist in §3.1 today. They survive at the bottom of this file
// as Phase-4 wishlist types for component scaffolding; do NOT
// reference them from MemberProfile until the contract amends per §9.
//
// All values pre-rendered server-side per §A2 (no client-side
// derivation of scores, tiers, ranks, or formatted strings).
// ─────────────────────────────────────────────────────────────────────

/** §2.4 LivingBlock — appears on every User view-model. */
export interface MemberLiving {
  /** Days in a row the member has shown up (UTC, server pre-computed). */
  streak_days: number;
  /**
   * True when the user has had no qualifying activity today;
   * surfaces a soft prompt in the UI per §O3.
   * Optional — current server build omits this; defaults to false.
   */
  streak_at_risk_today?: boolean;
  /**
   * Today's per-kind counts. Zero values ARE returned but the
   * frontend should filter them before rendering "X reviews · Y solids
   * · Z vouches" lines per §O3.
   *
   * Server-side keys cover the V1 wired set (reviews, solids_received,
   * disputes_signed). vouches_received and pulls are optional pending
   * the §D5 reaction-merge aggregator and the §C3 batch counter.
   */
  today: {
    reviews: number;
    solids_received: number;
    vouches_received?: number;
    disputes_signed: number;
    pulls?: number;
  };
  /**
   * Pre-rendered single-line summary of the user's day. Null when
   * nothing of note happened — the frontend falls back to a "Quiet
   * shift" placeholder.
   */
  recent_impact: string | null;
  // The §N11 rank-progress sub-object REMOVED (Rank redesign Phase 5).
  // It had zero renderers on the FE and the backend no longer emits it —
  // rank progression lives on the §2.5 progression block / GET /me/progression.
  /**
   * §O3.1 social comparison. Server pre-renders the headline; null
   * when the user is too new for a meaningful comparison or in the
   * bottom half of the network (soft phrasing — no "you're behind"
   * framing).
   */
  comparison: {
    /** Pre-rendered, e.g. "Top 5% this week". */
    headline: string;
    /** "network_percentile" | "local_peer". */
    kind: string;
    /** ISO date the comparison was computed (`YYYY-MM-DD`). */
    as_of: string;
  } | null;
}

/**
 * One quest: a one-time onboarding step / floor achievement (D-1: quests
 * grant NO Rank, Trust, or voting power — the legacy `weight_bonus`
 * field is gone from the wire and must not come back as copy either).
 */
export interface MemberQuestItem {
  slug: string;
  label: string;
  hint: string;
  done: boolean;
  category: string;
}

/**
 * Quest progress: the checklist only. The legacy vote-weight
 * `multiplier` is retired (D-1) — completing quests changes nothing
 * about the member's power.
 */
export interface MemberQuestProgress {
  completed_count: number;
  total_count: number;
  /** 0–100, `round(completed_count / total_count × 100)`. */
  pct: number;
  /** Stable catalogue order. */
  items: MemberQuestItem[];
}

/**
 * §5.1 New Member readiness — what stands between a New Member and the
 * earned Apprentice rung. All verdicts are server-computed.
 */
export interface MemberReadiness {
  profile_setup: boolean;
  verified_identity: boolean;
  qualifying_contribution: boolean;
  /**
   * UTC datetime the pending 24h Apprentice confirmation completes, or
   * null when no confirmation is pending.
   */
  confirmation_due_at: string | null;
}

/** The five server-scored rank categories (§2.5). Keys are wire values. */
export type RankCategoryKey =
  | "contribution"
  | "helping"
  | "recognition"
  | "outcomes"
  | "time";

/** §15 finding severity ladder (Rank Phase 8). Wire values. */
export type RankFindingSeverity = "minor" | "moderate" | "serious" | "severe";

/**
 * §15.5 appeal lifecycle. `""` = never appealed (the only state that
 * still allows a request); everything else renders as plain state.
 */
export type RankFindingAppealStatus =
  | ""
  | "requested"
  | "upheld"
  | "reduced"
  | "reversed"
  | "remanded";

/**
 * §15 own-view misconduct finding (Rank Phase 8) — one row of the
 * `findings` block on GET /me/progression. Backend-built by
 * RankStateService::findingsBlock; active findings plus reversals
 * from the last 30 days. OWN VIEW ONLY (§22.3) — never rendered on
 * another member's profile.
 */
export interface RankFinding {
  id: number;
  /** Wire slug (snake_case), e.g. "coordinated_voting". Humanize for display only. */
  type: string;
  severity: RankFindingSeverity;
  /** Points currently resting off the rank score. Server-computed. */
  score_penalty: number;
  /** Rank slug the member is capped at while the ceiling holds, or null. */
  ceiling_rank: string | null;
  /** UTC datetime the ceiling lifts; null when no ceiling. */
  ceiling_expires_at: string | null;
  /** UTC datetime the score penalty expires. */
  penalty_expires_at: string;
  appeal_status: RankFindingAppealStatus;
  /** "reversed" rows are the §15.5 30-day own-view tail — render quiet. */
  status: "active" | "reversed";
  created_at: string;
}

/** POST /me/findings/{id}/appeal success payload (§15.5, once-only). */
export interface FindingAppealResponse {
  ok: true;
  finding_id: number;
  appeal_status: "requested";
}

/**
 * §2.5 ProgressionBlock, `ranked` variant — the member holds a
 * rank_state row. Everything here is backend-built by
 * RankStateService::progressionFor; the frontend renders and derives
 * NOTHING (plan invariant 33). Percent widths for bars are the only
 * client-side arithmetic (presentation, not business logic).
 */
export interface MemberProgressionRanked {
  member_state: "ranked";
  rank: string;
  rank_label: string | null;
  /** Null at the top of the ladder. */
  next_rank: string | null;
  next_rank_label: string | null;
  rank_score: number;
  /** Score needed for `next_rank`; null when there is no next rung. */
  next_threshold: number | null;
  categories: Record<RankCategoryKey, { score: number; max: number }>;
  diversity: {
    contribution_types: number;
    journeyman_required: number;
    veteran_required: number;
  };
  recognizers: {
    independent: number;
    journeyman_required: number;
    veteran_required: number;
  };
  outcomes: {
    count: number;
    types: number;
    veteran_required: number;
    veteran_types_required: number;
  };
  trust_windows: Record<
    "journeyman" | "veteran",
    { qualifying: number; required: number; window: number; min_tier: string }
  >;
  vesting: {
    /** Vote-weight maturity factor in [floor, 1]. Server-computed. */
    maturity: number;
    days_elapsed: number;
    span_days: number;
  };
  decay: { active: boolean; points: number };
  /**
   * Non-null only while a grace-period recovery window is open.
   * `paused_privileges` (§14.2 wire slugs — the frontend renders
   * labels) and `instructions` shipped in Rank Phase 8; both stay
   * optional so the old prod backend's `{deadline}`-only shape still
   * parses — render only what's present.
   */
  recovery: {
    deadline: string;
    paused_privileges?: string[];
    instructions?: string;
  } | null;
  /**
   * §15 own-view findings (Rank Phase 8): active findings + reversals
   * from the last 30 days. `[]` when clean; absent on old backends —
   * both render nothing. When `findings_unavailable` is true this is `[]`
   * and means nothing: the list could not be read.
   */
  findings?: RankFinding[];
  /**
   * F-539: `true` when the findings could not be read. `findings` is then
   * `[]`, and must NOT render as a clean file (all or nothing: never a
   * partial list). Absent (an older backend, or a progression without
   * `findings`) means `false`, today's behaviour.
   */
  findings_unavailable?: boolean;
  quests: MemberQuestProgress;
}

/** §2.5 ProgressionBlock, `new_member` variant — §5.1 readiness view. */
export interface MemberProgressionNewMember {
  member_state: "new_member";
  rank: null;
  rank_label: null;
  readiness: MemberReadiness;
}

/**
 * §2.5 ProgressionBlock — own profile only (omitted on others'). Same
 * block as GET /me/progression. Discriminated on `member_state`; a
 * runtime payload matching NEITHER discriminant is an old backend's
 * legacy shape — treat it as absent (render nothing, never crash).
 */
export type MemberProgression =
  | MemberProgressionRanked
  | MemberProgressionNewMember;

/** Why a capability class is unavailable. Branch on the code, not copy. */
export type CapabilityReason = "new_member" | "below_neutral";

/** One §2.6 capability verdict. Null reason iff allowed. */
export interface MemberCapability {
  allowed: boolean;
  reason: CapabilityReason | null;
}

/**
 * §2.6 CapabilitiesBlock — own profile only. Replaced the retired
 * feature-access block at the Phase 5 atomic cutover. Answers "is
 * this CLASS of write action available to the member" — target-level
 * conditions (self-target, slot limits, fraud) still apply server-side
 * at action time, so this is presentation gating only.
 */
export interface MemberCapabilities {
  write_review: MemberCapability;
  vouch: MemberCapability;
  stand_behind: MemberCapability;
}

/** §2.7 UxHelpersBlock — single dual-label flag. Anonymous viewers always get true. */
export interface MemberUxHelpers {
  show_helpers: boolean;
}

/**
 * Wallet shape inside `MemberProfile.wallets`.
 *
 * OWN-ACCOUNT ONLY. The server returns `wallets: []` for every viewer
 * who is not the profile owner — no address, no shortened address, no
 * wallet-link id. If you are holding a populated `MemberWallet[]`, it is
 * the signed-in user's own, and it must not be rendered on any surface a
 * different user can see.
 *
 * Previously `address_short` was declared non-optional here, i.e. the
 * type GUARANTEED a masked address to strangers — that was the contract
 * bug behind the leak, not just an implementation slip.
 *
 * For "does this member have a verified wallet", use the non-identifying
 * `MemberProfile.verifications.wallets_verified` count instead. Never
 * derive it from `wallets.length` — that reads 0 for every visitor.
 *
 * See docs/wallet-privacy-policy.md.
 */
export interface MemberWallet {
  id: number;
  /** Full address. Own account only. */
  address: string;
  /** Masked address. STILL own-account-only — a masked address is a wallet identifier. */
  address_short: string;
  chain_slug: string;
  chain_name: string;
  is_primary: boolean;
  /**
   * ISO 8601. May be empty when no verification timestamp was recorded,
   * and may be absent for other viewers (when a wallet was verified is
   * private). Not rendered on profiles.
   */
  verified_at?: string;
}

/** Hall membership entry inside MemberProfile.halls. */
export interface MemberHall {
  id: number;
  slug: string;
  name: string;
  is_primary: boolean;
  /**
   * The member's role in this group. Contract pending — optional, and
   * never rendered directly: render `role_label` verbatim instead.
   */
  role?: "owner" | "moderator" | "member" | null;
  /** Server-rendered role display string. Null/absent → no role badge. */
  role_label?: string | null;
  /**
   * Group kind. Contract pending. Absent on old backends, where `halls[]`
   * carried halls only.
   */
  type?: GroupDiscoveryType | null;
}

/** Counts strip — followers / following / etc. Server pre-rolled. */
export interface MemberCounts {
  followers: number;
  following: number;
  watching_size: number;
  reviews_written: number;
  /**
   * v1.49 — reviews RECEIVED: votes filed on the member's self-page
   * (what the /u Reviews tab lists since the v1.48 split). Public by
   * the 2026-07-22 decision — never zeroed by reviews_hidden.
   * Optional during the v1.49 backend rollout.
   */
  reviews_received?: number;
  disputes_signed: number;
  solids_given: number;
  solids_received: number;
  /**
   * §D6 — lifetime count of published blog posts authored by this user
   * (peepso_activities rows where act_module_id='blog', joined against
   * wp_posts for the published filter). Surfaced on the profile FILE 04
   * counts strip beside reviews_written / disputes_signed.
   */
  blog_posts_written: number;
}

/** Privacy block — what's hidden from the viewer (server-decided per §3.1). */
export interface MemberPrivacy {
  watching_hidden: boolean;
  reviews_hidden: boolean;
  disputes_hidden: boolean;
  delegations_hidden: boolean;
  follower_count_hidden: boolean;
  real_name_hidden: boolean;
  email_hidden: boolean;
}

/**
 * Owner-only privacy settings — what GET / PATCH /me/privacy returns.
 *
 * Same seven §K2 keys as `MemberPrivacy`, plus `discovery_optout` —
 * the §G1 PeepSo overlap (opt out of being listed in user search).
 *
 * The eighth flag is intentionally NOT in the user view-model: it
 * affects search-result inclusion, not how the profile page renders,
 * so it lives only behind /me/privacy.
 */
export interface MyPrivacySettings {
  watching_hidden: boolean;
  reviews_hidden: boolean;
  disputes_hidden: boolean;
  delegations_hidden: boolean;
  follower_count_hidden: boolean;
  real_name_hidden: boolean;
  email_hidden: boolean;
  /**
   * §G1: opt out of PeepSo user search. Owner-only.
   * F-257: since bcc-trust #648 this is the SAME server flag as profile
   * prefs' `hide_from_search`. The UI shows only that one switch
   * (ProfilePrefsSection); this field is still returned and read nowhere.
   */
  discovery_optout: boolean;
}

/** PATCH body — every key optional; omitted keys are unchanged. */
export type MyPrivacyPatch = Partial<MyPrivacySettings>;

/** Per-action permission with optional unlock copy. */
export interface MemberPermission {
  allowed: boolean;
  unlock_hint: string | null;
  /**
   * Why `allowed` is false, when the server says. Optional and an open
   * string. For `can_message`, `unavailable` (F-99: blocks couldn't be
   * checked) means omit the affordance entirely; see
   * `CardPermissions.can_message` for the full inventory.
   */
  reason_code?: string | null;
}

/**
 * Permissions for what the viewer can do TO this user — distinct from
 * the member's own action-class gates (those live in the §2.6
 * `capabilities` block).
 */
export interface MemberPermissions {
  can_follow: MemberPermission;
  can_message: MemberPermission;
  can_block: MemberPermission;
  can_edit_profile: MemberPermission;
  /**
   * §J.6 Trust Attestation Layer permission extensions for
   * user_profile target_kind. Optional during Phase 1 rollout. The
   * sole person-level negative action is `can_report`; vote-disputes
   * are page/self-page owner-only (not a person-level action).
   */
  can_vouch?: MemberPermission;
  can_stand_behind?: MemberPermission;
  can_report?: MemberPermission;
}

/** Server-built relative URLs of the member's own pages (contract §3.1). */
export interface MemberLinks {
  self: string;
  reviews: string;
}

// ─────────────────────────────────────────────────────────────────────
// Phase-4 wishlist types — NOT in §3.1 contract.
//
// These describe the richer profile shape the design system imagines
// (hero card, stats strip, shift-log grid, reviews/disputes panels,
// tab counts). The backend returns NONE of these on /users/:handle
// today. They survive so component scaffolding compiles; remove or
// wire them when the backend phases up via a §9 contract amendment.
// ─────────────────────────────────────────────────────────────────────

/**
 * `standing` on GET /users/:handle (the MemberProfileComposer extras).
 * For good standing itself, read top-level `is_in_good_standing`.
 */
export interface MemberStanding {
  is_in_good_standing: boolean;
  since_label: string;
  /** Pre-rendered facts strip on the green ribbon, max ~3 items. */
  facts: string[];
  /**
   * F-582 M1 (trust #902): does a Caution or Risky tier currently limit
   * this member's reach? ⛔ TRI-STATE, AND NULL IS NOT FALSE:
   *   true  — you are the member, and your reach IS limited;
   *   false — you are the member, and it is not;
   *   null  — not disclosed (you are not this member).
   * Optional: absent on a backend before #902. Show something only for
   * exactly `true`, and only on the member's own file.
   */
  reach_limited?: boolean | null;
}

/** A single stat in the platform-tagged stats strip. */
export interface MemberStat {
  key: string;
  label: string;
  value: string;
  /** Pre-rendered delta string e.g. "+12 this week"; null when irrelevant. */
  delta: string | null;
  /** "phosphor" → green, "dim" → muted, "safety" → orange, "weld" → yellow. */
  delta_tone: "phosphor" | "dim" | "safety" | "weld" | null;
  /** Optional source tag e.g. "PEEPSO" or "ON-CHAIN". */
  platform: string | null;
}

/** A signed dispute summary — for the profile sidebar list. */
export interface MemberDispute {
  id: number;
  status: "open" | "resolved" | "dismissed";
  status_label: string;
  subject: string;
  body: string;
  scope_label: string;
  posted_at_label: string;
}

/** A review the member has written. */
export interface MemberReview {
  id: number;
  grade: string;
  subject: string;
  subject_handle: string;
  text: string;
  scope_label: string;
  posted_at_label: string;
  /** F-345 — the reviewed party's response, shown read-only. Optional until #686 ships. */
  reply?: ReviewReply | null;
}

/**
 * Offset pagination block shared by /users/:handle/reviews + /disputes
 * + /me/blocks. Mirrors WatchingEndpoint's pagination shape — directory-
 * style, not cursor-style (per the §V1.5 endpoint, where total_pages
 * helps the panel show a count).
 */
export interface OffsetPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

// §K1 Phase C — admin moderation queue (GET /admin/reports, POST resolve)
//
// Status int matches the schema: 0 pending, 1 resolved, 2 dismissed.
export type ModerationStatus = 0 | 1 | 2;

/** URL filter for the admin queue. 'all' returns all statuses. */
export type ModerationStatusFilter =
  | "pending"
  | "resolved"
  | "dismissed"
  | "all";

export type ModerationAction = "hide" | "dismiss" | "restore";

/**
 * §K1 admin queue post-kind filter — narrow the queue to reports
 * whose target peepso_activities row has the given act_module_id.
 * Mirrors the kinds the queue's hydration cares about (see
 * ModerationQueueService::shapeTarget). Server validates against
 * the same enum.
 */
export type ModerationTargetPostKind =
  | "status"
  | "blog"
  | "review"
  | "photo"
  | "gif"
  | "comment"
  // E-342: a post on somebody else's profile.
  | "profile_post";

export interface ModerationReporterRef {
  user_id: number;
  handle: string;
  display_name: string;
  /** /u/handle path or empty when no handle resolves. */
  profile_url: string;
}

export interface ModerationTargetRef {
  target_kind: "feed_item";
  target_id: number;
  /** Trimmed body text (excerpt for blog, content head for status/gif). Empty for kinds without bodies. */
  preview: string;
  /** The picture of a reported comment. Null for every other kind; missing on an older backend. */
  media?: CommentMedia | null;
  /** Semantic post kind (status, blog, review, photo, gif, comment, ...). Null when the activity row was deleted. */
  post_kind: string | null;
  /** Canonical post permalink (/u/{handle}/post/{code}). Empty when the code or author handle could not resolve. */
  post_url: string;
  /** Author user_id. Null when the activity row was deleted. */
  author_id: number | null;
  /** ISO 8601 UTC. Null when missing. */
  posted_at: string | null;
}

export interface ModerationReportItem {
  id: number;
  status: ModerationStatus;
  status_label: string;
  reason_code: string;
  comment: string;
  /** ISO 8601 UTC. */
  created_at: string;
  reporter: ModerationReporterRef;
  target: ModerationTargetRef;
  /** Whether the target activity is currently in the hidden table. */
  currently_hidden: boolean;
}

export interface ModerationQueueResponse {
  items: ModerationReportItem[];
  pagination: OffsetPagination;
}

export interface ResolveReportRequest {
  action: ModerationAction;
}

/**
 * Server-issued single-use recovery descriptor returned on every
 * successful resolve action. Drives the §K1 undo-toast affordance.
 *
 * IMPORTANT — see pattern-registry.md "Moderation recovery
 * affordances": this is a 30-second misclick recovery window, NOT a
 * historical-correctness mechanism. The frontend MUST treat it as
 * decorative chrome that can fail to render (the token is `null` when
 * the server skipped issuance) or expire on its own clock. The
 * server-side TTL is authoritative — the countdown is decoration.
 */
export interface ModerationUndoDescriptor {
  /** 32-char hex (^[a-f0-9]{32}$). Single-use. */
  token: string;
  /** ISO 8601 UTC. Drives the countdown rendered on the toast. */
  expires_at: string;
  /** Server's TTL value at issuance — typically 30. */
  ttl_seconds: number;
}

export interface ResolveReportResponse {
  ok: true;
  report_id: number;
  action: ModerationAction;
  currently_hidden: boolean;
  /**
   * Recovery affordance descriptor. `null` when the server elected
   * not to issue a token (defensive-dismiss fallback path, or
   * transient write failed). The frontend treats `null` as "no
   * toast" — the forward action still committed.
   */
  undo: ModerationUndoDescriptor | null;
}

/** Response from POST /bcc/v1/admin/reports/undo. */
export interface UndoReportResponse {
  ok: true;
  report_id: number;
  undone_action: ModerationAction;
  currently_hidden: boolean;
}

// Validator admin V1 — directory, global relationship history, audit-log
// health (GET /admin/validator-pages, /admin/validator-relationships/history,
// /admin/validator-relationships/health). `manage_options`-gated
// server-side; the frontend has no role gate.
//
// Source of truth until the umbrella contract §4 entries land: the
// validator admin API V1 agreed with bcc-trust on 2026-11-23.

/**
 * A user as the validator admin routes carry them. Never an email or a
 * login: the server never sends either, and this type must not grow them.
 */
export interface AdminUserRef {
  user_id: number;
  handle: string;
  display_name: string;
  /** Empty or null when the user has no avatar. */
  avatar_url: string | null;
}

/**
 * The page owner's verification as the PUBLIC Card carries
 * it (PR C1). Server copy: render `label` and `description` verbatim, never
 * text derived from `kind`. It carries no date and no method by design (the
 * public no-dates rule). A missing or blank `label` means no badge.
 */
export interface PublicOwnerVerification {
  kind: ValidatorOwnerVerificationKind;
  label: string;
  description: string;
}


/**
 * Display only — NEVER the staff lock. Whether staff may act on an owner
 * is the server's `locked_for_staff` flag (see {@link AdminValidatorPageOwner}).
 */
export type ValidatorOwnerVerificationKind = "wallet" | "staff" | "node_key";

/**
 * How the owner was verified, as stored. A staff link reads back as
 * kind "staff", method "staff". The server may add methods; an unknown
 * one renders as its raw value.
 */
export type ValidatorOwnerVerificationMethod = "wallet" | "siws" | "solana_identity" | "staff";

export interface ValidatorOwnerVerification {
  kind: ValidatorOwnerVerificationKind;
  method: ValidatorOwnerVerificationMethod;
  /**
   * Server copy for the verification ("Wallet Verified", "Node Key
   * Verified", "Staff Verified"). Display this; labels.ts is only the
   * fallback for a server that sent none.
   */
  label?: string;
  /** ISO 8601 UTC. */
  verified_at: string;
}

/**
 * The EVIDENCE type a staff link was made on: the link form's
 * `verification_method`, read back as the owner's `evidence_type`.
 */
export type ValidatorEvidenceType = "website" | "keybase" | "manual";

/**
 * Server-decided ownership state of a validator page. The frontend only
 * labels it; it never derives it from the owner or the addresses.
 */
export type AdminValidatorPageState =
  | "unclaimed"
  | "wallet_verified"
  | "staff_verified"
  | "conflict";

/** Per-state page counts — one entry per {@link AdminValidatorPageState}. */
export type AdminValidatorStateCounts = Record<AdminValidatorPageState, number>;

export interface AdminValidatorChainRef {
  slug: string;
  name: string;
}

export interface AdminValidatorDirectoryItem {
  page_id: number;
  title: string;
  slug: string;
  chain: AdminValidatorChainRef;
  operator_addresses: string[];
  state: AdminValidatorPageState;
  owner: {
    user: AdminUserRef;
    verification: ValidatorOwnerVerification;
    /** Server-decided; see {@link AdminValidatorPageOwner.locked_for_staff}. */
    locked_for_staff?: boolean;
  } | null;
  /**
   * v1.NEXT. `true` when the page's verified owner claim points to a record
   * that can't be resolved: the claimant's account or the claim row is gone,
   * or the claim no longer matches the page's bindings. Such a row has
   * `owner: null` whatever `state` says (`state` still comes from the
   * claims), its relationships read answers 503, and it offers no owner
   * action: render it as "owner record missing". `false` on every other row.
   * A server without this field reads as `false` (the row shows no owner).
   */
  owner_unreadable: boolean;
  uncovered_validator_count: number;
  /** Server-decided: whether this page's chain supports a wallet claim. */
  wallet_claim_possible: boolean;
}

/** The directory's `chains` facet: one entry per chain, with state counts. */
export interface AdminValidatorDirectoryChain {
  slug: string;
  name: string;
  wallet_claim_possible: boolean;
  counts: AdminValidatorStateCounts;
}

/** §1.5 cursor envelope plus the chain facet. */
export interface AdminValidatorDirectoryResponse {
  items: AdminValidatorDirectoryItem[];
  pagination: { next_cursor: string | null; has_more: boolean };
  chains: AdminValidatorDirectoryChain[];
  /**
   * Unique page counts across chains. Always sent. A page with validators on
   * two chains is in both chains' facets, so "All chains" reads this and
   * never the facets' sum.
   */
  total_counts: AdminValidatorStateCounts;
}

export type ValidatorRelationshipAction =
  | "linked"
  | "revoked"
  | "cancelled"
  | "wallet_unlinked"
  | "account_deleted"
  | "promoted_by_wallet"
  | "step_up_failed"
  | "step_up_expired"
  | "claim_hold_set"
  | "claim_hold_ended"
  | "claim_hold_try";

/** Which step-up the acting admin passed; null when none applied. */
export type ValidatorRelationshipStepUp = "password" | "password+code";

/**
 * One side of a history row's before → after. The contract names the
 * three fields without fixing their values, so each may be null (no
 * relationship on that side) and `role` / `status` render as sent.
 */
export interface ValidatorRelationshipSnapshot {
  role: string | null;
  status: string | null;
  /** A verification method or a staff evidence type; an unknown value renders raw. */
  method: ValidatorOwnerVerificationMethod | ValidatorEvidenceType | null;
}

export interface ValidatorRelationshipHistoryItem {
  /** Audit history event ID, separate from the canonical claim ID used by link_id. */
  id: number;
  /** ISO 8601 UTC. */
  created_at: string;
  /** Existing and future log actions are preserved; known actions have display labels. */
  action: string;
  /** Null when the account no longer exists (e.g. after `account_deleted`). */
  subject: AdminUserRef | null;
  /** Null for SYSTEM events (re-verify sweep, `step_up_expired`, invite expiry, wallet-proof supersede). */
  actor: AdminUserRef | null;
  page: { page_id: number; title: string };
  prev: ValidatorRelationshipSnapshot;
  new: ValidatorRelationshipSnapshot;
  /** A server KEY (e.g. `evidence_withdrawn`); display `reason_label`, never this. */
  reason: string | null;
  /** Server copy for `reason`; null when there's no reason. */
  reason_label: string | null;
  /**
   * Staff-entered evidence (≤2000 / ≤500 chars). PLAIN TEXT ONLY — never
   * rendered as HTML, never as a link (security D5). Null or empty when
   * the event carries none.
   */
  evidence_note: string | null;
  evidence_ref: string | null;
  step_up: ValidatorRelationshipStepUp | null;
}

/** §1.5 cursor envelope, newest first. */
export interface ValidatorRelationshipHistoryResponse {
  items: ValidatorRelationshipHistoryItem[];
  pagination: { next_cursor: string | null; has_more: boolean };
}

/** Hash-chain check over the relationship audit log. */
export interface ValidatorRelationshipHealth {
  chain_ok: boolean;
  /** ISO 8601 UTC. */
  checked_at: string;
  rows_checked: number;
  head_seq: number;
}

// Validator admin V1, PR B — one page's relationships, the step-up, and
// the owner link / revoke / cancel writes (routes 2–6, 7 per page, 8).

/** The page's current owner, as route 2 returns it. */
export interface AdminValidatorPageOwner {
  /** Canonical claim ID; the handle for revoke and cancel, separate from history event IDs. */
  link_id: number;
  user: AdminUserRef;
  verification: ValidatorOwnerVerification;
  /** Null for proof owners (no staff member linked them). */
  linked_by: AdminUserRef | null;
  /** ISO 8601 UTC. */
  linked_at: string;
  /** What the staff link was made on; null for proof owners. */
  evidence_type: ValidatorEvidenceType | null;
  /** PLAIN TEXT ONLY (security D5); null or empty when there is none. */
  evidence_note: string | null;
  evidence_ref: string | null;
  /** Server-decided: whether this link can still be cancelled. */
  cancellable: boolean;
  /**
   * Server-decided staff lock. `false` ONLY for a staff-verified owner;
   * `true` for wallet, SIWS and node-key owners and any unknown method.
   * The UI offers revoke / cancel only on an explicit `false`: missing
   * or not a boolean reads as locked (fail closed).
   */
  locked_for_staff?: boolean;
}

export interface AdminValidatorRevokeReason {
  /** Sent back as the revoke `reason`. */
  key: string;
  label: string;
}

/** GET /admin/validator-pages/:pageId/relationships. */
export interface AdminValidatorPageRelationships {
  page: { page_id: number; title: string; slug: string; chain: AdminValidatorChainRef };
  state: AdminValidatorPageState;
  owner: AdminValidatorPageOwner | null;
  /** Non-empty when competing proven claims put the page in conflict. */
  conflict_users: Array<{ user: AdminUserRef; verification: ValidatorOwnerVerification }>;
  /** The revoke reasons to offer, in order. Never hard-coded client-side. */
  revoke_reasons: AdminValidatorRevokeReason[];
}

/** The owner change a step-up is bound to. */
export type ValidatorStepUpAction = "link_owner" | "revoke_owner" | "cancel_link";

/** What a step-up confirms, before the password is added. */
export type ValidatorStepUpSubject =
  | { action: ValidatorStepUpAction; target_user_id: number }
  | ({ action: "hold_claiming" } & AdminClaimHoldFields)
  | ({ action: "end_claim_hold" } & AdminClaimHoldEndFields);

/**
 * POST /admin/validator-pages/:pageId/step-up, or …/claim-hold/step-up for
 * the two hold actions. V1's credential is the password only; the
 * wallet-signature fields come later.
 */
export type ValidatorStepUpStartRequest = ValidatorStepUpSubject & { current_password: string };

/** Times are seconds from now. The address the code went to is never sent. */
export interface ValidatorStepUpStartResponse {
  /** Opaque; sent back with the code on the action call. */
  step_up_id: string;
  expires_in: number;
  resend_after: number;
}

/** POST /admin/validator-pages/step-up/:stepUpId/resend. */
export interface ValidatorStepUpResendResponse {
  expires_in: number;
  resend_after: number;
}

/** What every V1 write carries to prove the step-up. */
export interface ValidatorStepUpProof {
  step_up_id: string;
  code: string;
}

/** POST /admin/validator-pages/:pageId/relationships. */
export interface LinkValidatorOwnerRequest extends ValidatorStepUpProof {
  user_id: number;
  role: "owner";
  verification_method: ValidatorEvidenceType;
  evidence_note: string;
  evidence_ref: string;
  /** Asked for when `link_needs_yes`: when and where the platform owner agreed. */
  owner_yes?: string;
}

/** 201. */
export interface LinkValidatorOwnerResponse {
  /** Canonical claim ID, not an audit history event ID. */
  link_id: number;
  owner: AdminValidatorPageOwner;
  /** Only while a claiming hold matters here: did an email to the administrators go out? */
  mail_sent?: boolean;
}

/** POST /admin/validator-pages/:pageId/relationships/:linkId/revoke. */
export interface RevokeValidatorOwnerRequest extends ValidatorStepUpProof {
  /** A `key` from the page's `revoke_reasons`. */
  reason: string;
  note: string;
}

export interface RevokeValidatorOwnerResponse {
  revoked: true;
}

/** POST /admin/validator-pages/:pageId/relationships/:linkId/cancel. */
export interface CancelValidatorOwnerLinkRequest extends ValidatorStepUpProof {
  note: string;
}

export interface CancelValidatorOwnerLinkResponse {
  cancelled: true;
  /** Compatibility field; the current service only removes the staff link and returns null. */
  restored_owner: AdminUserRef | null;
}

// Claiming on hold: staff stop wallet claims that use one validator key.

/** What staff enter to put claiming on hold. The confirmation is bound to it. */
export interface AdminClaimHoldFields {
  /** https, on the network project's own channel. Never opened by the server. */
  source: string;
  /** The address the announcement names; empty when it names none. */
  named_address: string;
  /** Required when `named_address` is empty. */
  note: string;
  /** Asked for when `hold_needs_yes`: when and where the platform owner agreed. */
  owner_yes: string;
}

export interface AdminClaimHoldEndFields {
  hold_id: number;
  reason: string;
}

/** A hold that has not ended. Text fields are PLAIN TEXT ONLY. */
export interface AdminClaimHold {
  id: number;
  /** The page it was set on. It covers every page with the same key. */
  page: { page_id: number; title: string; chain: AdminValidatorChainRef };
  set_by: AdminUserRef | null;
  /** ISO 8601 UTC. */
  set_at: string;
  source: string;
  source_host: string;
  named_address: string;
  note: string;
  /** The platform owner's recorded yes; empty when none was needed. */
  owner_yes: string;
  /** The last member refused while a wallet with the held key was connected. */
  last_try: { at: string; user: AdminUserRef | null } | null;
}

/** Another page of ours with the same key. */
export interface AdminClaimHoldPage {
  page_id: number;
  title: string;
  chain: AdminValidatorChainRef;
  operator_address: string;
  owner: "none" | "wallet" | "staff";
}

/** GET /admin/validator-pages/:pageId/claim-hold. Every flag is server-decided. */
export interface AdminClaimHoldState {
  page_id: number;
  chain: AdminValidatorChainRef;
  operator_address: string;
  /** False: nobody can claim this page with a wallet anyway. */
  can_hold: boolean;
  /** The chain proves a validator by its owner key (Solana). */
  owner_key_chain: boolean;
  /** The page's owner proved it with a wallet. */
  claimed_with_wallet: boolean;
  hold: AdminClaimHold | null;
  same_key: AdminClaimHoldPage[];
  hold_needs_yes: boolean;
  /** The same for a hold that names an owner key (Solana). */
  owner_key_needs_yes: boolean;
  link_needs_yes: boolean;
  /** Solana: another page's owner key is on hold. */
  owner_key_hold_elsewhere: boolean;
}

export interface AdminClaimHoldRequest extends ValidatorStepUpProof, AdminClaimHoldFields {}
export interface AdminClaimHoldEndRequest extends ValidatorStepUpProof, AdminClaimHoldEndFields {}

export interface AdminClaimHoldWriteResponse {
  /** At least one administrator's email went out. */
  mail_sent: boolean;
}

/** GET /admin/claim-holds: every hold that has not ended, newest first. */
export interface AdminClaimHoldListResponse {
  items: AdminClaimHold[];
}

/**
 * POST /admin/users/search with the JSON body `{ q }` — at most 10.
 * Matches handle or display name, or an exact email or login, and never
 * echoes either back. Over the per-administrator limit the route answers
 * 429 `bcc_rate_limited` with `Retry-After`, not an empty result.
 */
export interface AdminUserSearchResponse {
  items: AdminUserRef[];
}

// Admin Halls (F-597 topic Halls) — GET / POST /admin/halls and
// PATCH /admin/halls/:id. `manage_options`-gated server-side; the
// frontend has no role gate.
//
// Source of truth: umbrella contract §4.34 (routes in bcc-trust #904).

/** `null` is a Hall the server can't place in either kind. */
export type AdminHallKind = "chain" | "topic";

/**
 * Which inputs the edit form may enable. Server-decided: a topic Hall
 * all three; every other Hall (chain, no kind) description only. The UI
 * enables an input ONLY on an exact `true`; missing or not a boolean
 * reads as not editable (fail closed).
 */
export interface AdminHallEditable {
  name: boolean;
  description: boolean;
  topic_label: boolean;
}

export interface AdminHall {
  id: number;
  slug: string;
  name: string;
  /** Empty or null when the Hall has none. */
  description: string | null;
  hall_kind: AdminHallKind | null;
  /** Topic Halls only. */
  topic: { slug: string; label: string } | null;
  /** Chain Halls only: the chain's slug. */
  chain: string | null;
  member_count: number;
  /** Absent on a server before §4.34.1. */
  owner?: AdminHallOwner;
  editable: AdminHallEditable;
  links: { self: string };
}

/**
 * Who owns a Hall. `none`: the owner's account doesn't exist. `unknown`:
 * the owner couldn't be read just now; never show it as "no owner".
 */
export interface AdminHallOwner {
  state: "ok" | "none" | "unknown";
  user: AdminUserRef | null;
}

/** GET /admin/halls — page-numbered, not a cursor. */
export interface AdminHallListResponse {
  items: AdminHall[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
}

/**
 * POST /admin/halls — creates a topic Hall. `topic_slug` becomes the
 * PERMANENT address `/communities/{topic_slug}`. The server owns every
 * rule beyond presence and length.
 */
export interface CreateAdminHallRequest {
  /** 1–80. */
  name: string;
  /** ≤50: lowercase letters and digits in hyphen-separated runs. */
  topic_slug: string;
  /** 1–60. */
  topic_label: string;
  /** ≤1000; omitted when empty. */
  description?: string;
}

/**
 * 201. `incomplete`: the Hall exists but its ownership needs a repair;
 * submitting the same topic again repairs it. `message` is server copy
 * and never renders.
 */
export interface CreateAdminHallResponse {
  status: "created" | "incomplete";
  message: string;
  hall: AdminHall;
  /** The audit log couldn't record the write. */
  audit_degraded: boolean;
}

/** PATCH /admin/halls/:id — only the fields that change. */
export interface UpdateAdminHallRequest {
  name?: string;
  description?: string;
  topic_label?: string;
}

export interface UpdateAdminHallResponse {
  hall: AdminHall;
  audit_degraded: boolean;
}

/**
 * A row of GET /admin/communities/without-owner (contract §4.34.1): a
 * community of any kind whose owner's account doesn't exist.
 */
export interface OwnerlessCommunity {
  id: number;
  /** Null, like `links.self`, for a secret community and when the privacy couldn't be read. */
  slug: string | null;
  name: string;
  /** Null when it couldn't be read. */
  kind: "user" | "hall" | "nft" | "validator" | "system" | null;
  /** Null when it couldn't be read. Administrators can't open a secret one. */
  privacy: "open" | "closed" | "secret" | null;
  member_count: number;
  can_appoint: {
    allowed: boolean;
    reason_code: "kind_not_supported" | "kind_unknown" | "several_owners" | null;
  };
  /** An earlier appointment stopped halfway; only this member's can finish it. */
  unfinished_for: AdminUserRef | null;
  links: { self: string | null };
}

/** Cursor-paged by community number. A page can be short while `has_more`. */
export interface OwnerlessCommunitiesResponse {
  items: OwnerlessCommunity[];
  pagination: { has_more: boolean; next_cursor: number | null };
}

/** POST /admin/communities/:id/owner — the administrator's own password. */
export interface AppointCommunityOwnerRequest {
  user_id: number;
  current_password: string;
}

export interface AppointCommunityOwnerResponse {
  group_id: number;
  /** Null only when the name couldn't be read; the appointment stands. */
  owner: AdminUserRef | null;
  audit_degraded: boolean;
}

// Private validator team management, read half (contract §4.37, bcc-trust #991).
//
// Users are the same `{user_id, handle, display_name, avatar_url}` object
// the admin routes carry (AdminUserRef): never an email or a login.
//
// ⛔ No relationship history or evidence here. Those are staff-only and
// never reach a member-facing response, not even the owner's own page.

export type ValidatorTeamRole = "administrator" | "representative";

export interface ValidatorTeamMembership {
  membership_id: number;
  user: AdminUserRef;
  role: ValidatorTeamRole;
  /** Every role starts as an invite; it becomes active on accept. */
  status: "pending" | "active";
  /** Who invited them; null when staff did (see `added_by_staff`) or the account is gone. */
  added_by: AdminUserRef | null;
  added_by_staff: boolean;
  /** ISO 8601 UTC. */
  invited_at: string;
  /** ISO 8601 UTC; pending invites only (they expire after 7 days). */
  expires_at: string | null;
  accepted_at: string | null;
  show_publicly: boolean;
  /**
   * Added without a password re-confirmation, so delegator-reaching
   * powers newly granted to their role wait until someone re-confirms
   * them. Server-decided; the UI only shows it.
   */
  needs_reconfirm: boolean;
}

/** The validator page a team screen belongs to. */
export interface ValidatorTeamPageRef {
  page_id: number;
  title: string;
  slug: string;
}

/**
 * What the viewer may do to their OWN membership on the team screen. Route
 * 5's `can` also carries the power booleans and the invite and remove
 * permissions; they belong to the management screens and are left out of
 * this type until those screens read them. Each key is a permission
 * triple: read it through `readPermission`, never object truthiness.
 */
export interface ValidatorTeamSelfCan {
  leave: CardPermissionEntry;
  set_visibility: CardPermissionEntry;
}

/**
 * GET /me/validator-pages/:pageId/team. The screen renders the page, the
 * viewer's role, the roster and the viewer's own membership controls.
 * `requires_password_to_invite` and `recovery` are part of the response
 * but belong to the management screens; they are left out of this type
 * until those screens read them.
 */
export interface ValidatorTeamResponse {
  page: ValidatorTeamPageRef;
  viewer: {
    /** "owner" is the page owner; null `membership_id` and `show_publicly` then. */
    role: "owner" | ValidatorTeamRole;
    membership_id: number | null;
    show_publicly: boolean | null;
  };
  can: ValidatorTeamSelfCan;
  /**
   * Representatives get the active members only (their own membership is
   * one of them); pending invites go to the owner and administrators
   * only. Rendered as sent.
   */
  items: ValidatorTeamMembership[];
}

/** Accept (and the management screens' re-confirm): the membership as it now stands. */
export interface ValidatorTeamMembershipResponse {
  membership: ValidatorTeamMembership;
}

/** POST /me/validator-pages/:pageId/team/leave. */
export interface LeaveValidatorTeamResponse {
  left: true;
}

/** PATCH /me/validator-pages/:pageId/team/visibility: body and response (the saved value). */
export interface ValidatorTeamVisibility {
  show_publicly: boolean;
}

/** One pending invite to the viewer (GET /me/team-invites). */
export interface MyTeamInvite {
  membership_id: number;
  page: ValidatorTeamPageRef;
  role: ValidatorTeamRole;
  /** Null when staff added them (`added_by_staff`) or the account is gone. */
  invited_by: AdminUserRef | null;
  added_by_staff: boolean;
  /** ISO 8601 UTC. */
  invited_at: string;
  /** ISO 8601 UTC. */
  expires_at: string;
}

/** GET /me/team-invites; an empty page can carry `has_more: true`. */
export interface MyTeamInvitesResponse {
  items: MyTeamInvite[];
  pagination: FeedPagination;
}

/** POST /me/team-invites/:membershipId/decline. */
export interface DeclineTeamInviteResponse {
  declined: true;
}

interface MyValidatorTeam {
  membership_id: number;
  page: ValidatorTeamPageRef;
  role: ValidatorTeamRole;
}

/** GET /me/validator-teams; active memberships only, separate from owner claims. */
export interface MyValidatorTeamsResponse {
  items: MyValidatorTeam[];
  pagination: FeedPagination;
}

// §K1 Phase B — content reports (POST /me/reports)
//
// Reason taxonomy is locked here in lockstep with ContentReportService::
// REASON_CODES. Adding/renaming a reason needs both edges to ship together.
export type ContentReportReason =
  | "spam"
  | "harassment"
  | "hate"
  | "violence"
  | "misinformation"
  | "other";

/**
 * What a content report may target.
 *
 * `announcement` targets the NOTICE ITSELF, not its feed projection. The
 * client sends the notice's own id and nothing else — no page id, no
 * author id, no activity id — and the server resolves the page from
 * `post_parent` and reads the author itself.
 *
 * ⚠ `target_id` is a BODY field, so §4.32.4's "path identifiers are bare
 * numeric, view-model identifiers are prefixed" rule is necessary but not
 * sufficient here: a prefixed id is never a path segment, yet it could
 * still be sent as a value. It must not be. The bare numeric form is the
 * only accepted one — see {@link announcementTargetId}.
 */
export type ContentReportTargetKind = "feed_item" | "announcement";

/** Optional comment cap. Mirrors ContentReportService::COMMENT_MAX_LENGTH. */
export const CONTENT_REPORT_COMMENT_MAX_LENGTH = 500;

export interface CreateContentReportRequest {
  target_kind: ContentReportTargetKind;
  target_id: number;
  reason_code: ContentReportReason;
  /** Optional, except when reason_code === "other" (server-enforced). */
  comment?: string;
}

export type CreateContentReportResponse = {
  ok: true;
  report_id: number;
  /** "created" on first file, "existing" on idempotent retry. */
  status: "created" | "existing";
};

// ─────────────────────────────────────────────────────────────────────
// Member report — POST /bcc/v1/report-user (api-contract §4.27)
//
// Distinct from the content report above: this targets a MEMBER
// (reported_user_id), not a feed_item. Reason taxonomy is locked in
// lockstep with DisputeController::report_user's `reason_key` enum —
// adding/renaming a reason needs both edges to ship together. Unlike
// content reports there is no idempotent success status: the endpoint
// returns only `{ message }`, and the "already filed" case comes back
// as the `already_reported` error code (409), not a success body.
export type UserReportReason =
  | "spam"
  | "harassment"
  | "fraud"
  | "misinformation"
  | "inappropriate"
  | "impersonation"
  | "other";

/** `reason_detail` cap. Mirrors the DisputeController maxLength. */
export const USER_REPORT_DETAIL_MAX_LENGTH = 1000;

/**
 * F-311 (M5): minimum `reason_detail` when the reason requires one. Mirrors
 * the server's BCC_DISPUTES_MIN_DETAIL_LENGTH (10); the form used to accept
 * one character and the server answered `detail_required`.
 */
export const USER_REPORT_DETAIL_MIN_LENGTH = 10;

/**
 * Exactly one of the two: a member, or the operator of a validator page by
 * the page's id. The website never knows who that member is.
 */
export type UserReportTarget =
  | { reported_user_id: number; page_id?: never }
  | { page_id: number; reported_user_id?: never };

export type CreateUserReportRequest = UserReportTarget & {
  reason_key: UserReportReason;
  /** Required (server-enforced) when reason_key === "other". */
  reason_detail?: string;
};

export type CreateUserReportResponse = {
  message: string;
};

/**
 * §K1 Phase A — one row in the viewer's block list. Server-shaped.
 *
 * Since bcc-trust #759 (contract #334), `handle`, `display_name`,
 * `avatar_url` and `profile_url` are all "" when no member holds `user_id`
 * (any positive id can be blocked, and a blocked member can be deleted)
 * or the blocker may not view that member's profile; the two cases are
 * indistinguishable. Before it, the server sent a `member-<id>` fallback
 * handle and name. `user_id` is always set, and unblocking needs only that.
 */
export interface MyBlockEntry {
  user_id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
  /** Pre-resolved /u/handle path; empty string when no handle. */
  profile_url: string;
}

export interface MyBlocksResponse {
  items: MyBlockEntry[];
  pagination: OffsetPagination;
}

/** Result of POST /me/blocks. `state` distinguishes first vs duplicate. */
export interface BlockUserResponse {
  ok: true;
  user_id: number;
  state: "created" | "existing";
}

/** Result of DELETE /me/blocks/:user_id. `removed` is false when no row. */
export interface UnblockUserResponse {
  ok: true;
  user_id: number;
  removed: boolean;
}

/**
 * §V1.5 — paginated reviews response. `hidden=true` when the target
 * user has reviews_hidden=true AND the viewer isn't the owner; the
 * panel renders a "private" placeholder in that case.
 */
export interface UserReviewsResponse {
  items: MemberReview[];
  pagination: OffsetPagination;
  hidden: boolean;
}

/** §V1.5 — paginated disputes response. Same hidden-flag semantics. */
export interface UserDisputesResponse {
  items: MemberDispute[];
  pagination: OffsetPagination;
  hidden: boolean;
}

/** §D5 dispute reason length bounds — mirrored from BCC_DISPUTES_MIN_REASON_LENGTH / MAX in bcc-trust.php. */
export const DISPUTE_REASON_MIN_LENGTH = 20;
export const DISPUTE_REASON_MAX_LENGTH = 1000;

// ────────────────────────────────────────────────────────────────────────
// Dispute system — open community voting (Rank Phase 6, contract v1.60).
//
// Two flows:
//   1. OPEN — page owner files a dispute against a downvote on their page
//      (POST /bcc/v1/disputes). A community vote opens on the case, and
//      BCC staff confirm its result or decide differently.
//   2. COMMUNITY VOTE — eligible members cast uphold / reject ballots
//      (POST /disputes/{id}/vote), can change or withdraw them, and read
//      their own C10-safe viewer state (GET /disputes/{id}/vote). Tallies
//      stay sealed until staff have decided.
//
// Read flow (already wired): the user's profile "Disputes" tab reads from
// /users/:handle/disputes, which reflects the dispute rows the user has
// filed.
// ────────────────────────────────────────────────────────────────────────

/**
 * One vote on a page that the page owner can choose to dispute. Returned
 * by GET /bcc/v1/disputes/votes/:page_id. Owner-only endpoint (server
 * 403s otherwise). Only `downvote` rows are disputable per §D5; we
 * surface upvotes too so the picker can show context, but the modal
 * disables the "Dispute" button on them.
 */
export interface DisputableVote {
  /** Vote row id — passed back to POST /disputes as `vote_id`. */
  id: number;
  voter_name: string;
  vote_type: "upvote" | "downvote";
  /** Trust-weighted score (rounded to 2dp). */
  weight: number;
  /** Optional review-style reason text. May be empty. */
  reason: string;
  /** ISO 8601 UTC, or null if the vote row predates timestamp tracking. */
  date: string | null;
  /**
   * True when this vote already has an active dispute open. The picker
   * surfaces this so the owner can't double-file (server would 409 anyway).
   */
  already_disputed: boolean;
}

/**
 * Request body for POST /bcc/v1/disputes. Server validates min/max
 * length on `reason` (min from BCC_DISPUTES_MIN_REASON_LENGTH constant).
 * `evidence_url` is optional — frontend sanitizes empty → omitted.
 */
export interface OpenDisputeRequest {
  vote_id: number;
  reason: string;
  evidence_url?: string;
}

/**
 * Response body for POST /bcc/v1/disputes. The server returns the
 * created dispute id and a human-readable confirmation message. The site
 * uses its own words, with a link to the dispute.
 */
export interface OpenDisputeResponse {
  dispute_id: number;
  message: string;
}

/**
 * Status enum for a dispute row, mirrored from the backend's
 * BCC\Trust\Disputes\Domain\DisputeStatus class.
 *
 *   - reviewing          → community vote open, or closed and waiting for
 *                          staff (`awaiting_staff`)
 *   - accepted           → staff decided the downvote was unfair; it was
 *                          struck
 *   - rejected           → staff decided to keep the downvote
 *   - dismissed          → the dispute ended without a decision about the
 *                          downvote
 *   - timeout_no_quorum  → no decision: the vote had no clear result and
 *                          staff made none; downvote stands but no reporter
 *                          penalty (distinguished from rejected on purpose)
 */
export type DisputeStatus =
  | "reviewing"
  | "accepted"
  | "rejected"
  | "dismissed"
  | "timeout_no_quorum";

/**
 * One row in the /disputes/mine list (reporter view) — the controller's
 * formatDispute() shape.
 *
 * C10: NO tallies here at any status. Until staff have decided nothing may
 * expose totals, and the closed tally is served exclusively by
 * GET /disputes/{id}/vote (the outcome is carried by `status`).
 */
export interface Dispute {
  /** Dispute id — passed to /disputes/{id}/vote. */
  id: number;
  vote_id: number;
  page_id: number;
  page_title: string;
  voter_name: string;
  /** Reporter display name; null when the account no longer resolves. */
  reporter_name: string | null;
  reason: string;
  /** Empty string when no evidence link was attached. */
  evidence_url: string;
  status: DisputeStatus;
  /**
   * Voting has ended and staff haven't decided. `status` still reads
   * `reviewing`. Optional: an older backend doesn't send it.
   */
  awaiting_staff?: boolean;
  /**
   * The downvote was already gone when the decision was carried out, so
   * nothing was removed or kept: show the dispute as closed, whatever
   * `status` says. Also `false` when it couldn't be read. Optional: an older
   * backend doesn't send it.
   */
  downvote_gone?: boolean;
  /** ISO 8601 UTC. */
  created_at: string;
  /** ISO 8601 UTC. Null until the decision is carried out. */
  resolved_at: string | null;
}

/** Ballot vocabulary for the community dispute vote. */
export type DisputeVoteChoice = "uphold" | "reject";

/**
 * Request body for POST /bcc/v1/disputes/{id}/vote. Casting with an
 * active ballot changes it (same-choice re-submit is an idempotent
 * no-op); the recast budget and cooldown are engine-enforced.
 */
export interface CastDisputeVoteRequest {
  choice: DisputeVoteChoice;
}

/**
 * What staff decided (DisputeVoteService::DECISION_TO_VIEW), which can differ
 * from the members' vote: `upheld` → dispute accepted / downvote struck,
 * `rejected` → downvote stands, `inconclusive` → no decision (pairs with the
 * `timeout_no_quorum` dispute status; no reporter penalty).
 */
export type DisputeVoteOutcome = "upheld" | "rejected" | "inconclusive";

/**
 * The viewer's OWN ballot facts — the only per-viewer data the server
 * exposes while the vote is open (C10: no running totals, ever).
 */
export interface DisputeVoteViewer {
  /** Null when the viewer has no active ballot on this dispute. */
  my_choice: DisputeVoteChoice | null;
  /** §16.6 snapshot weight of the viewer's ballot; null when no ballot. */
  my_effective_weight: number | null;
  can_change: boolean;
  can_withdraw: boolean;
  /**
   * How often the viewer can still change their vote, or vote again after
   * taking it back. 0 once the vote takes no more votes.
   */
  changes_left: number;
  /** ISO 8601 UTC. When their vote can be changed or taken back; null when that is now, or without a vote. */
  next_action_at: string | null;
  /**
   * May the viewer vote on this dispute, or change their vote? Taking a vote
   * back is `can_withdraw` alone.
   */
  can_vote: PointsPermissionEntry;
}

/** What a dispute is about: a page, or a member whose review is disputed. */
export interface DisputePage {
  /** Null for a page type without a card. */
  kind: "validator" | "project" | "creator" | "member" | null;
  /** For a member, a general sentence. */
  title: string;
  /** Relative frontend path. */
  url: string | null;
}

/** The text of a dispute. It never says who gave the downvote. */
export interface DisputeCase {
  page: DisputePage;
  /** What the page owner wrote. */
  reason: string;
  evidence_url: string | null;
  /** ISO 8601 UTC. */
  filed_at: string | null;
  /** Null once the downvote is no longer shown; `text` is null for one without words. */
  downvote: { text: string | null } | null;
}

/** A dispute the viewer may vote on. */
export interface OpenDisputeItem {
  id: number;
  page: DisputePage;
  reason: string;
  /** ISO 8601 UTC. */
  expires_at: string | null;
  my_choice: DisputeVoteChoice | null;
}

/** An ended vote the viewer took part in. */
export interface EndedDisputeItem {
  id: number;
  page: DisputePage;
  my_choice: DisputeVoteChoice | null;
  awaiting_staff: boolean;
  /** Null until staff have decided, and for a dismissed dispute. */
  outcome: DisputeVoteOutcome | null;
  downvote_gone: boolean;
  /** It ended because the member deleted the review. Missing on an older backend. */
  review_deleted?: boolean;
  /** ISO 8601 UTC. */
  closed_at: string | null;
}

/**
 * GET /bcc/v1/disputes/open, the dispute room. `items` is empty when
 * `viewer.can_vote` refuses. A page can hold fewer rows than asked for, even
 * none, while `has_more` is true. `ended` comes on the first page only.
 */
export interface DisputeRoomResponse {
  viewer: { can_vote: PointsPermissionEntry };
  items: OpenDisputeItem[];
  ended: EndedDisputeItem[];
  pagination: { next_cursor: string | null; has_more: boolean };
}

/**
 * §17.3 closed-only tally. Weighted — there is no fixed denominator;
 * render weight_uphold against weight_reject.
 */
export interface DisputeVoteTally {
  counted_voters: number;
  weight_uphold: number;
  weight_reject: number;
}

/**
 * Viewer state for the community dispute vote — the response body of
 * GET / POST / DELETE /bcc/v1/disputes/{id}/vote (mutations return the
 * refreshed state). Served `Cache-Control: private, no-store`.
 *
 * While `status === "open"`: status + windows + the viewer's own ballot
 * facts ONLY. After close: `closed_at` and `awaiting_staff`. `outcome`,
 * `tally` and `downvote_gone` come once staff have decided, and only for
 * members who voted, the owner who filed the dispute and the member who gave
 * the downvote. A closed state with none of the three and
 * `awaiting_staff: false` is for everybody else, or couldn't be read: show no
 * result.
 */
export interface DisputeVoteViewerState {
  dispute_id: number;
  /** Poll status — "open" while ballots are being collected. */
  status: "open" | "closed";
  /** ISO 8601 UTC. */
  opened_at: string;
  /** ISO 8601 UTC — earliest instant the vote can close decisively. */
  binding_earliest_at: string;
  /** ISO 8601 UTC — the vote resolves inconclusive at this deadline. */
  expires_at: string;
  viewer: DisputeVoteViewer;
  /** Null for a viewer who may not read it. */
  case: DisputeCase | null;
  /** Closed-only. */
  awaiting_staff?: boolean;
  /** Staff's decision. Absent until they have decided; null when dismissed. */
  outcome?: DisputeVoteOutcome | null;
  /** Closed-only. ISO 8601 UTC. */
  closed_at?: string | null;
  /**
   * The members' votes. Absent until staff have decided, when dismissed, and
   * when too few votes counted to show them; read null as absent.
   */
  tally?: DisputeVoteTally | null;
  /** See `Dispute.downvote_gone`. Comes with `outcome` and `tally`. */
  downvote_gone?: boolean;
  /** It ended because the member deleted the review. Comes with `outcome`. */
  review_deleted?: boolean;
}

/** Live-shift feed row — recent on-chain activity attributed to the member. */
export interface MemberLiveShiftEvent {
  id: string;
  /** Pre-rendered short label e.g. "Watched OSMO-VALIDATOR-7". */
  label: string;
  /** Pre-rendered short timestamp e.g. "2m". */
  ago: string;
  /** Optional metric e.g. "+RARE". */
  metric: string | null;
}

/** 52-week shift-log cell. Server pre-computes the bucket. */
export interface ShiftLogDay {
  date: string;
  /** 0–4 intensity bucket. 0 = empty, 4 = furnace. */
  level: 0 | 1 | 2 | 3 | 4;
  /** Pre-rendered tooltip e.g. "Mar 12 · 4 actions". */
  tooltip: string;
}

/** Per-activity-type breakdown that sits next to the shift log. */
export interface MemberActivityBreakdown {
  key: "pulls" | "reviews" | "reactions" | "disputes" | "posts";
  label: string;
  description: string;
  count: number;
  delta_label: string | null;
  /** Visual swatch: which accent the icon panel uses. */
  tone: "safety" | "weld" | "ink" | "verified";
}

/** Profile tab counts (header strip). */
export interface MemberTabCount {
  key:
    | "watching"
    | "reviews"
    | "written"
    | "activity"
    | "disputes"
    | "network"
    | "groups";
  label: string;
  /**
   * v1.49 split: key `reviews` counts reviews RECEIVED (matches the
   * tab's content since v1.48; public — never hidden), key `written`
   * counts reviews AUTHORED (reviews_hidden governed).
   */
  count: number;
  /**
   * §K2: server marks a tab `hidden=true` for non-self viewers when the
   * owner has hidden that surface. Frontend renders a "private" placeholder
   * inside the tab body; the count remains 0 from the server.
   */
  hidden: boolean;
}

/**
 * Phase-4 rich profile shape — kept as an alias for back-compat with
 * existing component prop types. The server now returns this shape on
 * `GET /users/:handle` (composed by MemberProfileComposer alongside
 * the §3.1 base), so consumers can use either name interchangeably.
 *
 * Prefer `MemberProfile` in new code; this alias may be removed in a
 * future contract amendment once all imports converge.
 */
export type Phase4MemberProfile = MemberProfile;

// ─────────────────────────────────────────────────────────────────────
// MemberProfile — §3.1 User view-model, what GET /users/:handle returns.
// ─────────────────────────────────────────────────────────────────────

/**
 * §3.1 User view-model.
 *
 * Own-only blocks (`living`, `progression`, `capabilities`,
 * `ux_helpers`) are present when `is_self === true` and OMITTED ENTIRELY
 * (not null) on others' profiles. Optional in the type accordingly.
 *
 * `wallets` follows the same own-only rule, but ENFORCED BY EMPTINESS
 * rather than by field omission: the array is fully populated on your own
 * profile and `[]` on everyone else's. Nothing about another member's
 * wallets crosses the boundary — not a masked address, not a link id.
 * The old "privacy floor" (ship `address_short` to strangers) was itself
 * the leak; a masked address is a wallet identifier.
 * See docs/wallet-privacy-policy.md.
 */

// ─────────────────────────────────────────────────────────────────────
// §4.20 Trust Attestation Layer view-model extensions
//
// View-model fields added to MemberProfile and Card per the §J wire
// contract. All optional on the FE type — backend may emit them in
// later Phase 1 increments; the FE renders sensible empty states when
// they're absent.
//
// See `docs/trust-attestation-layer.md` (constitution) and
// `docs/api-contract-v1.md` §4.20 §J.6 for the full contract.
// ─────────────────────────────────────────────────────────────────────

/**
 * Positive-only public reliability badge per §J.3.2 asymmetric-display
 * rule. There is NO negative public badge — operators whose reliability
 * softens simply lose their positive badge, never gaining a negative one.
 */
export type ReliabilityStandingPublic =
  | "highly_reliable"
  | "consistent"
  | "newly_active";

/**
 * Five-state synthesis classifier per §J.2. Mutually exclusive — every
 * entity falls into exactly one state. `polarizing` is intelligence,
 * not condemnation; `disputed` flags active multi-claim contention;
 * `well_regarded` and `untested` surface without alarm UI.
 */
export type DivergenceState =
  | "untested"
  | "well_regarded"
  | "poorly_regarded"
  | "polarizing"
  | "disputed";

/**
 * Aggregate attestation counts for an entity card or operator profile.
 * Server-rolled per §A2; FE never derives.
 */
export interface AttestationSummary {
  vouch_count: number;
  stand_behind_count: number;
}

/**
 * Derived negative signals composing with the divergence_state
 * classification. Per §J.4.1 synthesis-invisibility, these are
 * OUTCOMES of the synthesis math — never the rules themselves.
 */
export interface NegativeSignals {
  /** Active dispute (state ∈ open/in_panel). Real-time flag. */
  under_review: boolean;
  /** Five-state divergence classification. */
  divergence_state: DivergenceState;
  /** Rapid reputation_score swing in a rolling window (nightly worker). */
  volatile: boolean;
  /** Open dispute + open content-report total. */
  unresolved_claims_count: number;
}

/**
 * Whether the viewer has cast an attestation on this target.
 * Self-aware per §A2 — server resolves the viewer relationship.
 */
export interface ViewerAttestation {
  vouch: { id: number; created_at: string } | null;
  stand_behind: { id: number; created_at: string } | null;
}

/**
 * Minimal `{allowed, unlock_hint}` permission entry — the shape the
 * server emits for the per-author `can_vouch` field on feed/comment
 * author blocks (no `reason_code`, unlike CardPermissionEntry). When
 * `allowed === false`, `unlock_hint` carries the server-authoritative
 * aspirational copy (render verbatim) or is `null` (self → omit slot).
 */
export interface AuthorVouchPermission {
  allowed: boolean;
  unlock_hint: string | null;
}

/** Attestation kinds available at V1 per §J.1. */
export type AttestationKind = "vouch" | "stand_behind";

/**
 * Attestor mini-view embedded in roster rows. Public-display only —
 * the numeric reliability score is structurally absent per the
 * §J.3.2 asymmetric-display rule. Per the §J.4.1 synthesis-
 * invisibility reconciliation, per-attestation weights
 * (`weight_at_time`, `decayed_weight`) are server-side only and do
 * NOT appear here either.
 */
export interface AttestationRosterAttestor {
  id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
  /**
   * §C1 reputation tier — categorical only. Public-display safe.
   */
  reputation_score?: number;
  /**
   * §J.3.2 positive-only public badge. Absent when the attestor
   * hasn't earned one (asymmetric-display rule).
   */
  reliability_standing: ReliabilityStandingPublic | null;
  /**
   * §J.6 attestor badges array. V1 catalogue:
   * `highly_reliable` / `consistent` / `newly_active` /
   * `early_read`. Asymmetric-display rule preserved — no negative
   * badges exist in the catalogue.
   */
  badges: string[];
  /**
   * §J.1 dormancy signal — true when the attestor has had no
   * platform activity in the dormancy window (default 60 days).
   * Drives the roster's visual dimming per the long-term graph
   * health refinements. Optional during Phase 1 backend rollout.
   */
  is_dormant?: boolean;
}

/**
 * Per-row roster item from `GET /entities/:target_kind/:target_id/
 * attestations` per §J.4.
 */
export interface AttestationRosterItem {
  id: number;
  kind: AttestationKind;
  attestor: AttestationRosterAttestor;
  /**
   * §J.3.2.1 marker — this attestation was a pre-consensus call
   * (first backing on the target, or in the early window).
   * Drives the subtle "EARLY READ" marker on the row. Independent
   * of whether the attestor carries the broader `early_read` badge.
   */
  is_pre_consensus_pick: boolean;
  /**
   * Position in the attestation sequence on this target.
   * Provided for transparency but the FE does NOT display the
   * number on the row — the position is used by server-side
   * sorting; the FE renders the order it receives.
   */
  attestation_order: number;
  context_note: string | null;
  created_at: string;
  revoked_at: string | null;
}

/**
 * Aggregate summary from `GET /entities/:target_kind/:target_id/
 * attestations` per §J.4. Per the consistency-audit reconciliation,
 * the legacy `divergence_signal` field was removed; the entity
 * view-model's `divergence_state` is the authoritative divergence
 * surface.
 */
export interface AttestationRosterSummary {
  vouch_count: number;
  stand_behind_count: number;
}

export interface AttestationRosterResponse {
  items: AttestationRosterItem[];
  summary: AttestationRosterSummary;
  pagination: {
    page: number;
    per_page: number;
    total_pages: number;
    has_more: boolean;
  };
  /**
   * True only when `items` holds every attestation the request asks for,
   * with nobody left out. A visitor's answer that says so is what every
   * member would get. Absent on a backend from before the field: read it
   * as false.
   */
  complete?: boolean;
}

// ─────────────────────────────────────────────────────────────────────
// V2 Trust Attestation Layer — Slice C mutation surfaces (§4.20 §J.2 / §J.3).
//
// Three endpoints under /bcc/v1/me/attestations:
//   POST                  — cast (vouch | stand_behind)
//   DELETE /:id           — revoke (idempotent soft-delete)
//   POST   /:id/reaffirm  — refresh decay baseline (§J.2.1)
//
// All three are self-only, Bearer-authed, no-store. Each error code
// in the §J.2 catalogue is locked; the FE branches on `error.code`
// (never on `error.message` per the §γ error-contract rule).
// ─────────────────────────────────────────────────────────────────────

/** §J.6 target taxonomy — covers operator profiles + the three card kinds. */
export type AttestationTargetKind =
  | "user_profile"
  | "validator_card"
  | "project_card"
  | "creator_card";

/** Body for POST /me/attestations. */
export interface AttestationCastRequest {
  kind: AttestationKind;
  target_kind: AttestationTargetKind;
  target_id: number;
  /**
   * Optional rationale; server-capped at 280 chars, trimmed,
   * sanitized via WordPress `sanitize_textarea_field`. Empty / null
   * is the common case — most casts ship without context.
   */
  context_note?: string | null;
}

/**
 * Self-view attestor summary returned on cast / revoke / reaffirm.
 * Per §J.3.2 asymmetric-display, the numeric reliability fields are
 * SELF-ONLY — these responses always represent the viewer's own
 * action, so the fields are present (V1 may emit null while Slice E
 * computes the real values).
 */
export interface AttestorSummarySelf {
  /** Active stand_behind attestations cast by this operator. */
  stand_behind_slots_used: number;
  /** Effective slot count = tier baseline + graduated bonus. */
  stand_behind_slots_total: number;
  /**
   * Self-only — never exposed to third-party queries.
   * V1 emits 0 while §J.1 graduation lands in Slice E.
   */
  stand_behind_slots_graduated: number;
  /** §J.1 dormancy flag. V1 baseline `false`; Slice E computes. */
  is_dormant: boolean;
  /**
   * §J.3.2 positive-only public standing badge. V1 default
   * `"newly_active"`; Slice E computes the full classification.
   */
  reliability_standing: ReliabilityStandingPublic;
  /** V1 catalogue: highly_reliable / consistent / newly_active / early_read. */
  badges: string[];
  /**
   * Self-only numeric reliability. V1 returns null pending Slice E.
   */
  operator_reliability: number | null;
  /** Self-only §J.3.2.1 sub-track. V1 null. */
  consensus_reliability: number | null;
  /** Self-only §J.3.2.1 sub-track. V1 null. */
  early_read_accuracy: number | null;
}

/** §J.2 cast response — same shape for status='created' (201) and 'existing' (200). */
export interface AttestationCastResponse {
  id: number;
  status: "created" | "existing";
  kind: AttestationKind;
  target_kind: AttestationTargetKind;
  target_id: number;
  /** §J.4.1 — V1 weight is 1.0; synthesis applies decay at read-time (Slice E). */
  weight_at_time: number;
  context_note: string | null;
  /** ISO 8601 UTC. */
  created_at: string;
  /** ISO 8601 UTC or null if never reaffirmed. */
  reaffirmed_at: string | null;
  /**
   * §J.2 decay surface — current effective weight + as-of timestamp.
   * V1 returns weight_at_time + created_at (no decay yet); Slice E
   * computes from the decay curve.
   */
  decay: {
    current_weight: number;
    as_of: string;
  };
  attestor_summary: AttestorSummarySelf;
}

/** §J.3 revoke response. */
export interface AttestationRevokeResponse {
  id: number;
  /** ISO 8601 UTC. */
  revoked_at: string | null;
  attestor_summary: AttestorSummarySelf;
}

/**
 * One row in the §J.2 `slot_holders[]` picker payload, returned in
 * the `error.data` of a `bcc_attestation_bandwidth_exhausted` (409)
 * response when a new stand_behind cast is refused.
 *
 * Each row is one of the operator's currently-active stand_behind
 * commitments. The FE renders a small picker so the operator can
 * release one (changing assessment) to make room for another.
 *
 * `target_label` + `target_link` are server-rendered per §A2 — the
 * FE does NOT compose display copy. Empty strings indicate the
 * target is deleted / unresolvable; the FE renders the row without
 * a clickable affordance in that case (rare; defense-in-depth).
 */
export interface SlotHolder {
  id: number;
  kind: "stand_behind";
  target_kind: AttestationTargetKind;
  target_id: number;
  /** Server-rendered display label, e.g. "@phillip" or "Cosmos Hub". */
  target_label: string;
  /** Server-rendered relative URL, e.g. "/u/phillip" or "/v/cosmos-hub". */
  target_link: string;
  /** ISO 8601 UTC. */
  created_at: string;
  context_note: string | null;
}

/**
 * Shape of `error.data` on `bcc_attestation_bandwidth_exhausted`
 * (409). Carries the picker payload + the slot accounting so the
 * FE can render the dialog without re-fetching anything.
 */
export interface BandwidthExhaustedData {
  slot_holders: SlotHolder[];
  slots_total: number;
  slots_used: number;
}

/**
 * §J.5 trend direction — three-state classifier. Never numeric:
 * the operator sees direction, not magnitude, per the §2.7 status-
 * anxiety mitigation (no real-time ticker, no percentage delta).
 *
 * V1 baseline: every operator gets `steady` until Slice E populates
 * the rolling reliability history.
 */
export type ReliabilityTrendDirection = "softening" | "steady" | "improving";

/**
 * Shape of `GET /bcc/v1/me/reliability` per §J.5 — the operator's
 * self-mirror surface. Self-only by construction: the numeric
 * `operator_reliability` + the trend block live ONLY on this route,
 * for the requester. Third-party surfaces carry only the categorical
 * `reliability_standing` per §J.3.2.
 *
 * V1 baselines (Slice E populates from `bcc_attestor_reliability_cache`):
 *   - `operator_reliability` = 0.0
 *   - `reliability_standing` = "newly_active"
 *   - `track_record.outcomes.*` = 0
 *   - `trends.reliability_30d_ago` = 0.0
 *   - `trends.reliability_90d_ago` = 0.0
 *   - `trends.direction` = "steady"
 *   - `stand_behind_allocation.slots_recyclable_count` = 0
 *   - `stand_behind_allocation.next_slot_unlocks_at` = null
 *
 * Live counts shipped today:
 *   - `since_attestation_count` (lifetime cast count from DB)
 *   - `stand_behind_allocation.slots_total` (tier baseline)
 *   - `stand_behind_allocation.slots_used` (active rows count)
 */
export interface MeReliabilityResponse {
  /**
   * 0.0–1.0 numeric — operator's reliability as a judge of others.
   * Self-only by §J.3.2 asymmetric-display rule. V1 baseline 0.0;
   * Slice E populates from the operator-reliability synthesis.
   */
  operator_reliability: number;
  /**
   * Categorical positive-only badge — same enum the public roster
   * carries. V1 baseline `"newly_active"` for every operator.
   */
  reliability_standing: ReliabilityStandingPublic;
  /**
   * Lifetime attestation cast count (vouch + stand_behind, including
   * revoked rows). Real on day one — bounded query against
   * `bcc_trust_attestations`.
   */
  since_attestation_count: number;
  stand_behind_allocation: {
    slots_total: number;
    slots_used: number;
    /**
     * Count of currently-allocated stand_behind slots whose
     * decayed_weight has crossed the 50% threshold. V1 baseline 0;
     * Slice E populates as the decay function ships.
     */
    slots_recyclable_count: number;
    /** ISO 8601 UTC — null until graduated-bonus tracker is implemented. */
    next_slot_unlocks_at: string | null;
  };
  track_record: {
    total_attestations: number;
    outcomes: {
      targets_disputed_and_upheld: number;
      targets_disputed_and_dismissed: number;
      targets_received_further_attestations: number;
      targets_clean_and_active: number;
    };
  };
  trends: {
    reliability_30d_ago: number;
    reliability_90d_ago: number;
    direction: ReliabilityTrendDirection;
  };
  /**
   * §J.5 PR-8a — the operator's own divergence-state classification.
   * Same five-state enum as `NegativeSignals.divergence_state` on entity
   * cards; surfaced here as SELF-ONLY context per §J.10 q14 (the
   * categorical badge ships publicly via §J.6 negative_signals; the
   * paired `explainer` body below is self-only).
   */
  divergence_state: DivergenceState;
  /**
   * Server-pinned headline + body explaining the current divergence
   * state in plain language. Per §A2 the FE renders both strings
   * verbatim — no client-side recomposition, no enum→copy mapping.
   * Lives ONLY on `/me/reliability` (third-party endpoints carry the
   * state slug but never the explainer body). The body is calibrated
   * per §2.7 status-anxiety mitigation — descriptive, not prescriptive.
   */
  explainer: {
    state: DivergenceState;
    headline: string;
    body: string;
  };
}

export interface MemberProfile {
  id: number;
  /** Alias of `id`. Server emits both so callers using either name work. */
  user_id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
  /**
   * §3.1 cover_photo_url — absolute URL to the user's PeepSo cover
   * photo, or null when no custom cover is set. Frontend renders a
   * default treatment in the null case.
   */
  cover_photo_url: string | null;
  /**
   * §3.1 cover_photo_position — crop position percentages (0–100)
   * for the cover photo. `{x: 50, y: 50}` is center (the default).
   * Always present; backed by PeepSo's
   * peepso_cover_position_x / peepso_cover_position_y user_meta.
   */
  cover_photo_position: { x: number; y: number };
  /**
   * ISO 8601 UTC. For other viewers it is month-truncated (the 1st,
   * 00:00Z) or absent (bcc-trust privacy change, Phillip 2026-11-24).
   * Render only through formatJoinDate (month + year); never compute an
   * age or a day from it.
   */
  joined_at?: string | null;
  is_self: boolean;
  trust_score: number;
  /**
   * §4.20 cosmetic rename of `trust_score`. Backend dual-emits during
   * the Phase 1 release cycle per §J.11 migration. FE prefers
   * `reputation_score` when present; falls back to `trust_score`.
   * Optional on the FE type because backend may not ship it in the
   * earliest Phase 1 increments.
   */
  reputation_score?: number;
  /**
   * §J.3.2 asymmetric-display rule: positive-only public badge. Absent
   * (undefined) when the operator hasn't earned a public badge. Null
   * is reserved for explicit "no current standing" semantics from the
   * server; FE treats undefined and null the same way.
   */
  reliability_standing?: ReliabilityStandingPublic | null;
  /**
   * §J.6 aggregate attestation counts. Optional during Phase 1
   * rollout; FE renders empty-state copy when absent.
   */
  attestation_summary?: AttestationSummary;
  /**
   * §J.6 derived negative signals composing with the divergence_state
   * classification. Optional — backend ships when synthesis layer is
   * live.
   */
  negative_signals?: NegativeSignals;
  /**
   * §J.6 viewer-aware attestation relationship — does the viewer
   * currently have a vouch / stand_behind cast against this target?
   * Optional during Phase 1 rollout.
   */
  viewer_attestation?: ViewerAttestation;
  reputation_tier: ReputationTier;
  reputation_tier_label: string;

  /**
   * Rank redesign Phase 5 — the C8 disambiguator. `ranked` → render the
   * rank chip from `rank_label`; `new_member` → render the distinct
   * NewMemberChip; ABSENT (old backend / data failure) → render no
   * rank-related chip at all. Never fabricate "New Member" from absence.
   */
  member_state?: MemberState;
  /** Earned rank slug. Null for New Members (Phase 5); non-null string on old backends. */
  rank: string | null;
  /** Pre-rendered rank label. Null for New Members (Phase 5). */
  rank_label: string | null;
  is_in_good_standing: boolean;
  /**
   * Moderation flags. ⚠ The member's and administrators' to see (trust #902,
   * F-582): every other viewer receives `[]`, so an empty list means
   * "nothing to show YOU", never "no flags". Never infer anything from it.
   */
  flags: string[];
  /**
   * Contract v1.228 (F-518): whether a search engine may index this profile,
   * the anonymous answer whoever asks. The robots tag reads exactly this.
   * Optional: absent means "do not index".
   */
  indexable?: boolean;
  /** Plain string. Server-sanitized. §3.1 contract. */
  /** `null` when the member keeps it off their profile and the reader is somebody else. */
  bio: string | null;
  /**
   * Pre-shaped bio for the rich profile components — paragraphs,
   * signature line, and viewer-aware edit flag. Server reshapes
   * `bio` into this triple per §A2 so the page renders verbatim
   * without a client-side `split('\n\n')` derivation. Always
   * present in the response (even when bio is empty: paragraphs
   * is a single empty string).
   */
  bio_block: {
    paragraphs: string[];
    signature_line: string;
    is_editable: boolean;
  };
  primary_hall: { id: number; slug: string; name: string } | null;
  halls: MemberHall[];
  /**
   * OWN ACCOUNT ONLY — `[]` for every viewer who is not the profile
   * owner. Do not render this anywhere a different user can see, and do
   * not use `.length` as a "has verified wallet" signal (use
   * `verifications.wallets_verified`). See docs/wallet-privacy-policy.md.
   */
  wallets: MemberWallet[];
  /**
   * Identity-verification status per `UserViewService::getProfile`.
   * `x_verified` / `github_verified` are true only when an active,
   * verified row exists in `bcc_trust_user_verifications`. The
   * `*_username` siblings carry the public handle for display.
   * `wallets_verified` is the count of verified wallet links. It is
   * repository-sourced and accurate for EVERY viewer — it is the only
   * wallet signal permitted to cross a member boundary. Per-wallet
   * detail lives on the parallel `wallets` array, which is own-account-
   * only and empty for visitors, so never compute this from its length.
   *
   * Surfaced on `/me/progression` (own-file context) and the
   * §3.1 verified panel on /u/[handle].
   */
  verifications: {
    x_verified: boolean;
    x_username: string | null;
    github_verified: boolean;
    github_username: string | null;
    wallets_verified: number;
    /**
     * PeepSo profile-fields completeness percentage (0–100). Sourced
     * from `PeepSoUser::profile_fields_stats.completeness` — same
     * primitive QuestValidator uses for the COMPLETE_PROFILE quest.
     * Surfaced on /me/progression as the 4th VERIFIED IDENTITY row.
     */
    profile_completeness: number;
    /**
     * OWN VIEW ONLY — server verdict for the "profile complete" state
     * (QuestValidator applies its own threshold; the client never
     * mirrors the number). Absent for non-self viewers AND on old prod
     * backends — treat absence as NOT complete (C8: never fabricate
     * completeness from missing data).
     */
    profile_complete?: boolean;
  };
  counts: MemberCounts;
  /** OWN VIEW ONLY — the member's own switches. Absent for everybody else. */
  privacy?: MemberPrivacy;
  permissions: MemberPermissions;
  /**
   * §K1 Phase A — true when the viewer is currently blocking this
   * profile's owner. Drives the Block/Unblock CTA copy. Always false
   * for anonymous viewers and self-views.
   */
  viewer_blocking: boolean;
  /**
   * E-342: does this viewer get the "Posts from others" section here? The
   * server's answer, and the only thing that makes the section exist.
   * Absent (an older server, or switched off) is the same as `false`.
   */
  shows_profile_posts?: boolean;
  links: MemberLinks;
  // Own-only blocks — present iff `is_self === true`.
  living?: MemberLiving;
  progression?: MemberProgression;
  /**
   * §2.6 capabilities — replaced the feature-access block at the Phase 5
   * atomic cutover. Optional-tolerant: old backends ship that legacy block
   * instead (which the FE no longer reads); absence means "no gating
   * info" — hide gating hints, do NOT render a denied state (the
   * backend enforces at action time regardless).
   */
  capabilities?: MemberCapabilities;
  ux_helpers?: MemberUxHelpers;
  // ── Phase 4 rich-profile additions composed by MemberProfileComposer ──
  // These ship on every profile fetch (own + others) so the page can
  // render with a single SSR call. Per §A2 every formatted string is
  // server-rendered.
  card: Card;
  standing: MemberStanding;
  identity_meta: Array<{ label: string; value: string }>;
  stats: MemberStat[];
  shift_log: {
    days: ShiftLogDay[];
    summary: string;
    month_ticks: string[];
  };
  activity_breakdown: MemberActivityBreakdown[];
  reviews: MemberReview[];
  disputes: MemberDispute[];
  live_shift: MemberLiveShiftEvent[];
  tabs: MemberTabCount[];
  /**
   * F-255 (contract v1.NEXT, §3.2) — is the viewer watching this, and the
   * handle to unwatch it with (`DELETE /me/watching/:follow_id?source=`).
   * THE source of truth for every watch button: never derive it from a
   * page of `GET /me/watching` (there is no cap on watches, so any page is
   * partial). `null` = the server could not tell (read failed); render an
   * unknown state, not "Watch". `false` / `null` for anonymous viewers and
   * on one's own card. Optional for deploy skew; absent → unknown.
   */
  viewer_is_watching?: boolean | null;
  viewer_watch?: ViewerWatch | null;
  /**
   * Profile section visibility (umbrella #290 / bcc-trust #682), already
   * resolved for THIS viewer: the owner always gets every key true; for
   * anyone else a section the owner hid comes back false AND its payload
   * as the documented empty. Driven by the owner's `show_*_on_profile`
   * prefs (`halls` ← `show_groups_on_profile`; `reviews`/`disputes` are
   * the inverted §K2 `reviews_hidden`/`disputes_hidden` flags).
   *
   * OPTIONAL — absent on older backends; treat every section as visible.
   */
  sections?: MemberProfileSections;
}

export interface MemberProfileSections {
  about: boolean;
  verifications: boolean;
  halls: boolean;
  operator: boolean;
  blogs: boolean;
  reviews: boolean;
  disputes: boolean;
}

// ────────────────────────────────────────────────────────────────────────
// §V1.5 OAuth connections (X + GitHub).
//
// Backend lives at /wp-json/bcc-trust/v1/{x,github}/* — see XController
// + GitHubController. The auth-init endpoint returns an OAuth URL the
// caller redirects the browser to; the callback redirects back with a
// ?x_verified=success|error or ?github_verified=success|error param.
// ────────────────────────────────────────────────────────────────────────

/** GET /x/auth → opaque auth URL the browser redirects to. */
export interface XAuthUrlResponse {
  auth_url: string;
}

/** GET /x/status — disconnected vs connected shape. */
export type XStatusResponse =
  | { connected: false }
  | {
      connected: true;
      username: string;
      verified_at: string | null;
      last_synced: string | null;
    };

/**
 * POST /x/complete and POST /github/complete (contract §4.25, v1.NEXT).
 * Bearer required. The request body is `{ ticket }`: a one-time secret
 * (64 hex) the returning browser received in the URL fragment, sent in the
 * body only.
 */
export interface XCompleteResponse {
  connected: true;
  username: string;
}

/** POST /x/disconnect. */
export interface XDisconnectResponse {
  disconnected: true;
  username: string | null;
}

/** POST /x/verify-share — confirms the user actually tweeted the site URL. */
export interface XVerifyShareResponse {
  verified: boolean;
  already_done?: boolean;
  message?: string;
}

/** GET /github/auth → opaque auth URL the browser redirects to. */
export interface GitHubAuthUrlResponse {
  auth_url: string;
}

/** GET /github/status — disconnected vs connected shape. */
export type GitHubStatusResponse =
  | { connected: false }
  | {
      connected: true;
      username: string;
      verified_at: string | null;
      last_synced: string | null;
      followers: number;
      repos: number;
      orgs: number;
    };

export interface GitHubCompleteResponse {
  connected: true;
  username: string;
}

/** POST /github/disconnect. */
export interface GitHubDisconnectResponse {
  disconnected: true;
  username: string | null;
}

/**
 * POST /bcc-trust/v1/github/refresh (contract §4.25). The server
 * re-fetches the member's GitHub stats and re-applies the page impact.
 * `trust_boost` and `fraud_reduction` are server-side weights: they are
 * typed to mirror the contract and are never rendered.
 */
export interface GitHubRefreshResponse {
  refreshed: true;
  username: string;
  trust_boost: number;
  fraud_reduction: number;
}

// ────────────────────────────────────────────────────────────────────────
// §V1.5 — linked wallets (§B2 multi-wallet linking).
//
// Backend: WalletController. GET /wallets lists the current user's wallet
// links; DELETE /wallets/:id unlinks one. Idempotent — DELETE on a
// missing/foreign id returns removed:false rather than 404.
// ────────────────────────────────────────────────────────────────────────

export interface LinkedWallet {
  id: number;
  wallet_address: string;
  chain_slug: string;
  chain_name: string;
  /** "evm", "cosmos", "solana", etc. — drives icon mapping. */
  chain_type: string;
  /** Block explorer URL for this chain (server-built). */
  explorer_url: string;
  /** "user" for self-linked, "project" when attached to a project page. */
  wallet_type: string;
  /** Optional human label (rare in V1; usually empty). */
  label: string;
  is_primary: boolean;
  verified: boolean;
  created_at: string | null;
  /**
   * v1.NEXT (bcc-trust, "the member's wallet list names the pages that end
   * with a wallet"): the validator pages the member would no longer own
   * without this wallet. `team_ends`: the page has team members or open
   * invitations, which end with it. `[]` for nearly every wallet. `null`, or
   * absent on an older backend, means NOT KNOWN, never "no page ends". Shown
   * by `unlinkQuestion` (components/settings/unlink-question).
   */
  ends_pages?: { name: string; team_ends: boolean }[] | null;
}

export interface MyWalletsResponse {
  items: LinkedWallet[];
  /**
   * Account-recovery posture, returned alongside the wallet list so the
   * §V2 recovery-email banner can render without a second round-trip.
   *
   *  - has_recovery_email: a real (non-placeholder) recovery email is on
   *    file and verified.
   *  - verified_wallet_count: how many of the user's linked wallets have
   *    passed signature verification — drives the banner's urgency copy
   *    (a single verified wallet with no recovery email = lockout risk).
   *  - available_at / available_reason (F-332, bcc-trust #658): when the
   *    wallet-signed add-recovery-email path opens (ISO-8601 UTC, or null)
   *    and why it is gated. Optional — an older backend omits both, and
   *    the client then shows the form as before.
   */
  recovery: {
    has_recovery_email: boolean;
    verified_wallet_count: number;
    available_at?: string | null;
    available_reason?: "signup_wallet" | "wallet_age" | null;
    /**
     * F-253 (contract v1.130): does the member know a password? `false`
     * (a wallet or OAuth signup that never set one) → the email / password
     * / delete forms confirm with a wallet signature instead; `true` or
     * `null` (unknown, older account) → the current-password field only.
     * Optional for deploy skew; absent behaves like `null`.
     */
    has_password?: boolean | null;
    /**
     * Is the address on the account confirmed by a code? `true`: confirmed.
     * `false`: a real address that was never confirmed (it still waits for
     * its code, or a legacy account), so the member gets no account notices —
     * Settings offers "Confirm your email". `null`: nothing to confirm (no
     * address, and none waiting). Optional for deploy skew; absent behaves like `null`.
     */
    email_confirmed?: boolean | null;
  };
}

export interface UnlinkWalletResponse {
  ok: true;
  id: number;
  removed: boolean;
  /**
   * Present ONLY on a true removal of the caller's own wallet
   * (`removed: true`). A replacement bearer: with the server option
   * `bcc_unlink_revokes_sessions` ON, every earlier bearer is revoked
   * first, so this is the caller's only working session. The client
   * MUST store it (useUnlinkWallet does) on every unlink.
   */
  token?: string;
  expires_in?: number;
  token_type?: "Bearer";
}

// ────────────────────────────────────────────────────────────────────────
// §V2 — recovery email (attach a real, deliverable email to a wallet-only
// account, proven by a fresh wallet signature + a 6-digit OTP).
//
// Backend: MyAccountEndpoint. Two-step:
//   1. POST /me/account/recovery-email        — sign + submit email → OTP sent
//   2. POST /me/account/recovery-email/verify — confirm the OTP → email bound
// ────────────────────────────────────────────────────────────────────────

export interface RecoveryEmailRequestBody {
  wallet_address: string;
  chain_slug: string;
  /** base64/hex signature over the authed nonce challenge. */
  signature: string;
  email: string;
  /** Cosmos carries pub_key + chain_id here; other chains send {}. */
  extra?: Record<string, string>;
}

export interface RecoveryEmailRequestResponse {
  ok: true;
  /** Masked form of the submitted email, safe to echo back in the UI. */
  email_masked: string;
  /** Seconds until the OTP expires. */
  expires_in: number;
}

export interface VerifyRecoveryEmailBody {
  /** 6-digit OTP from the recovery-email message. */
  code: string;
}

export interface VerifyRecoveryEmailResponse {
  ok: true;
  /** The now-confirmed recovery email (full, not masked). */
  email: string;
  /**
   * A replacement bearer: the server revokes every earlier one when it
   * confirms the recovery email (support agent 1, pending). The client
   * MUST store it (useVerifyRecoveryEmail does). Optional so an older
   * backend, which neither revokes nor returns one, still works.
   */
  token?: string;
  expires_in?: number;
  token_type?: "Bearer";
}

// ────────────────────────────────────────────────────────────────────────
// Account email change — verify-before-apply.
//
// Backend: MyAccountEndpoint. Two-step:
//   1. PATCH /me/account/email        — current password + new address.
//      Nothing changes yet: the new address is held pending and a 6-digit
//      code is mailed to it.
//   2. POST  /me/account/email/verify — the code. Only now is the address
//      applied, and every earlier bearer is revoked, so the response
//      carries a replacement the client MUST swap to (same as the
//      password change).
// ────────────────────────────────────────────────────────────────────────

/**
 * GET /me/account/email — the caller's own address, in full. Private: it is
 * read only on Settings → Account and never logged, stored or put in an
 * address line. Both fields null = no usable address on the account;
 * `email_confirmed: false` = a real address still waiting for its code. A
 * database error is an error answer, never null.
 */
export interface MyAccountEmail {
  email: string | null;
  email_confirmed: boolean | null;
}

/** PATCH /me/account/email — a new address: held pending, code sent. */
export interface AccountEmailChangePending {
  ok: true;
  pending: true;
  /** Masked new address, safe to echo back in the UI. */
  email_masked: string;
  /** Seconds the code stays valid (900). */
  expires_in: number;
}

/** PATCH /me/account/email — the address is already the account's. */
export interface AccountEmailChangeUnchanged {
  ok: true;
  pending: false;
}

export interface VerifyAccountEmailChangeBody {
  /** 6-digit code from the message sent to the new address. */
  code: string;
}

export interface VerifyAccountEmailChangeResponse {
  ok: true;
  /** The newly applied address (full, not masked). */
  email: string;
  /** Replacement bearer for THIS session. A live credential — never log or store it. */
  token: string;
  /** Seconds until the replacement expires. */
  expires_in: number;
  token_type: "Bearer";
}

/**
 * Error codes POST /me/account/email/verify answers with (bcc-trust
 * #395). Branch on the CODE; the status is only a secondary guard:
 *
 *   bcc_invalid_otp     422 — wrong code; the pending change is kept
 *   bcc_invalid_request 400 — no pending change (never requested,
 *                             expired after 15 min, or superseded)
 *   bcc_invalid_request 422 — the code was empty (validated client-side
 *                             first, so not normally reached)
 *   bcc_conflict        409 — address taken meanwhile; pending dropped
 *   bcc_rate_limited    429 — 10 attempts per hour
 *   bcc_internal_error  500 — retryable
 *   bcc_unauthorized    401
 */
export type VerifyAccountEmailChangeErrorCode =
  | "bcc_invalid_otp"
  | "bcc_invalid_request"
  | "bcc_conflict"
  | "bcc_rate_limited"
  | "bcc_internal_error"
  | "bcc_unauthorized";

// ────────────────────────────────────────────────────────────────────────
// §I1 V1.5 — notification preferences (bell event toggles + email digest).
//
// Backend: NotificationPrefs / MyNotificationPrefsEndpoint. Storage in
// wp_usermeta `bcc_notif_pref_*`. Per-flag defaults: email_digest off,
// all bell events on.
// ────────────────────────────────────────────────────────────────────────

/**
 * Bell event types that carry a user-facing toggle. Mirrors
 * NotificationType::ALL — names match 1:1 across the stack so a
 * cross-stack grep finds both sides cleanly.
 */
export type BellEventType =
  | "bcc_reaction"
  | "bcc_review"
  | "bcc_review_reply"
  | "bcc_card_watched"
  | "bcc_rank_up"
  | "bcc_rank_demoted"
  | "bcc_rank_recovery_started"
  | "bcc_rank_recovery_reminder"
  | "bcc_rank_decay_warning"
  | "bcc_rank_finding_issued"
  | "bcc_rank_appeal_outcome"
  | "bcc_rank_finding_reversed"
  | "bcc_welcome"
  | "bcc_mention"
  | "bcc_hall_post"
  | "bcc_comment_received"
  | "bcc_attestation_vouch_received"
  | "bcc_attestation_stand_behind_received"
  | "bcc_attestation_revoked"
  | "bcc_attestation_reaffirmed"
  | "bcc_holder_community_live"
  | "bcc_delegator_group_removed"
  | "bcc_content_auto_hidden"
  | "bcc_claim_badge_removed"
  | "bcc_announcement_hidden"
  | "bcc_announcement_restored"
  // Validator admin V1 (bell only). To every admin: an owner linked,
  // revoked or link cancelled. To the member: ownership granted or removed.
  | "bcc_validator_owner_linked"
  | "bcc_validator_owner_revoked"
  | "bcc_validator_owner_link_cancelled"
  | "bcc_validator_ownership_granted"
  | "bcc_validator_ownership_removed"
  // Validator team. To the invitee: a member or BCC staff invited them to
  // join a validator page's team. Bell only; the link opens their validator pages.
  | "bcc_validator_team_invited"
  // To a member whose accepted role on such a team ended. Bell only; the
  // link opens the page.
  | "bcc_validator_team_ended"
  // E-342. Somebody wrote on the member's profile. Bell only.
  | "bcc_profile_post";

export interface NotificationPrefs {
  email_digest: boolean;
  bell: Record<BellEventType, boolean>;
  push: PushPrefs;
  /**
   * Server-side push capability flag. True when the BCC_PUSH_VAPID_PUBLIC_KEY
   * wp-config constant is configured (the server can actually deliver
   * push). False otherwise — frontends should hide / disable the
   * "Enable push" CTA on a false value, even when the browser supports
   * push, to avoid a click-and-fail flow on cold start.
   *
   * Optional in the type for backward-compatibility with stale clients
   * during deploy windows; the server emits it unconditionally on
   * /me/notification-prefs responses (server-rendered as `false` when
   * the constant is missing rather than omitted). Treat `undefined` the
   * same as `false`.
   *
   * @since 2026-05-13 — stabilization-plan Phase β / item 2
   */
  push_available?: boolean;
}

/**
 * PATCH body — every key optional. Bell / push may carry only the
 * events the user is changing; missing types are left untouched on
 * the server.
 */
export interface NotificationPrefsPatch {
  email_digest?: boolean;
  bell?: Partial<Record<BellEventType, boolean>>;
  push?: PushPrefsPatch;
}

// ────────────────────────────────────────────────────────────────────────
// V2 Phase 1 — web push.
//
// Backend: NotificationPrefs::PUSH_TYPES + MyPushSubscriptionEndpoint.
// The push event taxonomy is intentionally narrower than the bell —
// bell shows everything; push is "you really need to know" only.
// ────────────────────────────────────────────────────────────────────────

/**
 * Push event keys — must match NotificationPrefs::PUSH_TYPES on the
 * server. Short forms because they're scoped to the `push.events`
 * sub-object; the dispatcher maps each to its underlying source hook
 * (e.g. `review` ← `bcc_review_published`).
 */
export type PushEventType =
  | "review"
  | "dispute_outcome"
  | "mention"
  | "hall_post"
  | "comment_received"
  | "attestation_vouch_received"
  | "attestation_stand_behind_received"
  | "attestation_revoked"
  | "attestation_reaffirmed";

export interface PushPrefs {
  enabled: boolean;
  events: Record<PushEventType, boolean>;
}

export interface PushPrefsPatch {
  enabled?: boolean;
  events?: Partial<Record<PushEventType, boolean>>;
}

// ────────────────────────────────────────────────────────────────────────
// Members directory — GET /bcc/v1/members.
//
// Slim, list-shaped read of every member. Sibling to the entity-card
// directory (validator/project/creator); this one shows humans. Click
// a card → navigate to /u/:handle for the full profile.
//
// Backed by UserViewService::getSummary on the server. Privacy is
// honored at the server: a member with `real_name_hidden` set shows up
// here with display_name = "@handle".
// ────────────────────────────────────────────────────────────────────────

export interface MemberSummary {
  id: number;
  handle: string;
  display_name: string;
  /** Absolute URL or empty string when no avatar resolved. */
  avatar_url: string;
  /**
   * ISO 8601 UTC; month-truncated or absent for other viewers (see
   * MemberProfile.joined_at). Not rendered; never compute an age from it.
   */
  joined_at?: string | null;
  /**
   * Pre-rendered tier word. Mirrors the same field on the full
   * `MemberProfile` (`/users/:handle`); the accompanying `reputation_tier`
   * slug is what list-shaped UIs use for the color/border accent, so the
   * word isn't rendered twice next to the rank chip.
   *
   * "Risky" / "Caution" / "Neutral" / "Trusted" / "Elite" — never null.
   */
  reputation_tier_label: string;

  /**
   * Rank redesign Phase 5 — C8 disambiguator, same rule as
   * `MemberProfile.member_state`. Optional: old backends omit it, and
   * absence means "render no rank-related chip", never "new member".
   */
  member_state?: MemberState;
  /** "Apprentice" / "Journeyman" / etc. — null for New Members (Phase 5). */
  rank_label: string | null;
  is_in_good_standing: boolean;
  /** Moderation/account flags ("suspended", "fraud_review", etc.). */
  flags: string[];
  /**
   * Augmented trust score per §D5 — base reputation_score + clamped
   * lifetime participation bonus, [0, 100]. The directory's anchor
   * "is this a real operator?" number; everything else is decoration.
   */
  trust_score: number;
  /**
   * Watchers count (followers, passive side of `peepso_follower`).
   * Frontend renders with the floor's term ("watchers"); the wire
   * field stays `followers_count` to match the §3.1 `counts.followers`
   * naming on the full profile.
   */
  followers_count: number;
  /**
   * Watching count (the active side of the same `peepso_follower`
   * graph) — how many accounts this member watches. Same naming logic
   * as `followers_count`: the wire keeps the graph's word, the frontend
   * renders the floor's term.
   */
  following_count: number;
  /**
   * The user's primary Hall — the row pointed to by their
   * `bcc_primary_hall_group_id` user_meta. Null when no primary set
   * (or the pointer no longer resolves to an active Hall). Same
   * shape as `MemberProfile.primary_hall`.
   */
  primary_hall:
    | { id: number; slug: string; name: string }
    | null;
  /**
   * Count of PeepSo pages this user owns (`peepso_page_members`
   * rows where `pm_user_status = 'member_owner'`). `> 0` is the
   * "this user is a builder/operator, not just a community member"
   * signal. The directory card now uses `owned_pages_by_type` for
   * the typed-badge rendering; this raw count stays in the wire
   * format for callers that don't need the breakdown.
   */
  owned_pages_count: number;
  /**
   * Per-canonical-type count of `member_owner` pages, derived from
   * the PeepSo page-categories taxonomy. Each bucket counts pages
   * tagged with the corresponding category — pages can be tagged
   * with multiple categories, so the sum across types may exceed
   * `owned_pages_count` for a multi-categorized portfolio. Pages
   * with no recognized category don't contribute to any bucket.
   *
   * Type slugs are stable (`validator | project | nft | dao`) and
   * decoupled from the underlying PeepSo category slugs (which
   * are admin-controlled and may include legacy typos).
   */
  owned_pages_by_type: {
    validator: number;
    project: number;
    nft: number;
    dao: number;
  };
  /**
   * §3.1 cover_photo_url mirrored onto the slim summary so the
   * directory's flippable card front face can render the cover
   * image. Null when the user hasn't set a custom cover; frontend
   * renders a tier-tinted gradient fallback in that case.
   */
  cover_photo_url: string | null;
  /**
   * Identity proofs for the back-of-card "Verified" panel.
   * `x_verified` / `github_verified` are true only when an active,
   * verified row exists in `bcc_trust_user_verifications`; the
   * `*_username` siblings carry the public handle for click-through
   * display. `wallets_verified` is the count of verified wallet
   * links — per-wallet detail lives on `MemberProfile.wallets`.
   */
  verifications: {
    x_verified: boolean;
    x_username: string | null;
    github_verified: boolean;
    github_username: string | null;
    wallets_verified: number;
  };
  /**
   * Lifetime activity counts for the back-of-card "On The Floor"
   * panel. `endorsements_received` aggregates across all pages this
   * user owns. `solids_received` counts `KIND_SOLID` reactions on
   * activities the user owns (returns 0 when the reaction set isn't
   * seeded yet). `reviews_written` and `disputes_signed` mirror the
   * `MemberCounts` fields of the same name.
   */
  engagement: {
    endorsements_received: number;
    solids_received: number;
    reviews_written: number;
    disputes_signed: number;
  };
}

/**
 * §4.4 `/members?type=...` filter — canonical type slugs accepted by
 * the directory's type filter. Mirror of `MemberSummary.owned_pages_by_type`
 * keys; intentionally identical so a chip click uses the same slug as
 * the badge it lights up.
 */
export type MembersTypeFilter = "validator" | "project" | "nft" | "dao";

// MembersRankFilter REMOVED. The `rank` filter was retired server-side in
// contract v1.36 along with the `bcc_user_ranks` table it queried; the
// frontend kept sending an ignored `?rank=` param for 19 days, so all three
// chips returned identical unfiltered lists while advertising a Foreman rank
// nobody could hold and omitting Master, which people actually have.
// Rank is auto-derived from the feature-access level and is not filterable.

/**
 * §4.4 `verified[]` filter — one verification axis. Multi-select
 * with AND semantics: passing `["x", "github"]` returns members
 * with BOTH X and GitHub verified.
 */
export type MembersVerifiedAxis = "x" | "github" | "wallet";

/**
 * §4.4 `type_counts` — global count of distinct users with ≥1 owned
 * page per canonical type. Independent of the active `q` and `type`
 * filters: the directory's chip strip uses these to render
 * `VALIDATORS · 5`, and a filter-specific empty state uses them to
 * suggest alternative non-zero chips.
 */
export type MembersTypeCounts = {
  [Type in MembersTypeFilter]: number;
};

export interface MembersResponse {
  /**
   * §4.4 — each row is the full member `Card` view-model (with the
   * `member_dossier` block) so the directory renders the canonical
   * CardFactory trading card. `MemberSummary` survives for the
   * review-author / dispute-flagger / cold-start / group-member /
   * mention-picker surfaces that still consume the slim shape.
   */
  items: Card[];
  pagination: OffsetPagination;
  type_counts: MembersTypeCounts;
}

// ─────────────────────────────────────────────────────────────────────
// Group Detail Page (§4.7.5 / §4.7.6 / §4.7.7) — cross-kind single-group
// view-model + scoped feed + paginated roster.
//
// SOURCE OF TRUTH for these shapes is the PHPDoc on
// `GroupsService::getGroup` and `GroupMembersService::listMembers` —
// the contract doc additions for §4.7.5/§4.7.6/§4.7.7 were promised
// but never merged, so the PHP is canonical.
//
// Privacy gate is server-enforced (defense-in-depth, §S):
//   secret + non-member → 404 (never leaks existence)
//   closed + non-member → 200 with feed_visible=false, members_visible=false
//   open OR member      → full view-model
//
// Frontend rule (§A2 / §S): NO client-side eligibility recomputation.
// Render strictly off `feed_visible`, `members_visible`, and the
// `permissions` block; surface `unlock_hint` strings VERBATIM.
// ─────────────────────────────────────────────────────────────────────

/**
 * Per-permission entry on the detail-page response. Same shape as
 * `GroupPermissionEntry` (§4.7.2) but kept distinct so a future
 * divergence (e.g. detail-page-only `requires_2fa` reason) doesn't
 * silently widen the §4.7.2 surface.
 */
export interface GroupDetailPermissionEntry {
  allowed: boolean;
  unlock_hint: string | null;
  /**
   * Stable machine-readable reason. Known values per
   * `GroupsService::resolveCanJoin` / `resolveCanLeave` /
   * `resolveCanReadFeed`:
   *   `auth_required`, `already_member`, `not_member`,
   *   `not_eligible`, `requires_approval`, `invite_only`,
   *   `membership_required`, and on `can_join` `suspended` (bcc-trust
   *   #908: the viewer's account is suspended; `unlock_hint` says so).
   *   Unknown values tolerated for forward
   *   compat — never branch UI off the message text.
   */
  reason_code: string | null;
}

/**
 * Permissions block on `GroupDetailResponse`. Adds `can_read_feed`
 * versus `GroupPermissions` (§4.7.2) — the §4.7.5 detail page is the
 * only surface that needs it because it's the only one that renders
 * the scoped feed inline.
 */
export interface GroupDetailPermissions {
  can_join: GroupDetailPermissionEntry;
  can_leave: GroupDetailPermissionEntry;
  can_read_feed: GroupDetailPermissionEntry;
  /**
   * F-272 (v1.132) — may this viewer ASK to join? Allowed only for a
   * signed-in non-member of a closed plain (`user` / `system`) group.
   * `reason_code` ∈ auth_required | already_member | not_applicable |
   * already_requested | invited | not_eligible | cooldown. Optional for
   * deploy skew.
   */
  can_request_join?: GroupDetailPermissionEntry;
}

/**
 * Viewer's membership block on the detail response. Cross-kind shape
 * — no `is_primary` (that's a Hall-only concept on `HallMembership`).
 *   - viewer anon                       → null
 *   - viewer authed, not active member  → {is_member: false, joined_at: null}
 *   - viewer authed, active member      → {is_member: true, joined_at: <iso>}
 */
export interface GroupViewerMembership {
  is_member: boolean;
  /** ISO 8601 UTC. Only populated when `is_member` is true. */
  joined_at: string | null;
  /**
   * F-272 (v1.132): `requested` = the viewer's join request is pending,
   * `invited` = they hold an invitation. A banned row reads `none`.
   * Optional for deploy skew.
   */
  status?: GroupMembershipStatus;
}

export type GroupMembershipStatus = "none" | "requested" | "invited" | "member";

/** One of the caller's open invitations — GET /me/group-invites (F-272). */
export interface MyGroupInvite {
  group: {
    id: number;
    slug: string;
    name: string;
    privacy: GroupDiscoveryPrivacy;
    links: { self: string };
  };
  invited_by: { handle: string; display_name: string } | null;
  invited_at: string;
}

/** The small `{ status, group_id }` answer of the F-272 membership writes. */
export interface GroupMembershipChangeResponse {
  status: GroupMembershipStatus;
  group_id: number;
  /** Present on invite/accept. */
  joined?: boolean;
}

export interface MyGroupInvitesResponse {
  items: MyGroupInvite[];
  pagination: { offset: number; limit: number; has_more: boolean };
}

/**
 * F-272 (b) — one pending join request in an owner's / manager's view of
 * the group (`GET /me/groups/:id/requests`): the member summary plus when
 * they asked.
 */
export type GroupJoinRequestItem = MemberSummary & { requested_at: string };

/** F-272 (b) — one outstanding invitation (`GET /me/groups/:id/invites`). */
export type GroupOutstandingInviteItem = MemberSummary & { invited_at: string };

/**
 * The owner-side lists share the roster's offset envelope. `has_more` is
 * counted over raw rows (a deleted account is skipped from `items`), so the
 * next page starts at `offset + limit`, not `offset + items.length`.
 */
export interface GroupPendingListResponse<T> {
  items: T[];
  pagination: GroupMembersPagination;
}

/** approve / deny / invite / revoke — `{ status, group_id, user_id }`. */
export interface GroupMembershipDecisionResponse {
  status: GroupMembershipStatus;
  group_id: number;
  user_id: number;
}

/**
 * `validator_stats` on a delegator community's detail response. Only the
 * fields the page reads are declared. `chain_name` is optional because an
 * older cached response can lack it.
 */
export interface GroupValidatorStats {
  moniker: string | null;
  chain_name?: string | null;
  min_stake_display: string | null;
  /** Server-built route to the validator page. */
  validator_page: string | null;
}

/**
 * GET /bcc/v1/groups/{slug} — single-group detail view-model.
 *
 * Shape mirrors `GroupsService::getGroup`'s PHPDoc exactly; see
 * the PHP file for the canonical definition of each field.
 *
 * `feed_visible` / `members_visible` are server-rendered booleans the
 * frontend uses to decide whether to mount the feed / roster sections
 * (vs the gated-notice fallback). The frontend does NOT recompute
 * either from `permissions` + `privacy` + `type` — that would
 * duplicate the server's privacy gate (§S).
 */
export interface GroupDetailResponse {
  id: number;
  slug: string;
  name: string;
  type: GroupDiscoveryType;
  privacy: GroupDiscoveryPrivacy;
  /** Plain-text body, tag-stripped, truncated to ~200 chars. */
  description: string | null;
  /** NFT-cover URL when `type === "nft"`; null otherwise. */
  image_url: string | null;
  /** F-187: the ipfs.io copy of an IPFS image, loaded if `image_url`
   *  fails; null otherwise. Optional only because a backend without
   *  F-187 omits it. Render through `FallbackImg`. */
  image_fallback_url?: string | null;
  member_count: number;
  /** On-chain badge for NFT groups; null for hall/system/user. */
  verification: GroupVerification | null;
  activity: GroupActivity;
  /** Market-data block for NFT groups; null for non-NFT kinds. */
  collection_stats: CollectionStats | null;
  /** Delegator communities only; null when the validator isn't indexed yet. */
  validator_stats?: GroupValidatorStats | null;
  viewer_membership: GroupViewerMembership | null;
  permissions: GroupDetailPermissions;
  /**
   * F-272 (v1.132): pending join requests on a closed plain group — an int
   * for the group's owner / manager / site admin, `null` for everyone else.
   */
  pending_request_count?: number | null;
  /**
   * F-272 (b) — whether THIS viewer decides who gets in: the group's owner,
   * a manager or a site admin (D1; moderators no), on a closed or secret
   * plain group; false elsewhere. Optional for deploy skew: a backend
   * without it leaves secret groups ungated, and the FE falls back to
   * `pending_request_count !== null` (closed groups only).
   */
  can_manage_membership?: boolean;
  /**
   * Whether THIS viewer may edit the community as staff: a site
   * administrator, on a member-made community that isn't secret. Absent on a
   * backend without the staff routes: treat as `false`.
   */
  can_edit?: boolean;
  feed_visible: boolean;
  members_visible: boolean;
  /**
   * CL-FN06 (§4.7 / v1.47+) — whether THIS viewer may set
   * `visibility=public_all` when posting here (drives the composer's
   * PUBLIC option). `false` for anon/non-members and members not
   * authorized to syndicate; open groups allow any posting member.
   * Optional: absent on pre-CL-FN06 backends (prod until it catches
   * up) — treat absent as "no server gate" (keep the option enabled;
   * the server was not enforcing on those backends either).
   */
  can_use_public_all?: boolean;
  /**
   * CL-FN06 — whether THIS viewer may change the group-wide
   * ordinary-member syndication opt-in (owner / manager / site admin;
   * moderators excluded — they can USE public_all but not manage the
   * policy). Drives the owner toggle. Optional during rollout.
   */
  can_manage_public_all_policy?: boolean;
  /**
   * CL-FN06 — the group's ordinary-member syndication opt-in state.
   * MINIMUM EXPOSURE: real value only when
   * `can_manage_public_all_policy` is true; every other viewer sees
   * `false` (raw config undisclosed — they rely on
   * `can_use_public_all`). Toggled via POST /me/groups/:id/post-policy.
   */
  public_all_members_enabled?: boolean;
  /**
   * Chain-tag slug. Same shape + source as `GroupDiscoveryItem.chain_tag`.
   * Null when the group has no chain binding.
   */
  chain_tag: string | null;
  /**
   * Reputation threshold (25 / 50 / 75) required to join. Same shape +
   * source as `GroupDiscoveryItem.trust_min`. Null on non-trust groups.
   * Note: `privacy` is "open" under the hood for trust groups, so use
   * `trust_min` (not privacy) to detect the trust-gate state.
   */
  trust_min: 25 | 50 | 75 | null;
  links: { self: string };
  /**
   * §L5 polymorphic card view-model (card_kind "community") — same
   * shape as `GroupDiscoveryItem.card`. Drives the GroupDetailShell
   * hero card (CardFactory with JOIN wiring).
   */
  card: Card;
}

/** What staff can make a community: privacy only becomes stricter. */
export type StricterCommunityPrivacy = Exclude<GroupDiscoveryPrivacy, "open">;

/** GET /me/groups/:id/settings, the staff form's values (§4.7.3). */
export interface CommunitySettings {
  id: number;
  slug: string;
  name: string;
  /** The whole text as stored, HTML included. Show it as text only. */
  description: string;
  privacy: GroupDiscoveryPrivacy;
  /** The stricter values only, never the current one. */
  privacy_options: Array<{
    value: StricterCommunityPrivacy;
    allowed: boolean;
    reason_code: "trust_minimum" | "open_requests" | "unavailable" | null;
  }>;
  /** Null without a picture, or when it can't be read. */
  cover_url: string | null;
  links: { self: string };
}

/** PATCH /me/groups/:id/settings. Only what changed: the last save wins. */
export interface CommunitySettingsUpdate {
  name?: string;
  description?: string;
  privacy?: StricterCommunityPrivacy;
}

export interface CommunitySettingsUpdateResponse {
  group_id: number;
  changed: Array<"name" | "description" | "privacy">;
  /** Null when the community is hidden from staff now, or couldn't be read back. */
  settings: CommunitySettings | null;
  /** Secret now, or its privacy can't be read: staff can't open it any more. */
  now_hidden: boolean;
  /** Requests to join that came in during a change to secret. Null = not counted. */
  open_requests_left: number | null;
  /** The change stands, but the staff log has no entry for it. */
  audit_degraded: boolean;
}

/** DELETE /me/groups/:id/cover. */
export interface CommunityCoverRemovedResponse {
  group_id: number;
  /** False = there was none. */
  removed: boolean;
  audit_degraded: boolean;
}

/**
 * One row in `GET /bcc/v1/groups/{id}/members`.
 *
 * Wire shape: `MemberSummary` (from §4.4) merged with the per-row
 * group-membership fields. The server `array_merge`s the summary
 * with `{role, role_label, joined_at}` so the public type extends
 * `MemberSummary`. `joined_at` here is the per-group join timestamp
 * (overrides the user's account `joined_at` from the summary —
 * intentional; the roster cares about when this user joined the
 * GROUP, not the platform).
 */
export interface GroupMember extends MemberSummary {
  /** Normalized role — PeepSo `member_owner` / `member_moderator`
   *  / `member_manager` collapsed to this triple per
   *  `GroupMembersService::normalizeRole`. */
  role: "owner" | "moderator" | "member";
  /** Server-rendered display string ("OWNER" / "MODERATOR" /
   *  "MEMBER" by default; filterable via `bcc_group_role_labels`).
   *  Render verbatim per §A2 — no client-side enum→label mapping. */
  role_label: string;
  /**
   * ISO 8601 UTC — when this user joined THIS group. Leaving the public
   * roster (Phillip, 2026-11-24): optional, and never rendered.
   */
  joined_at?: string | null;
  /**
   * The member's Card, from the same builder as the /members directory
   * (incl. is_mentor), so a group's Members tab shows the same card as
   * every other list. `null` = show this member as a plain tile (private,
   * suspended or blocked for this viewer, or a per-item build failure).
   * Absent on a backend before it; treated the same as null.
   */
  card?: Card | null;
}

/**
 * Offset pagination shape used by §4.7.7. Distinct from
 * `OffsetPagination` (page-based) because the roster is offset-based
 * (`offset` / `limit` / `total` / `has_more`) — stable-ordered by
 * (role_rank, joined_at DESC) so offset paginates correctly without
 * timestamp drift.
 */
export interface GroupMembersPagination {
  offset: number;
  limit: number;
  total: number;
  has_more: boolean;
}

export interface GroupMembersResponse {
  items: GroupMember[];
  pagination: GroupMembersPagination;
}

// ────────────────────────────────────────────────────────────────────────
// Onchain — user NFT selections (§ Phase 2 picker UI).
//
// Backend: NftSelectionController @ /bcc/v1/nft-selections/* — picker
// data, current list, save, delete, refresh, reorder. Full picker modal
// is the v1 UI surface; reorder + refresh are deferred to a later pass.
// ────────────────────────────────────────────────────────────────────────

/**
 * One holdings item from GET /nft-selections/picker. Mirrors the
 * HoldingsService row shape with the `is_selected` flag NftSelectionService
 * annotates server-side. Optional fields are optional in the payload —
 * not all chain indexers ship name / image / metadata for every token.
 */
export interface NftPickerItem {
  chain_id: number;
  contract_address: string;
  token_id: string;
  wallet_link_id: number;
  is_selected: boolean;
  name?: string | null;
  collection_name?: string | null;
  image_url?: string | null;
  /** F-165: when `image_url` is an IPFS image on the configured
   *  gateway, the public ipfs.io copy to load if it fails; null otherwise.
   *  Optional only because a backend without F-165 omits it. Render through
   *  `FallbackImg`, never a key-added or proxied URL. */
  image_fallback_url?: string | null;
  metadata_uri?: string | null;
  token_standard?: string | null;
  /**
   * v1.31 — whether the operator has verified this item's collection
   * (holder community activated). Display-only: unverified items carry a
   * "Not yet active" badge (NotYetActiveBadge) and stay fully selectable —
   * never dimmed, never hidden. Absent (older payloads) reads as verified —
   * don't badge on missing data.
   */
  collection_verified?: boolean;
}

/**
 * Response body for GET /nft-selections/picker. `selected_keys` is
 * `chain|contract|token` lowercased — we don't lean on it client-side
 * (each item carries `is_selected`) but it's exposed for parity with
 * the backend doc.
 *
 * `meta.indexer_state_label` is server-pre-formatted human copy (per §S);
 * the picker renders it verbatim if non-empty without massaging the text.
 */
export interface NftPickerResponse {
  items: NftPickerItem[];
  truncated: boolean;
  wallets_checked: number;
  wallets_truncated: number;
  selected_keys: Record<string, boolean>;
  refreshed_at: Record<string, string>;
  meta: {
    indexer_state: Record<string, string>;
    indexer_state_label: Record<string, string>;
  };
}

/**
 * One row from GET /nft-selections (the list of saved selections).
 * Returned by NftSelectionRepository::getForUser — joins the chains
 * table for chain_slug / chain_name / explorer_url so the UI can
 * render badges + outbound links without a second fetch.
 *
 * Numeric fields arrive as strings from $wpdb->get_results unless
 * the backend explicitly casts them; both shapes are accepted here
 * to match the contract verbatim.
 */
export interface NftSelectionRow {
  id: number | string;
  user_id: number | string;
  wallet_link_id: number | string;
  chain_id: number | string;
  contract_address: string;
  token_id: string;
  collection_name: string | null;
  name: string | null;
  image_url: string | null;
  /** F-165: when `image_url` is an IPFS image on the configured
   *  gateway, the public ipfs.io copy to load if it fails; null otherwise.
   *  Optional only because a backend without F-165 omits it. Render through
   *  `FallbackImg`, never a key-added or proxied URL. */
  image_fallback_url?: string | null;
  metadata_uri: string | null;
  token_standard: string | null;
  display_order: number | string;
  added_at: string;
  chain_slug: string;
  chain_name: string;
  explorer_url: string | null;
}

export interface NftSelectionsListResponse {
  items: NftSelectionRow[];
}

/** Body for POST/DELETE /nft-selections — token identity tuple. */
export interface NftSelectionIdentity {
  chain_id: number;
  contract_address: string;
  token_id: string;
}

/** Body for POST /nft-selections/reorder — selection ids in new order. */
export interface NftReorderRequest {
  ordered_ids: number[];
}

/**
 * Response for POST /nft-selections/reorder. `updated` is the number of
 * rows the server actually wrote (unowned ids are silently skipped, so
 * `updated` can be less than `ordered_ids.length`).
 */
export interface NftReorderResponse {
  ok: true;
  updated: number;
}

/** POST /nft-selections success body. The 403 / 500 paths throw BccApiError. */
export interface NftSaveSelectionResponse {
  ok: true;
  id: number | null;
}

/** DELETE /nft-selections success body. */
export interface NftDeleteSelectionResponse {
  ok: boolean;
}

// ─────────────────────────────────────────────────────────────────────
// §4.19 Direct Messages (v1.5)
//
// BCC adapter on top of PeepSo's `peepso_message_*` graph + the
// `peepso-message` CPT. Single-graph rule on the server: writes go
// through PeepSoMessageWriter, reads through PeepSoMessageRepository.
// Frontend never touches PeepSo's tables directly.
// ─────────────────────────────────────────────────────────────────────

/** Hard cap on a message body — mirrors server `MESSAGE_BODY_MAX_LENGTH`. */
export const MESSAGE_BODY_MAX_LENGTH = 5000;

/** Slim author / participant view-model used in inbox + thread + picker. */
export interface MessageUserMini {
  id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
}

/**
 * Server placeholder for a message whose sender the viewer has blocked
 * (bcc-trust #122). The inbox `preview` already carries it; a thread
 * item's `body` will once the backend withholds the text, at which point
 * the real body is fetched on demand via the reveal endpoint. Mirrors the
 * server string exactly — the reveal path compares against it.
 */
export const BLOCKED_SENDER_PLACEHOLDER = "Message from someone you have blocked";

/** One message in a thread. `is_inline_notice` flags PeepSo system rows. */
export interface MessageItem {
  id: number;
  author: MessageUserMini | null;
  /** Plain text as it was typed. May hold a "<" or a whole tag: print it as text and take nothing out. */
  body: string;
  posted_at: string;
  is_inline_notice: boolean;
  /** True when the viewer has blocked this message's sender. Always sent. */
  sender_blocked_by_viewer: boolean;
}

export interface ConversationLastMessage {
  id: number;
  author: MessageUserMini | null;
  /** Already `BLOCKED_SENDER_PLACEHOLDER` when `sender_blocked_by_viewer`. */
  preview: string;
  posted_at: string;
  /** True when the viewer has blocked this message's sender. Always sent. */
  sender_blocked_by_viewer: boolean;
}

/**
 * GET /me/conversations/{id}/messages/{message_id}/reveal — the real
 * body of one message from a sender the viewer has blocked. Viewer-
 * initiated, `private, no-store`. One identical 404 `bcc_not_found`,
 * with no reason code, for every refusal: a non-participant, a message
 * that isn't in that conversation, a message that doesn't exist, or a
 * message the viewer never received. Don't branch on the reason.
 */
export interface RevealedMessageResponse {
  id: number;
  body: string;
}

/**
 * Conversation summary in the inbox. `peer` is the OTHER participant
 * for 1-on-1s and `null` for groups (where `is_group === true` and the
 * row title falls back to a participants list).
 */
export interface ConversationSummary {
  id: number;
  is_group: boolean;
  participants: MessageUserMini[];
  peer: MessageUserMini | null;
  last_message: ConversationLastMessage;
  unread_count: number;
  last_activity: string;
}

export interface ConversationDetail {
  id: number;
  is_group: boolean;
  participants: MessageUserMini[];
  peer: MessageUserMini | null;
  /**
   * F-246 (contract v1.NEXT, additive): would a reply be accepted right
   * now? The reply path's exact gates; reason codes are the `can_message`
   * set. ABSENT means allowed (older backend). Read via resolveDmGate.
   */
  can_reply?: CardPermissionEntry;
}

export interface ConversationListResponse {
  items: ConversationSummary[];
  pagination: OffsetPagination;
}

/**
 * GET /me/queued-messages (§4.19, v1.54) — the viewer's own PENDING
 * messages queued to validators that have no verified operator yet.
 * These are not conversations (there is no one to converse with), so
 * they never appear in the inbox; when the validator is first claimed,
 * the backlog delivers and each becomes a normal thread (leaving this
 * list). Sender-visible only; delivered/suppressed rows are not shown.
 */
export interface QueuedMessageValidator {
  page_id: number;
  name: string;
  /** peepso-page slug — links to `/v/{slug}`. */
  slug: string;
  avatar_url: string;
}

export interface QueuedMessageItem {
  /** Queue row id. */
  id: number;
  validator: QueuedMessageValidator;
  /** Plain-text preview of the viewer's own queued message. */
  preview: string;
  /** Always `"awaiting_first_verified_operator"` at V1. */
  delivery_state: string;
  created_at: string;
}

export interface QueuedMessagesResponse {
  items: QueuedMessageItem[];
  pagination: OffsetPagination;
}

/** Thread offset pagination — `total` is unbounded; walk via `has_more`. */
export interface ThreadPagination {
  page: number;
  per_page: number;
  total: number | null;
  has_more: boolean;
}

export interface ConversationThreadResponse {
  conversation: ConversationDetail;
  items: MessageItem[];
  pagination: ThreadPagination;
}

/**
 * POST /me/conversations — address a member directly. The historical
 * shape; still the only way to reach a person.
 *
 * The `page_id?: never` guard makes the union mutually exclusive at
 * the type level, mirroring the server's rejection of a body carrying
 * both keys.
 */
export interface StartConversationToRecipient {
  recipient_id: number;
  page_id?: never;
  body: string;
}

/**
 * POST /me/conversations — address a PAGE instead of a person. The
 * server re-resolves the page to either a claimed operator's inbox or
 * the unclaimed-page queue at send time, so the client never has to
 * (and must not) resolve the operator itself.
 */
export interface StartConversationToPage {
  page_id: number;
  recipient_id?: never;
  body: string;
}

/** Exactly one of `recipient_id` / `page_id` — never both. */
export type StartConversationRequest =
  | StartConversationToRecipient
  | StartConversationToPage;

export interface SendMessageRequest {
  body: string;
}

export interface SendMessageResponse {
  conversation_id: number;
  message_id: number;
  is_new_conversation: boolean;
}

/**
 * POST /me/conversations response when the addressed page has no
 * verified operator yet. There is NO conversation to navigate to —
 * `conversation_id` is deliberately absent so a caller that blindly
 * routes to `/messages/{id}` fails to type-check instead of shipping
 * a dead link.
 */
export interface QueuedMessageResponse {
  queued: true;
  page_id: number;
  /** ISO 8601 UTC with `Z` suffix (§1.7). */
  accepted_at: string;
  delivery_state: "awaiting_first_verified_operator";
}

/**
 * Discriminate with `"queued" in response` (or `"conversation_id" in
 * response`) — the two variants share no keys.
 */
export type StartConversationResponse =
  | SendMessageResponse
  | QueuedMessageResponse;

export interface UnreadMessageCountResponse {
  count: number;
}

// ────────────────────────────────────────────────────────────────────────
// §4.31 /me/badges — coalesced polling payload.
//
// One cached endpoint replaces /me/messages/unread-count +
// /me/notifications/unread-count + the per-thread 5s conversation
// poll. Server-side cached 15s with generation-counter invalidation
// (bumped from NotificationDispatcher, NotificationsEndpoint, and
// MessagesService write paths). See useBadges.ts for the cadence.
// ────────────────────────────────────────────────────────────────────────

export interface BadgesOpenThreadHint {
  latest_message_id: number;
  /** ISO 8601 UTC with `Z` suffix (§1.7). */
  posted_at: string;
}

/**
 * The signed-in member's own card: the same object on GET /me/badges and
 * GET /me/greeting, for the member themselves only (their real name, also
 * when they hide it from others).
 */
export interface ViewerCard {
  user_id: number;
  handle: string;
  display_name: string;
  /** Absolute URL, or "" without a picture. */
  avatar_url: string;
  /** Null when it could not be read: never show a tier then. */
  reputation_tier: ReputationTier | null;
  reputation_tier_label: string | null;
  /** Null when it could not be read. "New Member" before the first rank. */
  rank_label: string | null;
}

/** GET /me/greeting: Home's own read. */
export interface MeGreetingResponse {
  /** Null when the server could not build it. */
  me: ViewerCard | null;
  /** As on the member's own `living`; null when it could not be read. */
  today: MemberLiving["today"] | null;
  comparison: MemberLiving["comparison"];
}

export interface BadgesResponse {
  messages_unread: number;
  notifications_unread: number;
  /** Map of open conversation root id → latest-message hint. Empty when caller passes no open_threads param. */
  open_thread_hints: Record<string, BadgesOpenThreadHint>;
  /**
   * How many disputes the viewer filed that are still open (status
   * `reviewing`): the open subset of GET /disputes/mine. Null when the
   * server could not read the count (never a guessed 0); absent on a
   * backend from before the field. Read it through useOpenCaseCount.
   */
  disputes_open?: number | null;
  /**
   * The celebration waiting for the viewer (§O1.2), null when there is none.
   * Absent on a backend from before the field: treat as null.
   */
  celebration?: Celebration | null;
  /**
   * The viewer's own picture, name, tier and rank. Null when the server could
   * not build it; absent on a backend from before the field. Read it through
   * useViewerCard.
   */
  me?: ViewerCard | null;
  /** Server timestamp (ISO 8601 UTC). Useful for staleness debugging. */
  polled_at: string;
}

// ────────────────────────────────────────────────────────────────────────
// Sprint 3 — Cold-start bridge surface (§F5 / GET /feed/cold-start).
//
// Three blocks for the home-feed empty state. CIVIC MAP, NOT a
// recommendation engine. See FeedColdStartService.php for the
// full constitutional comment block. Frontend mirrors that posture:
// no ranking, no metrics beside operators, no "for you" framing, no
// load-more, no analytics. DiscoverPanel.tsx encodes the locked phrases.
// ────────────────────────────────────────────────────────────────────────

export interface ColdStartHall {
  /** Slug for /halls/[slug] routing. */
  slug: string;
  /** Pre-rendered display name per §A2. */
  name: string;
  /**
   * Server-resolved chain slug (cosmos / osmosis / etc.) — drives the chain
   * accent. NULL for a chainless ("GENERAL") Hall: the backend sends
   * `?string` (FeedColdStartService::composeHalls), and the no-home-chain
   * cold start takes the first Halls by title, so one can arrive here.
   */
  chain_slug: string | null;
  /** Member-count tally — informational only. NOT used for ranking on FE. */
  member_count: number;
}

export interface ColdStartOperator {
  handle: string;
  display_name: string;
  /** May be empty when the user hasn't set an avatar. */
  avatar_url: string;
  /** Trust band — all five, risky included (v1.57). */
  reputation_tier: ReputationTier;
  /** Pre-rendered §A2 tier display ("Trusted", etc.). */
  reputation_tier_label: string;
  /**
   * Pre-rendered §E2 rank ("Apprentice", "Journeyman", ...). Null for
   * New Members (Phase 5); may be empty on old backends. Either way:
   * no chip.
   */
  rank_label: string | null;
  /**
   * Server-rendered past-tense action phrase. Vocabulary is locked
   * server-side to feed-kind verbs (REVIEWED, POSTED, WATCHED, VOUCHED,
   * DISPUTED, DROPPED, RELEASED) plus the terminal fallback
   * "Recently on the floor." Do NOT manipulate or compose this text
   * client-side.
   *
   * (This list previously read "STOOD BEHIND, SIGNED" — neither verb is
   * in the allowlist. Corrected against FeedColdStartService's own
   * docblock while renaming the Stand Behind label in v1.56.)
   */
  recent_action: string;
  /** Server-built `/u/{handle}` link. Safe to pass to <Link>. */
  link: string;
}

export interface ColdStartResponse {
  /** 0-3 entries. */
  halls: ColdStartHall[];
  /** 0-4 entries, recency-ordered server-side. NEVER trust/follower-ranked. */
  recent_operators: ColdStartOperator[];
  /** 0-2 entries from FeedRankingService::getHotFeed. Rendered as full FeedItemCards. */
  hot_posts: FeedItem[];
}

// ─────────────────────────────────────────────────────────────────────
// Account activity (§4.23 — Tier D in-app audit timeline)
//
// Mirrors AccountSecurityMailer's 6-event taxonomy: email change,
// password change, account deletion, wallet link/unlink, sessions
// revoked all. Server-side allowlist enforced — non-security audit
// rows (vote_cast, endorse_*, etc.) do NOT leak into this surface.
// IP is masked at the server boundary; never the raw VARBINARY value.
// ─────────────────────────────────────────────────────────────────────

/**
 * One row from GET /me/account-activity.
 *
 * `action` is a stable code — branch on it via the FE label map, never
 * on the humanized string. `target_type`/`target_id` are kept on the
 * row for future enrichment surfaces; V1 the UI only renders the
 * action + masked IP + relative timestamp.
 *
 * `ip_masked` is `""` when the source IP wasn't recorded (anonymous
 * mutations are rare in this scope but the schema permits NULL).
 *
 * `created_at` is MySQL UTC datetime (`YYYY-MM-DD HH:MM:SS`);
 * `formatRelativeTime` normalizes at the boundary.
 */
export interface AccountActivityItem {
  id: number;
  action: string;
  target_type: string;
  target_id: number;
  ip_masked: string;
  created_at: string;
}

/** GET /me/account-activity response — offset paginated. */
export interface AccountActivityResponse {
  items: AccountActivityItem[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

/** POST /auth/logout-everywhere success body. */
export interface LogoutEverywhereResponse {
  ok: true;
}

// ─────────────────────────────────────────────────────────────────────
// Validator announcements — api-contract-v1.md §4.32 (PLANNED)
//
// ⚠ NO BACKEND EXISTS YET. These types mirror the contract locked in
// umbrella PR #165; they are the consumer half of a contract-first
// slice. Every surface that consumes them is gated on a server-supplied
// capability block (`Card.announcements`), which today's backend never
// sends — so the whole feature renders nothing in production until
// bcc-trust A2/A3/A5 ship. That absence IS the gate; there is no client
// flag, no environment toggle and no fallback endpoint.
//
// The frontend half of a view-model has no automated guard (only PHP
// routes are checked against the contract doc), so any drift here must
// be caught in review. See frontend-doctrine §2.5.
// ─────────────────────────────────────────────────────────────────────

/**
 * Announcement lifecycle as the wire reports it.
 *
 * `blocked` is the non-public state reconciler arm C moves a row into
 * when a forced `publish` has no valid publication-authorization
 * marker (§4.32.1). It is owner-visible only, never public.
 */
export type AnnouncementStatus = "draft" | "scheduled" | "published" | "blocked";

/** Composer intent. Distinct from AnnouncementStatus: this is a REQUEST verb. */
export type AnnouncementPublishMode = "draft" | "publish" | "schedule";

/** §4.32.4 — `?state=` on the list route. */
export type AnnouncementListState = "active" | "archived";

/**
 * **Validator-page scope.** What this viewer may do on the validator as
 * a whole: see the feature at all, start an announcement, and open the
 * operator management affordances.
 *
 * 🔒 **`can_comment` is deliberately NOT here, and must never be added.**
 * Commenting is decided per announcement — one may be archived, another
 * may have comments switched off, a third may not be published or due
 * yet. A page-level "may comment" would authorize commenting on *every*
 * announcement, including ones that are closed. The comment gate lives
 * on {@link AnnouncementCapabilities}, which is only ever supplied by an
 * announcement-scoped response.
 *
 * Every entry is a §2.1 CardPermissionEntry so `isAllowed()` works
 * uniformly. Owner controls MUST be driven from these and nothing else:
 * never from page authorship, PeepSo membership, or client state.
 */
export interface AnnouncementFeatureCapabilities {
  /** May start a new announcement on this validator. */
  can_create: CardPermissionEntry;
  /** May open operator management UI (pin / archive / edit affordances). */
  can_manage: CardPermissionEntry;
}

/**
 * **Single-announcement scope.** Supplied only by announcement-scoped
 * responses — the detail view-model and the comments page. Never by the
 * validator Card.
 *
 * `can_comment` here is the ONLY comment gate the UI may read. The
 * server resolves it from every condition that bears on this one
 * announcement: authentication, member standing, fraud/suspension state,
 * `comments_enabled`, published-and-due state, archived state, and the
 * feature switch. The client re-derives none of that.
 */
export interface AnnouncementCapabilities {
  can_edit: CardPermissionEntry;
  can_pin: CardPermissionEntry;
  can_archive: CardPermissionEntry;
  can_manage_comments: CardPermissionEntry;
  can_comment: CardPermissionEntry;
  /**
   * May report THIS announcement's content.
   *
   * **Optional on purpose.** The server does not emit it until bcc-trust
   * #345 ships, and an absent capability must fail CLOSED — the control is
   * never rendered on a guess, and never on a client-side inference about
   * who authored the notice.
   *
   * Two denials are worth knowing about, though the client branches on
   * neither:
   *   • `own_content` — the operator's own rows. This is why the control
   *     correctly disappears from the owner surface, which is the one
   *     place `can_report` used to be `allowed: true` for everybody.
   *   • `announcement_archived` is deliberately ABSENT from the denial
   *     inventory: archival closes authoring, not challenge, so an
   *     archived notice stays reportable.
   *
   * The gate reads `allowed` only, never `reason_code`, so new denial
   * reasons can be added server-side without a frontend change.
   */
  can_report?: CardPermissionEntry;
}

/**
 * Why `can_comment` came back `allowed: false`.
 *
 * The client branches copy on these; it never infers the reason itself.
 * An unrecognised or absent reason falls back to a generic closed
 * message — absence always fails closed, it never opens the composer.
 */
export type AnnouncementCommentDeniedReason =
  | "auth_required"
  | "comments_disabled"
  | "announcement_archived"
  | "announcement_unavailable"
  | "suspended"
  | "fraud_locked"
  | "feature_disabled"
  // The viewer's standing could not be read (bcc-trust PR 857): a retryable
  // state, not a verdict about the account.
  | "unavailable";

/**
 * Additive-optional block on the validator Card view-model.
 *
 * Absent on every backend shipping today. A pre-A2 backend omits it and
 * the frontend hides the Announcements section, the composer and the detail
 * route — which is the designed behaviour, not a degraded one.
 */
export interface AnnouncementsBlock {
  capabilities: AnnouncementFeatureCapabilities;
  /**
   * Does the rotator have anything to show? The server computes it
   * through the rotator's own query, so it can't be true where the
   * rotator is empty. Two jobs:
   *   - whether a visitor's browser asks for the rotator at all (the
   *     operator, and an address that asks for the section, always do);
   *   - reserving the section's height while that read is in flight —
   *     it sits in the header, above the counts, so inserting it late
   *     displaces them and everything beneath.
   *
   * ⚠ Present on the DETAIL card only. `getPageCardForList()` runs
   * once per card and the directory grid never renders the section, so
   * the backend omits it there rather than paying a query per card.
   * Absent counts as false.
   *
   * ⚠ A wrong false hides a visitor's announcements for that render.
   * The server answers false when its own read fails, and a signed-out
   * card is the shared copy, which can be older than its 60 s window
   * after a quiet spell. Signed-in reads are uncached. It is late or
   * missing, never wrong: the rotator's own route is not cached.
   */
  has_any?: boolean;
}

/**
 * F-307 B2 — an administrator took the notice down.
 *
 * Only the notice's own operator ever receives a row with `hidden: true`:
 * every public read refuses a taken-down notice, and the detail route
 * answers 404 to anyone else. Who took it down and which report it
 * resolved stay server-side.
 */
export interface AnnouncementModeration {
  hidden: boolean;
  /** ISO-8601 UTC, or null when hidden but the marker carries no date. */
  hidden_at: string | null;
}

/** §4.32.3 — one announcement as list/detail report it. */
export interface Announcement {
  /** Opaque, form `ann_<int>`. */
  id: string;
  title: string;
  /**
   * Operator-written summary. **Required and first-class** — it is
   * never derived from the body, and it is the only text the feed card,
   * the rotator and the OG image may use.
   */
  summary: string;
  /** ISO-8601 UTC. Formatted client-side for the viewer's locale. */
  published_at: string | null;
  /** ISO-8601 UTC. Surface on detail only when materially later than published_at. */
  updated_at: string | null;
  is_pinned: boolean;
  is_archived: boolean;
  /** ISO-8601 UTC; non-null iff is_archived. */
  archived_at: string | null;
  comment_count: number;
  comments_enabled: boolean;
  links: { self: string };
  /**
   * F-307 B2 — present on owner rows and detail, absent on public list
   * rows and on backends before bcc-trust #700. Absent reads as "not
   * taken down": it only drives an explanatory notice, never a control —
   * edit and pin stay gated by their own capabilities.
   */
  moderation?: AnnouncementModeration;
  /**
   * Per-announcement capabilities, attached by the server **only** for a
   * viewer who may manage this validator. Absent for public readers.
   *
   * 🔒 This is the ONLY authority for a mutation against this row. The
   * validator-page `can_manage` decides whether the management surface
   * opens; it never decides whether THIS announcement may be pinned,
   * edited or archived. An archived, draft or scheduled row does not
   * inherit permission from the page.
   *
   * Optional on purpose: absence must fail closed, and `isAllowed()`
   * collapses a missing or malformed block to `false`.
   */
  capabilities?: AnnouncementCapabilities;
}

/**
 * A list row the server attached capabilities to — i.e. one returned by
 * an owner-scoped read.
 *
 * Named so a call site can say it requires the capability-bearing shape
 * rather than hoping the optional field happens to be there.
 */
export type OwnerAnnouncementListItem = Announcement & {
  capabilities: AnnouncementCapabilities;
};

/** Detail adds the Markdown body and the viewer's capability view. */
export interface AnnouncementDetail extends Announcement {
  /** Markdown SOURCE. Never HTML. Rendered through BlogMarkdownRenderer. */
  body: string;
  status: AnnouncementStatus;
  capabilities: AnnouncementCapabilities;
}

/**
 * What create, edit, publish, archive and pin answer: the row's id and stored
 * state, and the PAGE's capabilities. Never the announcement itself, so it
 * can't stand in for a read.
 */
export interface AnnouncementWriteResult {
  id: number;
  state: string;
  capabilities: AnnouncementFeatureCapabilities;
}

/** §1.5 cursor envelope. */
export interface AnnouncementListResponse {
  items: Announcement[];
  pagination: { next_cursor: string | null; has_more: boolean };
}

/**
 * The owner-scoped list's envelope. Same cursor shape, but every row is
 * capability-bearing — which is the whole reason the surface exists.
 *
 * ⚠ Its cursor is minted by a DIFFERENT surface (`ann_owner`) than the
 * public list's (`ann_active`), and the server refuses a cursor across
 * surfaces. They are not interchangeable; never thread one into the other.
 */
export interface OwnerAnnouncementListResponse {
  items: OwnerAnnouncementListItem[];
  pagination: { next_cursor: string | null; has_more: boolean };
}

export interface CreateAnnouncementRequest {
  title: string;
  summary: string;
  body: string;
  mode: AnnouncementPublishMode;
  /** ISO-8601 UTC. Required iff mode === "schedule"; must be strictly future. */
  publish_at?: string;
  comments_enabled: boolean;
}

export interface UpdateAnnouncementRequest {
  title?: string;
  summary?: string;
  body?: string;
  comments_enabled?: boolean;
  /**
   * Re-schedule, in the route's `Y-m-d H:i:s` UTC format — NOT ISO-8601,
   * the same trap as on create.
   *
   * ⚠ Accepted only while the row is still `scheduled`: the route answers
   * `409 bcc_conflict` ("Only a scheduled announcement can be
   * re-scheduled.") on a published one. Gate the control on status, not
   * on the operator's page-level capability.
   */
  publish_at?: string;
}

/** Who removed a comment. Drives which server-authored label is shown. */
export type AnnouncementCommentRemovalActor = "author" | "validator";

/**
 * One row in the canonical chronological discussion.
 *
 * "Thread" throughout this feature means the flat chronological
 * discussion — v1 has NO nested replies, so there is no `parent_id`.
 *
 * A removed comment is NOT dropped: it stays in position as a
 * tombstone carrying only `id`, `is_removed`, `removed_at` and a
 * server-authored `label`. It must never carry body, author, avatar,
 * user id, actor type or removal reason.
 */
export type AnnouncementComment =
  | {
      id: string;
      is_removed: false;
      body: string;
      /** Handle and name are `null` once the account is deleted; the comment stays. */
      author: { id: number; handle: string | null; display_name: string | null; avatar_url: string | null };
      posted_at: string;
      permissions: { can_remove: CardPermissionEntry };
    }
  | {
      id: string;
      is_removed: true;
      removed_at: string;
      /** Server-authored. The client never composes removal copy. */
      label: string;
    };

export interface AnnouncementCommentsResponse {
  items: AnnouncementComment[];
  pagination: { next_cursor: string | null; has_more: boolean };
  /** False once the announcement is archived, or when the operator disabled comments. */
  can_comment: CardPermissionEntry;
}

export interface CreateAnnouncementCommentRequest {
  announcementId: string;
  /** Plain text. 1–2000 chars after normalization. Never Markdown-rendered. */
  body: string;
}

// ── Floor ledger (landing page) — GET /floor/ledger, contract §4.36 ────

/**
 * Where a ledger event points. `member` targets a profile; the other
 * three target a page.
 *
 * ⚠ A member target carries NO handle — only `name` and `links.self` —
 * so one row shape renders every kind and the client needs no per-kind
 * link building.
 */
export type FloorLedgerTargetKind = "member" | "validator" | "project" | "creator";

/** The member who did the thing. Always a member, never a page. */
export interface FloorLedgerActor {
  handle: string;
  /** Honours "hide my real name" server-side; render as given. */
  display_name: string;
  links: { self: string };
}

export interface FloorLedgerTarget {
  kind: FloorLedgerTargetKind;
  name: string;
  links: { self: string };
}

/**
 * One row of the landing page's reputation ledger.
 *
 * A union on `kind`, so `grade` is reachable ONLY on a review — the key
 * is absent on the other two kinds rather than null, matching the wire.
 *
 * ⚠⚠ THERE IS NO ID AND NO TIMESTAMP, AND THERE WILL NOT BE ONE.
 * Timing is the privacy question on this surface (no public dates of
 * wallet verification, page claims or group joins), so the server emits
 * neither. Consequences the client must live with:
 *   - React keys come from the index, since no row has an identity;
 *   - nothing can be sorted, grouped by day, or labelled "2h ago". The
 *     ARRAY ORDER is the only time signal, newest first, and the header
 *     says "THIS WEEK" rather than anything finer.
 *
 * The client builds no copy from these fields beyond the verb per kind.
 */
export type FloorLedgerItem =
  | {
      kind: "review";
      actor: FloorLedgerActor;
      target: FloorLedgerTarget;
      /**
       * `ReviewGrade`, the SAME alias the composer and the review view-models
       * use — not a second copy. This PR first declared its own
       * `FloorLedgerGrade` with an identical union, which is the duplicate a
       * §11 scan exists to catch; the scan was skipped on the grounds that a
       * types-only change could not duplicate anything, and that was wrong.
       *
       * Server-resolved from the stored vote type, so the client never maps
       * it.
       */
      grade: ReviewGrade;
    }
  | {
      kind: "vouch" | "stand_behind";
      actor: FloorLedgerActor;
      target: FloorLedgerTarget;
    };

/**
 * ⚠ A SHORT LIST IS NORMAL, AND AN EMPTY ONE SAYS NOTHING. The server's
 * privacy gates drop events after the read, and a read it could not
 * trust also answers `items: []` with a 200 — so the client cannot tell
 * a quiet week from a gate that could not answer, and must not try.
 * Both mean the same thing: render nothing.
 *
 * The panel is shown only at 5 items or more, it never falls back to
 * sample data, and the hero does not wait for it.
 */
export interface FloorLedgerResponse {
  items: FloorLedgerItem[];
  /** A coarse label, `"7d"` today. Not a parseable duration — display only. */
  window: string;
}

// ────────────────────────────────────────────────────────────────────────
// Posts from others on a member's profile (E-342).
// `GET` and `POST /users/:handle/profile-posts`, `DELETE /profile-posts/:id`.
//
// Such a post lives on that profile only: it has no page of its own, no
// Share, no "helpful", no repost and no view count. Its comments, stokes and
// reports use the routes every other post has, under its `feed_id`.
// ────────────────────────────────────────────────────────────────────────

/** A `{allowed, unlock_hint}` entry that also says why not, for a program. */
export interface ReasonedPermission extends FeedItemPermission {
  reason_code: string | null;
}

/** The server sends the tier's slug in every summary; `MemberSummary` only has its word. */
export type ProfilePostAuthor = MemberSummary & { reputation_tier: ReputationTier };

export interface ProfilePost {
  /** The bare number: what a bell's link and a report name. */
  id: number;
  /** `feed_<id>`, for the routes that take a feed id. */
  feed_id: string;
  /** Plain text. Never markup, and an "@name" in it is not a mention. */
  body: string;
  author: ProfilePostAuthor;
  posted_at: string;
  /** What this viewer can read, as on the Floor. */
  comment_count: number;
  stoke_count: number;
  viewer_has_stoked: boolean;
  permissions: {
    can_delete: ReasonedPermission;
    can_report: ReasonedPermission;
    can_comment: ReasonedPermission;
    can_stoke: ReasonedPermission;
  };
}

export interface ProfilePostsResponse {
  /**
   * Newest first. A page can hold fewer posts than asked for, even none, and
   * still have a next one: the list ends when `next_cursor` is null.
   */
  items: ProfilePost[];
  /** The post asked for with `post`. Left out of `items`. Null: not for this viewer, gone, or not asked. */
  linked_post: ProfilePost | null;
  pagination: { next_cursor: string | null };
  /** The site-wide switch. While it is false nobody can write; older posts stay. */
  posting_enabled: boolean;
  /**
   * For the profile's owner only: does their own setting let others write?
   * Null for every other viewer, and when it could not be read.
   */
  owner_allows: boolean | null;
  max_length: number;
  permissions: { can_write: ReasonedPermission };
}

export interface CreateProfilePostResponse {
  post: ProfilePost;
}
