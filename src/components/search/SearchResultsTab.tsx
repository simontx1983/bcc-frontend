"use client";

/**
 * SearchResultsTab — renders one vertical's result list for /search.
 *
 * Wraps a UseQueryResult and dispatches to the right row component
 * based on `kind`. Owns the four visible states:
 *   - loading  → skeleton rows (DirectoryGrid idiom, narrower)
 *   - error    → the shared LoadFailure with a real Retry
 *   - empty    → "No matches" tile
 *   - results  → list of rows, and a line below a list the server cut off
 *
 * The "all" tab is composed in the parent (SearchResultsPage)
 * because it interleaves three queries; this component handles a
 * single homogeneous list.
 */

import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import NextImage from "next/image";
import Link from "next/link";
import { memo, useId, useMemo, useState } from "react";

import { isPeepSoPlaceholder } from "@/components/identity/Avatar";
import { LoadFailure, LOAD_FAILURE_TOKENS } from "@/components/ui/LoadFailure";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { useOpenName } from "@/hooks/useOpenName";
import { SEARCH_MIN_LENGTH } from "@/hooks/useSearchTerm";
import { hallLogo } from "@/lib/communities/hall-logos";
import { toInternalHref } from "@/lib/internal-route";
import { isWpMediaUrl } from "@/lib/media";
import {
  isNameGroup,
  PAGE_KIND_WORDS,
  pageKindOf,
  pagesWithThisName,
  restOfName,
  SAME_NAME_NOTE,
} from "@/lib/search/name-groups";

import type {
  DirectoryKind,
  GroupSearchResult,
  ProjectNameGroup,
  ProjectSearchResult,
  UserSearchResult,
} from "@/lib/api/types";

interface BaseTabProps {
  query: string;
  isLoading: boolean;
  isError: boolean;
  /** Refetches this vertical. Rendered as the error state's Retry. */
  onRetry: () => void;
  /** What wasn't found, e.g. "validators". Omit for "Nothing". */
  emptyNoun?: string | undefined;
  /** What to try next. Defaults to another word. */
  emptyHint?: string | undefined;
}

/** What each vertical is called in copy. "Pages" is every kind on Explore. */
export const VERTICAL_NOUN = {
  projects: "pages",
  users: "members",
  groups: "communities",
} as const;

interface ProjectsTabProps extends BaseTabProps {
  kind: "projects";
  results: Array<ProjectSearchResult | ProjectNameGroup>;
  /** The kind of page chosen above the list; null or omitted for every kind. */
  pageKind?: DirectoryKind | null;
}

interface UsersTabProps extends BaseTabProps {
  kind: "users";
  results: UserSearchResult[];
}

interface GroupsTabProps extends BaseTabProps {
  kind: "groups";
  results: GroupSearchResult[];
}

export type SearchResultsTabProps =
  | ProjectsTabProps
  | UsersTabProps
  | GroupsTabProps;

const SKELETON_COUNT = 5;

/**
 * The most rows the server sends per vertical (bcc-search: `LIMIT` for pages,
 * `DEFAULT_LIMIT` for the other two, which these requests don't override). It
 * sends no total, so a full list only means that there may be more.
 */
const VERTICAL_LIMIT = { projects: 12, users: 20, groups: 20 } as const;

export function mayHaveMore(kind: keyof typeof VERTICAL_LIMIT, rows: number): boolean {
  return rows >= VERTICAL_LIMIT[kind];
}

/** Below a list the server cut off. */
export function MayHaveMoreLine() {
  return (
    <p className="mt-4 font-serif text-sm text-bcc-text-secondary">
      There may be more. Try a more exact name.
    </p>
  );
}

export function SearchResultsTab(props: SearchResultsTabProps) {
  if (props.isError) {
    return (
      <SearchLoadFailure
        message={`Couldn't load ${VERTICAL_NOUN[props.kind]}. Try again in a moment.`}
        onRetry={props.onRetry}
      />
    );
  }
  if (props.isLoading) return <SkeletonList />;
  if (props.results.length === 0) {
    return <EmptyTile query={props.query} noun={props.emptyNoun} hint={props.emptyHint} />;
  }

  return (
    <>
      <ResultRows {...props} />
      {/* The list without a search is a short list on purpose: nothing to narrow. */}
      {props.query !== "" && mayHaveMore(props.kind, props.results.length) && <MayHaveMoreLine />}
    </>
  );
}

