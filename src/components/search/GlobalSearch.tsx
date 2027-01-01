"use client";

/**
 * GlobalSearch — §G1 nav-bar autocomplete.
 *
 * A search input with a dropdown of <SearchSuggestion> rows. Mounted
 * in the SiteHeader's centered search slot (the header passes
 * `inputClassName="bcc-search-input"` so the input keeps the header's
 * visual language). Anonymous-OK; visible regardless of session state.
 *
 * UX:
 *   - Focus on an empty input → "Pre-search" surface: most recent
 *     searches (localStorage) above the current trending list.
 *   - 2+ chars → dropdown of up to 12 results, ranked by bcc-search.
 *     Each row links to its entity (`/v/:slug`, `/p/:slug`, `/c/:slug`,
 *     and since v1.70 `/halls/:slug` / `/communities/:slug` /
 *     `/u/:handle`). Server pre-built + validated the route per §A2.
 *   - Scope <select> (v1.70): All · Validators · Projects · NFT Collections ·
 *     Members · Communities — maps to the endpoint's `kind` param. A
 *     scoped keystroke queries exactly one vertical server-side.
 *   - Keyboard: ↓/↑ moves focus, Enter activates, Esc closes,
 *     outside-click closes (mirrors the SiteHeader avatar menu).
 *   - The footer link shuttles the user to `/search?q=…` (the
 *     multi-vertical results page) when they want more than the
 *     auto-complete preview.
 *
 * Single-REQUEST scope (deliberate):
 *   The dropdown talks only to `/bcc/v1/cards/search` (the §A2 cards
 *   wrapper). It does NOT fan out to /search/users + /search/groups on
 *   every keystroke — since v1.70 the SERVER merges those verticals
 *   into the All-scope response (≤3 communities + ≤3 members appended
 *   after pages), so one keystroke still costs one request.
 *
 * Why not server-render the dropdown:
 *   The whole component is interaction state — input value, dropdown
 *   open/closed, hover index. SSR adds nothing here; making it a
 *   client component avoids a hydration round-trip for a control
 *   that the user always touches before it does anything.
 */

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { useGlobalSearch } from "@/hooks/useGlobalSearch";
import {
  isTypingTarget,
  useKeyboardShortcuts,
} from "@/hooks/useKeyboardShortcuts";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { TYPING_PAUSE_MS, useSearchTerm } from "@/hooks/useSearchTerm";
import { useTrendingSearches } from "@/hooks/useTrendingSearches";
import type {
  ProjectSearchResult,
  SearchSuggestion,
  SuggestionKind,
} from "@/lib/api/types";
import { toInternalHref } from "@/lib/internal-route";
import { startSearch, useHeldText } from "@/lib/search/held-text";

const MAX_TRENDING_IN_DROPDOWN = 5;

/** F-421: an empty answer the server marked `incomplete`. */
export const SUGGESTIONS_UNAVAILABLE_COPY = "Suggestions unavailable right now.";
/** F-421: rows shown, but the server marked the answer `incomplete`. */
export const SUGGESTIONS_PARTIAL_COPY = "Some suggestions couldn't load.";

const SEARCHING_COPY = "Searching…";
const SEARCH_FAILED_COPY = "Search is briefly unavailable. Try again in a moment.";

/** F-264: the live region's line once current rows are on screen. */
function suggestionCountCopy(count: number, incomplete: boolean): string {
  const line = count === 1 ? "1 suggestion." : `${count} suggestions.`;
  return incomplete ? `${line} ${SUGGESTIONS_PARTIAL_COPY}` : line;
}

/**
 * Scope options for the dropdown's <select>. `undefined` = All (no
 * `kind` param — the server merges pages + communities + members).
 */
const SCOPE_OPTIONS: ReadonlyArray<{
  value: SuggestionKind | "all";
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "validator", label: "Validators" },
  { value: "project", label: "Projects" },
  { value: "creator", label: "NFT Collections" },
  { value: "member", label: "Members" },
  { value: "community", label: "Communities" },
];

/**
 * Type-qualified row identity — `${card_kind}:${id}`. Numeric ids are
 * only unique WITHIN a kind (member 123, community 17 and page 17 can
 * coexist in one merged list), so anything that needs row identity —
 * the React key, the highlight-reset signature — must use this, never
 * the bare id. The colon separator is the documented contract choice
 * for this surface (deliberate divergence from the `${kind}-${id}`
 * dash idiom single-kind grids use).
 */
