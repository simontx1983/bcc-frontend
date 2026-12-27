/**
 * Avatar — unified identity primitive (Sprint 1 Identity Grammar).
 *
 * Replaces 11+ inline `function Avatar` definitions that drifted across
 * the codebase. Five sizes covering every social surface; two variants
 * (rounded circle, hex crest). Server-resolved tier drives an optional
 * tint via the existing `--tier-*` CSS variables — no new JS tier
 * table (that would be §A2 business-logic-on-FE).
 *
 * Tier prop note (load-bearing):
 *   `tier` is typed as `ReputationTier` (the server's pre-resolved card-tier
 *   slug — "legendary" | "rare" | "uncommon" | "common" | null).
 *   It is intentionally NOT `ReputationTier`. The reputation→card-tier
 *   mapping is server-owned (§A2 / §J.6); surfaces whose view-model
 *   only carries `reputation_tier` should pass `undefined` for `tier`
 *   and accept a neutral cardstock border until the BE ships
 *   `reputation_tier` on that view-model. Confirmed:
 *     - MemberProfile, WatchingItem, MemberDirectoryRow ship reputation_tier
 *     - FeedAuthor, CommentAuthor, NotificationActor do NOT (Sprint 1
 *       blocker — see frontend-implementer report)
 *
 * Variants:
 *   - rounded — circle; comments, notifications, message threads,
 *               composer chip, settings rows.
 *   - hex     — triple-layer .bcc-hex crest; reserved for the watchlist
 *               surface (and any future "card-style" identity slots).
 *
 * Sizes (CSS px, matched to the surfaces in the audit):
 *   xs  20  reaction-stack avatars
 *   sm  28  comment rows, notification rows, feed cards, composer chips
 *   md  40  message previews, composer collapsed, prominent rows
 *   lg  64  members directory, attestation roster heroes
 *   xl  140 watchlist/profile hero (not used in Sprint 1; reserved)
 *
 * Behaviour:
 *   - Non-empty WP-hosted avatarUrl → next/image (Vercel image CDN:
 *     resize + WebP + lazy) in the variant shape
 *   - Non-empty avatarUrl on a non-allowlisted host (Gravatar, IPFS…)
 *     → raw <img loading="lazy"> — see isWpMediaUrl() in lib/media.ts
 *   - Empty/null avatarUrl → initials monogram via deriveInitials()
 *   - tier !== undefined/null → tinted ring/border via CSS var
 *   - isOperator (sm+) → OperatorMark glyph on a fixed plate, bottom-right
 *   - asLink → wraps in a Next <Link> to /u/{handle}
 *   - Any transition is gated by `motion-safe:` Tailwind variants
 *
 * Memoized at the export boundary — Avatar is rendered in dense lists
 * (rosters, comment threads, notification dropdowns) and stable
 * `member`/`comment` references should re-render skip.
 */

import { memo, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Route } from "next";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { OperatorMark } from "@/components/identity/OperatorMark";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { deriveInitials } from "@/lib/format/initials";
import { isWpMediaUrl } from "@/lib/media";
import type { ReputationTier } from "@/lib/api/types";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";
export type AvatarVariant = "rounded" | "hex";

export interface AvatarProps {
  avatarUrl: string | null | undefined;
  handle: string;
  displayName?: string | null | undefined;
  size: AvatarSize;
  variant?: AvatarVariant | undefined;
  /**
   * Server-resolved card-tier slug. `undefined` = caller has no tier
   * signal (e.g., FeedAuthor); falls back to neutral cardstock border.
   * `null` = server-resolved risky tier (no tint, by design).
   */
  tier?: ReputationTier | undefined;
  /** §N8 operator dot — only renders on sm+ (xs is too small to host it). */
  isOperator?: boolean | undefined;
  /** When true, wraps the avatar in a `<Link>` to `/u/{handle}`. */
  asLink?: boolean | undefined;
  className?: string | undefined;
  /**
   * Override the ring/border color (e.g. "var(--bcc-accent)"), taking
   * precedence over the tier-derived ring. For surfaces that want a
   * consistent accent ring regardless of the member's card tier
   * (e.g. sidebar "Newest Members" widgets). Ignored by the hex
   * variant, whose ring is tier/chain-driven by design.
   */
  ringColor?: string | undefined;
  /**
   * F-187: the server's `image_fallback_url` for this image (the ipfs.io
   * copy of an IPFS crest), loaded if `avatarUrl` fails. Only the
   * raw-<img> path uses it — a WP-hosted upload never has one. Absent /
   * null = no fallback; either way an image that fails to load drops to
   * the initials monogram instead of a broken-image icon.
   */
  avatarFallbackUrl?: string | null | undefined;
}

interface SizeSpec {
  /** Visible size in px (square). */
  px: number;
  /** Font class for initials. xs uses bcc-mono; sm+ uses bcc-stencil. */
  fontClass: string;
  /** Operator-dot pixel size + offset. */
  operatorPx: number;
}