function ResultRows(props: SearchResultsTabProps) {
  if (props.kind === "projects") {
    return (
      <ul className="flex flex-col gap-2">
        {props.results.map((row) => (
          <li key={pageEntryKey(row)}>
            <PageEntry entry={row} query={props.query} kind={props.pageKind ?? null} />
          </li>
        ))}
      </ul>
    );
  }

  if (props.kind === "users") {
    return (
      <ul className="flex flex-col gap-2">
        {props.results.map((row) => (
          <li key={`user-${row.id}`}>
            <UserRow row={row} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {props.results.map((row) => (
        <li key={`group-${row.id}`}>
          <GroupRow row={row} />
        </li>
      ))}
    </ul>
  );
}

// ─────────────────────────────────────────────────────────────────────
// State tiles
// ─────────────────────────────────────────────────────────────────────

function SkeletonList() {
  return (
    <ul
      aria-label="Loading search results"
      className="flex flex-col gap-2"
    >
      {Array.from({ length: SKELETON_COUNT }).map((_, idx) => (
        <li
          key={idx}
          aria-hidden
          className={SKELETON_CLASS + " h-16"}
        />
      ))}
    </ul>
  );
}

/**
 * The search surfaces' failure state: the shared LoadFailure (theme
 * palette, real Retry) in the tiles' bcc-panel frame. Replaces a tile
 * that said "refresh in a moment" and offered nothing to press (F-260
 * M11). The All tab uses it too, for whole and partial failures.
 */
export function SearchLoadFailure({
  message,
  onRetry,
  compact = false,
}: {
  message: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  if (compact) {
    const tokens = LOAD_FAILURE_TOKENS.theme;
    return (
      <div className="bcc-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <p role="alert" className={`min-w-0 flex-1 basis-48 text-sm ${tokens.message}`}>{message}</p>
        <button type="button" onClick={onRetry} className={`${tokens.button} min-h-[44px]`}>Retry</button>
      </div>
    );
  }
  return (
    <div className="bcc-panel mx-auto max-w-md px-6">
      <LoadFailure message={message} onRetry={onRetry} />
    </div>
  );
}

/**
 * A term under the search floor. The verticals never fire for it (the
 * server would refuse it too), so the old page fell through to "Nothing
 * found", forever, and the mobile search overlay sends one-character
 * terms (F-260 M9). Say what is wrong instead.
 */
export function TooShortTile({ query }: { query: string }) {
  return (
    <div className="bcc-panel mx-auto max-w-md p-8 text-center">
      <p className="bcc-mono text-bcc-text-safety">
        TYPE AT LEAST {SEARCH_MIN_LENGTH} CHARACTERS
      </p>
      <h2 className="bcc-stencil mt-2 text-2xl text-bcc-text">
        &ldquo;{query}&rdquo; is too short to search.
      </h2>
      <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">
        Add another character or two and search again.
      </p>
    </div>
  );
}

function EmptyTile({
  query,
  noun,
  hint = "Check the spelling or try another word.",
}: {
  query: string;
  noun?: string | undefined;
  hint?: string | undefined;
}) {
  // An empty query is the page without a search (nothing to echo), not a
  // search that found nothing.
  const trimmed = query.trim();
  const isLanding = trimmed === "";
  return (
    <div className="bcc-panel mx-auto max-w-md p-8 text-center">
      <p className="bcc-mono text-bcc-text-safety">
        {isLanding ? "NO PAGES" : "NO MATCHES"}
      </p>
      {/* break-words: a pasted address has no spaces to wrap at. */}
      <h2 className="bcc-stencil mt-2 break-words text-2xl text-bcc-text">
        {isLanding ? (
          "Nothing to show yet."
        ) : (
          <>{noun !== undefined ? `No ${noun}` : "Nothing"} found for &ldquo;{trimmed}&rdquo;.</>
        )}
      </h2>
      <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">
        {isLanding ? "Search for a page, member or community." : hint}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Row components (one per vertical)
//
// Avatars: if the server returned a URL, use a plain <img> (the avatars
// come from arbitrary external hosts — PeepSo, Gravatar, IPFS — so a
// next/image loader configured for those hosts would just add latency
// without a benefit). Otherwise render a single-letter initial tile.
// ─────────────────────────────────────────────────────────────────────

/** A page's id, or the name of an entry for several (unique in one answer). */
export const pageEntryKey = (entry: ProjectSearchResult | ProjectNameGroup): string =>
  isNameGroup(entry) ? `name-${entry.page_name}` : `project-${entry.page_id}`;

/** One page, or a name that several pages share. */
export function PageEntry({
  entry,
  query,
  kind,
}: {
  entry: ProjectSearchResult | ProjectNameGroup;
  query: string;
  kind: DirectoryKind | null;
}) {
  return isNameGroup(entry) ? <NameGroupRow group={entry} query={query} kind={kind} /> : <ProjectRow row={entry} />;
}

/**
 * Closed, it shows the name and how many pages have it, and nothing that
 * belongs to one of them. Its pages are drawn only while it is open.
 */
function NameGroupRow({ group, query, kind }: { group: ProjectNameGroup; query: string; kind: DirectoryKind | null }) {
  const { open, toggle } = useOpenName(group.page_name);
  const listId = useId();
  const rest = restOfName(group, group.page_name, query, kind);
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <div className="bcc-panel overflow-hidden p-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className="flex w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-offset-[-2px] hover:bg-bcc-surface-hover motion-safe:transition motion-safe:duration-bcc-fast"
      >
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-bcc-surface-active text-bcc-text-secondary">
          <Layers className="h-4 w-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-serif text-[15px] font-semibold leading-snug text-bcc-text">{group.page_name}</span>
          <span className="bcc-mono text-xs text-bcc-text-secondary">{pagesWithThisName(group, kind)}</span>
        </span>
        <Arrow aria-hidden className="h-4 w-4 shrink-0 text-bcc-text-secondary" />
      </button>
      {open && (
        <div id={listId}>
          <ul aria-label={group.page_name}>
            {group.pages.map((row) => (
              <li key={row.page_id} className="border-t border-bcc-border">
                <NamePageRow row={row} />
              </li>
            ))}
          </ul>
          <p className="border-t border-bcc-border px-4 py-3 pl-6 font-serif text-sm text-bcc-text-secondary">{SAME_NAME_NOTE}</p>
          {rest !== null && (
            <Link
              href={rest.href}
              className="bcc-mono flex min-h-[44px] items-center border-t border-bcc-border px-4 pl-6 text-xs text-bcc-accent-text focus-visible:outline-offset-[-2px] hover:bg-bcc-surface-hover"
            >
              {rest.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** A page under its name: what tells it apart comes first. */
function NamePageRow({ row }: { row: ProjectSearchResult }) {
  return (
    <Link
      href={toInternalHref(row.page_url)}
      className="flex items-center gap-3 py-3 pl-6 pr-4 focus-visible:outline-offset-[-2px] hover:bg-bcc-surface-hover motion-safe:transition motion-safe:duration-bcc-fast"
    >
      <Avatar src={row.avatar_url} name={row.page_name} shape="circle" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          {/* Never cut off: it is what tells the pages apart. */}
          <span className="min-w-0 break-words font-serif text-[15px] font-semibold leading-snug text-bcc-text">
            {row.chain_name || PAGE_KIND_WORDS[pageKindOf(row.page_url)].one}
          </span>
          {row.is_claim_verified && <VerifiedBadge />}
        </span>
        {row.handle && (
          <span className="bcc-mono truncate text-xs text-bcc-text-secondary" title={`@${row.handle}`}>@{row.handle}</span>
        )}
      </span>
      {row.tier !== null && row.tier !== "" && <TierBadge tier={row.tier} />}
    </Link>
  );
}

export const ProjectRow = memo(function ProjectRow({ row }: { row: ProjectSearchResult }) {
  // The chain first: on a phone the end of the line is cut off, and one
  // operator's pages on several chains share a name.
  const identity = [row.chain_name, row.handle ? `@${row.handle}` : ""].filter(Boolean).join(" · ");
  return (
    <Link
      href={toInternalHref(row.page_url)}
      className="bcc-panel flex items-center gap-3 px-4 py-3 hover:bg-bcc-surface-hover motion-safe:transition motion-safe:duration-bcc-fast"
    >
      <Avatar src={row.avatar_url} name={row.page_name} shape="circle" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-serif text-[15px] font-semibold leading-snug text-bcc-text">
            {row.page_name}
          </span>
          {/* Claim-verified checkmark (§ verified-wins) — server-resolved
              boolean, distinct from email verification. */}
          {row.is_claim_verified && <VerifiedBadge />}
        </span>
        {identity !== "" && (
          <span className="bcc-mono truncate text-xs text-bcc-text-secondary" title={identity}>
            {identity}
          </span>
        )}
        {row.category !== null && row.category !== "" && (
          <span className="bcc-mono truncate text-[10px] text-bcc-text-secondary">
            {row.category}
          </span>
        )}
      </div>
      {row.tier !== null && row.tier !== "" && <TierBadge tier={row.tier} />}
    </Link>
  );
});

export const UserRow = memo(function UserRow({ row }: { row: UserSearchResult }) {
  return (
    <Link
      href={toInternalHref(row.profile_url)}
      className="bcc-panel flex items-center gap-3 px-4 py-3 hover:bg-bcc-surface-hover motion-safe:transition motion-safe:duration-bcc-fast"
    >
      <Avatar src={row.avatar_url} name={row.display_name || row.username} shape="circle" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-serif text-[15px] font-semibold leading-snug text-bcc-text">
          {row.display_name || row.username}
        </span>
        <span className="bcc-mono truncate text-xs text-bcc-text-secondary">
          @{row.username}
        </span>
      </div>
    </Link>
  );
});

/** A group's own picture, then a Hall's logo; null gives the letter. */
function groupPicture(row: GroupSearchResult): string | null {
  if (row.avatar_url !== null && row.avatar_url !== "" && !isPeepSoPlaceholder(row.avatar_url)) return row.avatar_url;
  return row.kind === "hall" ? hallLogo(row.slug) : null;
}

export const GroupRow = memo(function GroupRow({ row }: { row: GroupSearchResult }) {
  return (
    <Link
      href={toInternalHref(row.group_url)}
      className="bcc-panel flex items-center gap-3 px-4 py-3 hover:bg-bcc-surface-hover motion-safe:transition motion-safe:duration-bcc-fast"
    >
      <Avatar src={groupPicture(row)} name={row.name} shape="square" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-serif text-[15px] font-semibold leading-snug text-bcc-text">{row.name}</span>
        <span className="bcc-mono truncate text-xs text-bcc-text-secondary">
          /{row.slug}
        </span>
        {row.description !== null && row.description !== "" && (
          <span className="truncate font-serif text-[13px] text-bcc-text-secondary">
            {row.description}
          </span>
        )}
      </div>
      {/* Server-rendered kind kicker (v1.70) — verbatim per §A2, plain
          secondary color (a community kind is not a trust tier, so no
          tier token). Optional: absent on warm pre-v1.70 cache rows. */}
      {row.kind_label !== undefined && row.kind_label !== "" && (
        <span
          className="bcc-mono shrink-0 rounded-full px-2 py-0.5 text-[10px] tracking-[0.18em] text-bcc-text-secondary"
          style={{
            background: "var(--bcc-surface-hover)",
            border: "1px solid var(--bcc-border)",
          }}
        >
          {row.kind_label}
        </span>
      )}
    </Link>
  );
});

// ─────────────────────────────────────────────────────────────────────
// Shared row primitives
// ─────────────────────────────────────────────────────────────────────

function Avatar({
  src,
  name,
  shape,
}: {
  src: string | null;
  name: string;
  shape: "circle" | "square";
}) {
  const initial = useMemo(() => {
    const trimmed = name.trim();
    return trimmed === "" ? "?" : trimmed.charAt(0).toUpperCase();
  }, [name]);
  const radius = shape === "circle" ? "rounded-full" : "rounded-bcc-md";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const placeholder = (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center bg-bcc-surface-active text-sm font-bold text-bcc-text-secondary ${radius}`}
    >
      {initial}
    </span>
  );
  if (src !== null && src !== "") {
    // WP-hosted avatars (PeepSo uploads) ride Vercel's image CDN;
    // arbitrary external hosts (Gravatar, IPFS) keep the raw <img> —
    // they're outside the next/image allowlist (see lib/media.ts).
    if (isWpMediaUrl(src)) {
      if (failedSrc === src) return placeholder;
      return (
        <NextImage
          src={src}
          alt=""
          width={40}
          height={40}
          onError={() => setFailedSrc(src)}
          className={`h-10 w-10 shrink-0 object-cover ${radius}`}
        />
      );
    }
    return (
      <FallbackImg
        src={src}
        placeholder={placeholder}
        alt=""
        loading="lazy"
        decoding="async"
        className={`h-10 w-10 shrink-0 object-cover ${radius}`}
      />
    );
  }
  return placeholder;
}

function TierBadge({ tier }: { tier: string }) {
  return (
    <span
      className="bcc-mono shrink-0 rounded-full px-2 py-0.5 text-[10px] tracking-[0.18em]"
      style={{
        color: "var(--bcc-text-secondary)",
        background: "var(--bcc-surface-hover)",
        border: "1px solid var(--bcc-border)",
      }}
    >
      {tier.toUpperCase()}
    </span>
  );
}