const suggestionKey = (suggestion: SearchSuggestion): string =>
  `${suggestion.card_kind}:${suggestion.id}`;

interface GlobalSearchProps {
  /** Extra classes appended to the positioning container (`relative`). */
  className?: string;
  /**
   * REPLACES the default compact input styling when provided — the
   * SiteHeader passes `bcc-search-input` so the combobox inherits the
   * header's glass input treatment instead of the Tailwind default.
   */
  inputClassName?: string;
  /** Input placeholder override. */
  placeholder?: string;
  /**
   * Register the page-global "/" and ⌘K/Ctrl+K focus-search shortcut
   * (via useKeyboardShortcuts). Enable on at most ONE mounted instance
   * per page so two listeners don't fight over focus.
   */
  focusShortcut?: boolean;
}

export function GlobalSearch({
  className,
  inputClassName,
  placeholder = "Search BCC…",
  focusShortcut = false,
}: GlobalSearchProps) {
  const router = useRouter();
  const inputId = useId();

  const [query, setQuery] = useState<string>("");
  const [open, setOpen] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [scope, setScope] = useState<SuggestionKind | undefined>(undefined);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  // Set while Escape hands focus back to the box from inside the panel,
  // so that focus doesn't reopen the list it just closed.
  const refocusingRef = useRef<boolean>(false);

  // The settled (debounced, floored) term the query keys on. GlobalSearch
  // owns it so it knows which term the rows on screen answer (F-264).
  const term = useSearchTerm(query, TYPING_PAUSE_MS);
  // Fetch only while the dropdown is open: the box can now hold a term
  // while closed (synced from /search?q=, below), and on mobile it is
  // mounted but hidden.
  const search = useGlobalSearch(term, scope, { enabled: open });
  const items: SearchSuggestion[] = search.data?.items ?? [];
  // F-421: a vertical could not be read, so the list may be missing
  // matches. A missing flag (older servers) means complete.
  const incomplete = search.data?.incomplete === true;

  // On /search the box shows the page's query: after a submit, on a deep
  // link, and on back/forward (F-260 M12). Leaving /search clears it, but
  // only if it still holds the synced term, never something typed since.
  const syncedQueryRef = useRef<string | null>(null);
  const syncFromUrl = useCallback((urlQuery: string | null) => {
    if (urlQuery !== null) {
      syncedQueryRef.current = urlQuery;
      setQuery(urlQuery);
      return;
    }
    const synced = syncedQueryRef.current;
    syncedQueryRef.current = null;
    if (synced !== null) {
      setQuery((current) => (current === synced ? "" : current));
    }
  }, []);

  const recents = useRecentSearches();
  const trimmed = query.trim();
  const showPreSearch = open && trimmed.length < 2;
  const showResults = open && trimmed.length >= 2;

  // F-264: the rows ↓/↑/Enter may act on. Only rows that are on screen
  // AND answer what is typed now: not the previous term's rows, kept as
  // placeholder while the new term loads or still keyed during the
  // debounce. Otherwise the keys opened a row for a query the box no
  // longer showed, or, after backspacing under 2 chars, a row that was
  // not rendered at all (the placeholder outlives the disabled key).
  const rowsCurrent =
    showResults && search.data !== undefined && !search.isPlaceholderData && term === trimmed;
  const actionable = rowsCurrent ? items : [];

  // What the results area says when it has no rows. "No matches" only for
  // the term typed now: during the debounce the query still holds the
  // previous term, so its empty answer is not this term's.
  const resultsMessage = !showResults
    ? ""
    : search.isError
      ? SEARCH_FAILED_COPY
      : items.length > 0
        ? ""
        : search.isFetching || !rowsCurrent
          ? SEARCHING_COPY
          : incomplete
            ? SUGGESTIONS_UNAVAILABLE_COPY
            : `No matches for “${trimmed}”.`;
  // F-264: the same lines for assistive tech, which never heard the
  // visible ones, plus a count once current rows land.
  const liveText =
    resultsMessage !== ""
      ? resultsMessage
      : !showResults
        ? ""
        : rowsCurrent
          ? suggestionCountCopy(items.length, incomplete)
          : SEARCHING_COPY;
  const listboxId = `${inputId}-listbox`;
  const listboxShown = showResults && !search.isError && items.length > 0;

  // Only fetch trending when we'd actually display it (pre-search surface
  // is visible AND the input is focused). Avoids a network call for users
  // who never touch the search bar.
  const trending = useTrendingSearches({ enabled: showPreSearch });

  // Close on outside click + Escape — same primitive as the SiteHeader
  // avatar menu. Single effect, scoped on `open` to avoid leaking
  // listeners when the dropdown is hidden.
  //
  // Escape keeps focus in the box (UI audit B-12), as a combobox should:
  // it used to blur the box and drop focus to the page. From a control
  // inside the open panel (a recent or trending search), focus comes back
  // to the box. A second Escape, with the list closed, empties the box
  // (handleKeyDown).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current === null) return;
      if (!(event.target instanceof Node)) return;
      if (containerRef.current.contains(event.target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        // preventDefault: Chrome's native <input type="search"> action
        // clears the text on Escape, which fires onChange → setOpen(true)
        // and would re-open the dropdown this handler just closed.
        event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
        const input = inputRef.current;
        const active = document.activeElement;
        if (
          input !== null &&
          active !== input &&
          active instanceof Node &&
          containerRef.current?.contains(active) === true
        ) {
          refocusingRef.current = true;
          input.focus();
          refocusingRef.current = false;
        }
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Reset the active index whenever the result list's IDENTITY shifts —
  // not just its length. Under keepPreviousData a background refetch
  // can return a same-length list for the same query (15s re-rank,
  // window refocus); a length-keyed reset left the highlight silently
  // pointing at a different row — since v1.70 possibly a different
  // KIND — and Enter navigated there. The signature is order-sensitive
  // and type-qualified, so any content change resets the highlight.
  const itemsSignature = items.map(suggestionKey).join("|");
  useEffect(() => {
    setActiveIndex(-1);
  }, [itemsSignature, query]);

  // "/" (plus ⌘K/Ctrl+K, preserving the SiteHeader's historical
  // binding) focuses the input from anywhere on the page. Opt-in via
  // `focusShortcut` so a second mounted instance can't double-register.
  // "/" stays quiet while the user is typing elsewhere (composer,
  // settings forms) — the ⌘K chord fires regardless, like before.
  useKeyboardShortcuts(
    [
      {
        key: "/",
        description: "Focus search",
        when: (event) =>
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !isTypingTarget(event.target),
        run: (event) => {
          event.preventDefault();
          inputRef.current?.focus();
        },
      },
      {
        key: "k",
        label: "⌘K",
        description: "Focus search",
        when: (event) => event.metaKey || event.ctrlKey,
        run: (event) => {
          event.preventDefault();
          inputRef.current?.focus();
        },
      },
    ],
    focusShortcut,
  );

  const submitFreeText = (q: string) => {
    const cleaned = q.trim();
    if (cleaned.length < 2) return;
    recents.push(cleaned);
    // Keep the term in the box: /search is about to show its results.
    // (Clearing it emptied the box under its own results page; a re-submit
    // of the same term changes no URL, so the sync could not refill it.)
    setQuery(cleaned);
    navigateAndClose(startSearch(cleaned), { keepQuery: true });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      // Open, the window listener above closes the list. Closed, Escape
      // empties the box and leaves it closed. preventDefault stops the
      // search input's own clear, whose change event would reopen it.
      if (!open && query !== "") {
        event.preventDefault();
        setQuery("");
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      // Closed: open it. The rows become actionable once they are shown.
      if (!open) {
        setOpen(true);
        return;
      }
      if (actionable.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % actionable.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (actionable.length === 0) return;
      setActiveIndex((prev) => (prev <= 0 ? actionable.length - 1 : prev - 1));
      return;
    }
    if (event.key === "Enter") {
      // Active CURRENT suggestion → navigate to that entity AND record
      // the query in recents (the user just used it productively).
      if (activeIndex >= 0 && activeIndex < actionable.length) {
        event.preventDefault();
        const target = actionable[activeIndex];
        if (target !== undefined) {
          if (trimmed.length >= 2) recents.push(trimmed);
          navigateAndClose(target.href);
        }
        return;
      }
      // No active suggestion + non-empty query → fall through to the
      // /search page with the query pre-set.
      if (trimmed.length >= 2) {
        event.preventDefault();
        submitFreeText(trimmed);
      }
    }
  };

  const navigateAndClose = (
    href: string,
    { keepQuery = false }: { keepQuery?: boolean } = {},
  ) => {
    setOpen(false);
    if (!keepQuery) setQuery("");
    setActiveIndex(-1);
    inputRef.current?.blur();
    router.push(toInternalHref(href));
  };

  const showDropdown = showPreSearch || showResults;

  return (
    <div
      ref={containerRef}
      role="search"
      // Tabbing on closes the panel: it would lie over what has focus now.
      // No `relatedTarget` means focus went to no element (another window, a
      // click beside a control), and the panel stays.
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next === null || event.currentTarget.contains(next)) return;
        setOpen(false);
        setActiveIndex(-1);
      }}
      className={
        className
          ? `relative flex items-center gap-1 ${className}`
          : "relative flex items-center gap-1"
      }
    >
      {/* useSearchParams needs its own Suspense boundary (Next 15), or
          every statically rendered page would bail out to client
          rendering up to the nearest one. Renders nothing. */}
      <Suspense fallback={null}>
        <SearchQuerySync onChange={syncFromUrl} />
      </Suspense>
      <label htmlFor={inputId} className="sr-only">
        Search BCC
      </label>
      {/* Scope select (v1.70) — native <select> for free keyboard/AT
          semantics. Sits inside the search landmark, left of the input.
          Changing scope refires the query (scope is in the hook's query
          key) and the identity-signature effect resets the highlight. */}
      <select
        aria-label="Search scope"
        value={scope ?? "all"}
        onChange={(e) => {
          const v = e.target.value;
          setScope(v === "all" ? undefined : (v as SuggestionKind));
          setOpen(true);
        }}
        className="bcc-mono shrink-0 rounded-bcc-md border border-bcc-border bg-bcc-surface-raised px-1 py-1 text-[10px] text-bcc-text-secondary focus:outline-none focus:ring-1 focus:ring-[var(--bcc-focus-ring)]"
      >
        {SCOPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (refocusingRef.current) return;
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        role="combobox"
        // The popup the combobox controls is the suggestions listbox only
        // (F-264): the pre-search surface is buttons, not options.
        aria-expanded={listboxShown}
        aria-controls={listboxShown ? listboxId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          activeIndex >= 0 && activeIndex < actionable.length
            ? `${inputId}-opt-${activeIndex}`
            : undefined
        }
        placeholder={placeholder}
        className={
          inputClassName ??
          "bcc-mono w-36 bg-bcc-surface-raised px-3 py-1.5 text-[12px] text-bcc-text placeholder:text-bcc-text-placeholder ring-1 ring-bcc-input-border focus:outline-none focus:ring-2 focus:ring-[var(--bcc-focus-ring)] sm:w-48 md:w-64"
        }
      />

      {/* F-264: the results lines were plain text a screen reader never
          heard. Mounted with the control (outside the popup) and empty
          at first, so the first line is announced; filled from liveText. */}
      <p role="status" aria-atomic="true" className="sr-only">
        {liveText}
      </p>

      {showDropdown && (
        <div
          // Centered on the input (left-1/2 + -translate-x-1/2) rather than
          // left-anchored — min-w-[28rem] can be wider than a narrow host
          // container, and anchoring left let it overflow off to the
          // right instead of growing symmetrically. Glassy frame (padding
          // + blur) around the rows rather than making every row's own
          // background translucent — a smaller, lower-risk change that
          // still reads as frosted at the edges/gaps.
          className="bcc-panel absolute left-1/2 top-full z-30 mt-1 flex w-full min-w-[min(28rem,90vw)] -translate-x-1/2 flex-col gap-px overflow-hidden p-1"
          style={{
            background: "var(--bcc-glass-bg-solid)",
            backdropFilter: "blur(20px) saturate(160%)",
            WebkitBackdropFilter: "blur(20px) saturate(160%)",
            border: "1px solid var(--bcc-glass-border)",
          }}
        >
          {showPreSearch ? (
            <PreSearchSurface
              recents={recents.recent}
              onSelectRecent={(q) => {
                setQuery(q);
                inputRef.current?.focus();
              }}
              onRemoveRecent={recents.remove}
              onClearRecents={recents.clear}
              trending={trending.data?.results ?? []}
              trendingLoading={trending.isLoading}
              onSelectTrending={(q) => {
                recents.push(q);
                setQuery(q);
                navigateAndClose(startSearch(q), { keepQuery: true });
              }}
            />
          ) : !listboxShown ? (
            <div className="bcc-mono bg-bcc-surface-raised px-4 py-3 text-[11px] text-bcc-text-secondary">
              {/* An empty INCOMPLETE answer is not "no matches". No retry
                  button: the next keystroke asks again. */}
              {resultsMessage}
            </div>
          ) : (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Suggestions"
              className="flex flex-col gap-px"
            >
              {items.map((item, idx) => (
                <SuggestionRow
                  key={suggestionKey(item)}
                  item={item}
                  id={`${inputId}-opt-${idx}`}
                  active={idx === activeIndex}
                  onActivate={() => {
                    if (trimmed.length >= 2) recents.push(trimmed);
                    navigateAndClose(item.href);
                  }}
                  onHover={() => setActiveIndex(idx)}
                />
              ))}
            </ul>
          )}

          {/* Rows shown, but a vertical could not be read: say so quietly. */}
          {showResults && !search.isError && items.length > 0 && incomplete && (
            <p className="bcc-mono bg-bcc-surface-raised px-4 py-2 text-[10px] text-bcc-text-secondary">
              {SUGGESTIONS_PARTIAL_COPY}
            </p>
          )}

          {trimmed.length >= 2 && (
            <button
              type="button"
              onClick={() => submitFreeText(trimmed)}
              className="bcc-mono bg-bcc-surface-raised px-4 py-2.5 text-left text-[10px] tracking-[0.18em] text-bcc-accent-text hover:bg-bcc-surface-hover motion-safe:transition-colors motion-safe:duration-bcc-fast"
            >
              VIEW ALL RESULTS →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// SearchQuerySync — reports /search's `?q=`, or the search its URL leaves
// out (lib/search/held-text), to the box; null off /search. A separate null-rendering child so the useSearchParams read
// sits inside its own Suspense boundary.
// ─────────────────────────────────────────────────────────────────────

function SearchQuerySync({
  onChange,
}: {
  onChange: (urlQuery: string | null) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const held = useHeldText();
  const urlQuery =
    pathname === "/search" ? (searchParams.get("q") ?? held).trim() : null;

  useEffect(() => {
    onChange(urlQuery);
  }, [urlQuery, onChange]);

  return null;
}

// ─────────────────────────────────────────────────────────────────────
// PreSearchSurface — empty-input dropdown content.
// Two sections: RECENT (localStorage, hidden if none) and PAGES BY
// TRUST SCORE (the top 5 of /bcc/v1/search?trending=1, which sorts by score).
// ─────────────────────────────────────────────────────────────────────

interface PreSearchSurfaceProps {
  recents: string[];
  onSelectRecent: (q: string) => void;
  onRemoveRecent: (q: string) => void;
  onClearRecents: () => void;
  trending: ProjectSearchResult[];
  trendingLoading: boolean;
  onSelectTrending: (q: string) => void;
}

function PreSearchSurface({
  recents,
  onSelectRecent,
  onRemoveRecent,
  onClearRecents,
  trending,
  trendingLoading,
  onSelectTrending,
}: PreSearchSurfaceProps) {
  const trendingItems = trending.slice(0, MAX_TRENDING_IN_DROPDOWN);
  return (
    <>
      {recents.length > 0 && (
        <div className="bg-bcc-surface-raised">
          <SectionHeader
            label="RECENT"
            action={
              <button
                type="button"
                onClick={onClearRecents}
                className="bcc-mono text-[9px] tracking-[0.18em] text-bcc-accent-text hover:underline"
              >
                CLEAR
              </button>
            }
          />
          <ul role="presentation" className="flex flex-col gap-px">
            {recents.map((q) => (
              <li key={q} className="flex items-center bg-bcc-surface-raised">
                <button
                  type="button"
                  onClick={() => onSelectRecent(q)}
                  className="flex-1 truncate px-4 py-2 text-left font-serif text-[15px] font-semibold leading-snug text-bcc-text hover:bg-bcc-surface-hover motion-safe:transition-colors motion-safe:duration-bcc-fast"
                >
                  {q}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveRecent(q)}
                  aria-label={`Remove ${q} from recent searches`}
                  className="bcc-mono px-3 py-2 text-[10px] text-bcc-text-secondary hover:text-bcc-text-safety motion-safe:transition-colors motion-safe:duration-bcc-fast"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-bcc-surface-raised">
        <SectionHeader label="PAGES BY TRUST SCORE" />
        {trendingLoading ? (
          <div className="bcc-mono px-4 py-2.5 text-[11px] text-bcc-text-secondary">
            Loading…
          </div>
        ) : trendingItems.length === 0 ? (
          <div className="bcc-mono px-4 py-2.5 text-[11px] text-bcc-text-secondary">
            Nothing to show yet.
          </div>
        ) : (
          <ul role="presentation" className="flex flex-col gap-px">
            {trendingItems.map((row) => (
              <li key={`trend-${row.page_id}`} className="bg-bcc-surface-raised">
                <button
                  type="button"
                  onClick={() => onSelectTrending(row.page_name)}
                  className="w-full truncate px-4 py-2 text-left font-serif text-[15px] font-semibold leading-snug text-bcc-text hover:bg-bcc-surface-hover motion-safe:transition-colors motion-safe:duration-bcc-fast"
                >
                  {row.page_name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function SectionHeader({
  label,
  action,
}: {
  label: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-bcc-border bg-bcc-surface-raised px-4 py-1.5">
      <span className="bcc-mono text-[9px] tracking-[0.18em] text-bcc-text-secondary">
        {label}
      </span>
      {action}
    </div>
  );
}

interface SuggestionRowProps {
  item: SearchSuggestion;
  id: string;
  active: boolean;
  onActivate: () => void;
  onHover: () => void;
}

function SuggestionRow({ item, id, active, onActivate, onHover }: SuggestionRowProps) {
  return (
    // F-264: the option holds no control of its own. A nested <button>
    // made every row a Tab stop and put an interactive child inside an
    // option. A pointer picks it here; the keyboard picks it through the
    // combobox (aria-activedescendant + Enter).
    <li
      role="option"
      id={id}
      aria-selected={active}
      onClick={onActivate}
      onMouseEnter={onHover}
      className={
        "flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left motion-safe:transition motion-safe:duration-bcc-fast " +
        // The keyboard-active option: the fill alone was 1.15:1 against the
        // other rows, so a 3px --bcc-accent-indicator bar marks it (>= 3:1 on
        // the fill in both themes and accents, as the nav's active bar).
        (active
          ? "bg-bcc-surface-active shadow-[inset_3px_0_0_var(--bcc-accent-indicator)]"
          : "bg-bcc-surface-raised hover:bg-bcc-surface-hover")
      }
    >
      <span className="flex flex-col gap-0.5 overflow-hidden">
        <span className="truncate font-serif text-[15px] font-semibold leading-snug text-bcc-text">{item.name}</span>
        <span className="bcc-mono truncate text-[10px] text-bcc-text-secondary">
          {/* Communities use the /slug idiom (a group has no
              @-handle); members + pages keep @handle. */}
          {item.card_kind.toUpperCase()} ·{" "}
          {item.card_kind === "community" ? `/${item.handle}` : `@${item.handle}`}
        </span>
      </span>

      {/* Right-hand cluster: claim-verified checkmark (§ verified-wins,
          server-resolved boolean) beside the tier chip. Either may
          render without the other. */}
      <span className="flex shrink-0 items-center gap-1.5">
        {item.is_claim_verified && <VerifiedBadge />}
        {item.reputation_tier_label !== null && item.reputation_tier !== null && (
          <span
            className="bcc-mono shrink-0 rounded-full px-2 py-0.5 text-[9px] tracking-[0.18em]"
            style={{
              color: `var(--tier-${item.reputation_tier})`,
              background: "var(--bcc-surface-hover)",
              border: "1px solid var(--bcc-border)",
            }}
          >
            {item.reputation_tier_label.toUpperCase()}
          </span>
        )}
      </span>
    </li>
  );
}