// PeepSo never returns null/"" for a user without a photo — it hands back
// one of its own placeholder URLs, which we treat as "no avatar set" so
// our initials monogram renders instead. Three flavors:
//
//   1. /peepso/avatars-svg/...  — the "name-based" generated avatar (a
//      flat square with the WP *username's* first letter; seed accounts
//      are "u_*", so these read as a plain "U" on a dark square).
//   2. /assets/images/avatar/user-{neutral,male,female}.png — PeepSo's
//      STATIC default, returned when name-based avatars are disabled.
//      We disable name-based avatars server-side (they regenerate per
//      request — a heavy query source) precisely because we render
//      initials anyway; this marker keeps that swap visually invisible.
//
//   3. /assets/images/avatar/group{,-thumb}.png — the same for a group
//      nobody gave a picture (site search sends it).
//
// Real uploads live under /peepso/users/{id}/... and /peepso/groups/{id}/...;
// they match no marker and render as the image.
const PEEPSO_PLACEHOLDER_MARKERS = [
  "/peepso/avatars-svg/",
  "/assets/images/avatar/user-",
  "/assets/images/avatar/group",
];

/** Exported so callers that render an avatar outside this component (e.g. a
 * fixed-size onboarding slot that can't use Avatar's own size table) can
 * still apply the same "is this actually a photo?" check. */
export function isPeepSoPlaceholder(url: string): boolean {
  return PEEPSO_PLACEHOLDER_MARKERS.some((marker) => url.includes(marker));
}

/**
 * `operatorPx` sizes the OperatorMark glyph, not the old dot. A glyph needs
 * more room than a 6px disc to stay legible, so these are larger than the dot
 * values they replace; the plate adds ~4px on top. `xs` stays 0 — the rule is
 * still "no indicator below sm."
 */
const SIZE_TABLE: Record<AvatarSize, SizeSpec> = {
  xs: { px: 20,  fontClass: "bcc-mono text-[9px] tracking-tight",  operatorPx: 0 },
  sm: { px: 28,  fontClass: "bcc-stencil text-[11px]",              operatorPx: 9 },
  md: { px: 36,  fontClass: "bcc-stencil text-[14px]",              operatorPx: 11 },
  lg: { px: 64,  fontClass: "bcc-stencil text-[22px]",              operatorPx: 15 },
  xl: { px: 140, fontClass: "bcc-stencil text-[44px]",              operatorPx: 20 },
};

function AvatarImpl({
  avatarUrl,
  handle,
  displayName,
  size,
  variant = "rounded",
  tier,
  isOperator = false,
  asLink = false,
  className,
  ringColor,
  avatarFallbackUrl,
}: AvatarProps) {
  const spec = SIZE_TABLE[size];
  const initials = deriveInitials(displayName, handle);
  const hasImage =
    typeof avatarUrl === "string" &&
    avatarUrl !== "" &&
    !isPeepSoPlaceholder(avatarUrl);
  // WP-hosted uploads ride Vercel's image CDN; anything else (Gravatar,
  // IPFS, non-allowlisted hosts) keeps the raw <img> path below.
  const useNextImage = hasImage && isWpMediaUrl(avatarUrl);

  // Tier tint via the existing CSS vars (globals.css:37-40). No JS
  // tier→color map. `undefined` and `null` both fall back to a neutral
  // cardstock edge — visually equivalent, distinct semantically (one is
  // "no signal," the other is "risky tier, intentionally hidden").
  const tierColor: string | null =
    typeof tier === "string" ? `var(--tier-${tier})` : null;

  // Inline style holds the dynamic px size + tier color. Tailwind
  // arbitrary values would explode the JIT cache (5 sizes × every
  // surface), so we use inline styles for the literal dimensions and
  // class names for everything paintable.
  const sizePx = `${spec.px}px`;

  const wrapperStyle: CSSProperties = {
    width: sizePx,
    height: sizePx,
  };

  // The visible shape — circle (`rounded-full`) or hex (`.bcc-hex` +
  // its three nested layers). Both are border-bearing; the tier color
  // gets applied to the outer ring.
  const shapeBase = variant === "hex" ? "" : "rounded-full";

  // Border / ring driver. `ringColor` (when given) wins outright —
  // used by surfaces that want a consistent accent ring regardless of
  // tier. Otherwise, a tier color paints a 2px solid ring; with no
  // signal at all, a faint cardstock edge keeps the shape visible
  // against any background. Hex variant has its own outer ring built
  // into .bcc-hex-outer — we still set CSS var so the mid band can
  // pick it up if the consumer wants chain coloration.
  //
  // `ringColor` also adds the accent-subtle halo (box-shadow) used by
  // the header avatar (SiteHeader) — pairing the two keeps the visual
  // footprint identical wherever the accent ring appears (sidebars,
  // header), since the halo extends past the box without affecting
  // layout size.
  const ringStyle: CSSProperties =
    variant === "hex"
      ? { ["--bcc-chain-color" as string]: tierColor ?? "var(--cardstock-edge)" }
      : ringColor !== undefined
        ? {
            border: `2px solid ${ringColor}`,
            boxShadow: "0 0 0 3px var(--bcc-accent-subtle)",
          }
        : {
            border:
              tierColor !== null
                ? `2px solid ${tierColor}`
                : "1px solid var(--cardstock-edge)",
          };

  const a11yName = (() => {
    if (typeof displayName === "string" && displayName !== "") return displayName;
    return `@${handle}`;
  })();

  // Build the inner avatar content (image OR initials). Hex variant
  // composes the three nested layers; rounded just renders directly
  // inside the bordered circle.
  // Hex variant composes the canonical `.bcc-hex` triple-layer from
  // globals.css:293-307. The clip-path is owned by `.bcc-hex-outer/mid/inner`
  // and clips descendants — so an `<img>` placed inside `.bcc-hex-inner`
  // is automatically clipped to the hex shape. Initials ride as a z-[2]
  // sibling of the three layers; the image branch instead puts the
  // `<img>` inside the inner layer so the clip applies.
  const inner =
    variant === "hex" ? (
      <span
        className="bcc-hex relative flex h-full w-full items-center justify-center"
        aria-hidden={hasImage ? undefined : true}
      >
        <span className="bcc-hex-outer" aria-hidden />
        <span className="bcc-hex-mid" aria-hidden />
        <span className="bcc-hex-inner">
          {hasImage &&
            (useNextImage ? (
              <Image
                src={avatarUrl}
                alt={a11yName}
                fill
                sizes={sizePx}
                className="object-cover"
              />
            ) : (
              // Non-WP host (Gravatar/IPFS/…) — outside the next/image
              // allowlist (see lib/media.ts). F-187 fallback chain.
              <FallbackImg
                src={avatarUrl}
                fallbackSrc={avatarFallbackUrl}
                alt={a11yName}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
                placeholder={
                  <span className={`absolute inset-0 z-[2] flex items-center justify-center text-cardstock ${spec.fontClass}`}>
                    {initials}
                  </span>
                }
              />
            ))}
        </span>
        {!hasImage && (
          <span className={`relative z-[2] text-cardstock ${spec.fontClass}`}>
            {initials}
          </span>
        )}
      </span>
    ) : hasImage && useNextImage ? (
      <Image
        src={avatarUrl}
        alt={a11yName}
        width={spec.px}
        height={spec.px}
        className={`h-full w-full ${shapeBase} object-cover`}
      />
    ) : hasImage ? (
      // Non-WP host (Gravatar/IPFS/…) — outside the next/image allowlist
      // (see lib/media.ts). F-187 fallback chain; exhausted → monogram.
      <FallbackImg
        src={avatarUrl}
        fallbackSrc={avatarFallbackUrl}
        alt={a11yName}
        loading="lazy"
        decoding="async"
        className={`h-full w-full ${shapeBase} object-cover`}
        placeholder={
          <span
            className={`flex h-full w-full items-center justify-center ${shapeBase} bg-[var(--bcc-surface-hover)] text-[var(--bcc-text-secondary)] ${spec.fontClass}`}
            aria-hidden
          >
            {initials !== "" ? initials : "?"}
          </span>
        }
      />
    ) : (
      // Subtle theme-aware placeholder — matches the header's own
      // avatar fallback (.bcc-avatar) rather than the cardstock
      // trading-card palette, so the "no image" monogram reads
      // consistently across the app shell (header, sidebars,
      // notifications, etc.).
      <span
        className={`flex h-full w-full items-center justify-center ${shapeBase} bg-[var(--bcc-surface-hover)] text-[var(--bcc-text-secondary)] ${spec.fontClass}`}
        aria-hidden
      >
        {initials !== "" ? initials : "?"}
      </span>
    );

  // Operator dot (sm+). Positioned bottom-right via absolute; relies
  // on the wrapper being `relative`. xs hides it — there's no room.
  // The shared OperatorMark glyph, not a bare dot. A colour-only indicator
  // was the single place on the avatar where meaning rode on hue alone — and
  // the hue it rode on (phosphor over its cardstock ring) measured 1.01:1.
  // The `plate` variant carries its own fixed ink-on-cardstock backing, so
  // contrast is deterministic over arbitrary avatar imagery in both themes.
  const operatorDot =
    isOperator === true && size !== "xs" ? (
      <OperatorMark
        px={spec.operatorPx}
        variant="plate"
        label="Verified operator/creator on at least one entity."
        className="absolute"
        style={{ right: 0, bottom: 0 }}
      />
    ) : null;

  const content = (
    <span
      className={`relative inline-block shrink-0 ${shapeBase} overflow-visible ${className ?? ""}`}
      style={{ ...wrapperStyle, ...ringStyle }}
    >
      <span
        className={`block h-full w-full ${shapeBase} overflow-hidden`}
      >
        {inner}
      </span>
      {operatorDot}
    </span>
  );

  if (asLink === true) {
    return (
      <Link
        href={`/u/${handle}` as Route}
        aria-label={a11yName}
        // Below the md size the avatar is under 44px; HIT_AREA_44 keeps the
        // tap area at 44 without changing its size (B-10).
        className={`${HIT_AREA_44} inline-block motion-safe:transition-opacity motion-safe:hover:opacity-90`}
      >
        {content}
      </Link>
    );
  }

  return content;
}

export const Avatar = memo(AvatarImpl);
Avatar.displayName = "Avatar";
