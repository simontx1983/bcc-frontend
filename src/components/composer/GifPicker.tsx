"use client";

/**
 * GifPicker — inline expansion below the composer textarea for
 * picking a Giphy GIF. Per Phillip's UX call (Phase 1c), the picker
 * is "temporary expressive enhancement," NOT a media-browser. So:
 *
 *   - constrained max-height with internal scroll (~280px)
 *   - lightweight visual weight — no card chrome, sits in the dark
 *     composer surface
 *   - search input at top, trending-by-default below
 *   - "Powered by Giphy" attribution footer (Giphy TOS requirement)
 *   - selection instantly fires onSelect + the consumer should
 *     close the picker and return focus to the textarea
 *
 * The picker fetches via the configured Giphy API key (resolved via
 * useGiphyIntegration), debounces typing, and shows trending when
 * the query is empty. Loading + error states render inline so the
 * picker never blocks the rest of the composer.
 *
 * Per §A2 the picker reads the integration config from the server;
 * it never embeds an API key in the bundle.
 */

import { useRef, useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useGiphySearch } from "@/hooks/useGiphySearch";
import type { GiphyIntegrationConfig, GiphySearchResult } from "@/lib/api/types";
import { enterSendsNothing } from "@/lib/dom/enter-sends-nothing";

export interface GifPickerProps {
  config: GiphyIntegrationConfig;
  onSelect: (gif: GiphySearchResult) => void;
  onClose: () => void;
}

export function GifPicker({ config, onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const regionRef = useRef<HTMLDivElement>(null);
  const search = useGiphySearch({ query, config, enabled: true });

  const items = search.data ?? [];
  const isEmpty = !search.isLoading && !search.isError && items.length === 0;

  const retry = () => {
    // The button goes while the search runs; the picker keeps the focus.
    regionRef.current?.focus();
    void search.refetch();
  };

  return (
    <div
      ref={regionRef}
      tabIndex={-1}
      role="region"
      aria-label="GIF picker"
      className="flex flex-col gap-2 rounded-bcc-lg border border-bcc-border bg-bcc-surface-raised px-3 py-3"
    >
      <header className="flex items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={enterSendsNothing}
          placeholder="Search GIFs…"
          aria-label="Search GIFs"
          className="bcc-mono flex-1 rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-1.5 text-[12px] text-bcc-text placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:outline-none focus:ring-1 focus:ring-bcc-accent"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close GIF picker"
          className={`${HIT_AREA_44} bcc-mono shrink-0 px-2 text-[10px] tracking-[0.24em] text-bcc-text-secondary hover:text-bcc-text`}
        >
          CLOSE
        </button>
      </header>

      {/* Constrained height + internal scroll keeps the picker from
          dominating the composer. ~280px gives room for ~3 rows of
          GIFs at typical preview aspect ratio without taking over
          the page. */}
      <div className="max-h-[60vh] overflow-y-auto sm:max-h-[280px]">
        {search.isLoading && (
          <p className="bcc-mono py-6 text-center text-[11px] text-bcc-text-secondary">
            Loading GIFs…
          </p>
        )}
        {search.isError && (
          <LoadFailure message="Couldn't load GIFs. Try again." onRetry={retry} />
        )}
        {isEmpty && (
          <p className="bcc-mono py-6 text-center text-[11px] text-bcc-text-secondary">
            No GIFs match &ldquo;{query}&rdquo;.
          </p>
        )}
        {items.length > 0 && (
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {items.map((gif) => (
              <li key={gif.id}>
                <button
                  type="button"
                  onClick={() => onSelect(gif)}
                  // Inset focus ring (UI audit B-15): the grid scrolls,
                  // so the global ring's offset is clipped at its edges.
                  // No room for the page's bars either: it would cut a tall GIF off.
                  className="block w-full scroll-my-0 overflow-hidden rounded-bcc-md border border-bcc-border bg-ink/40 transition hover:border-bcc-accent focus:border-bcc-accent focus-visible:outline-offset-[-2px]"
                  aria-label={gif.title !== "" ? gif.title : "Select GIF"}
                  title={gif.title}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={gif.preview_url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Giphy attribution lives only inside the picker. The
          rendered card stays clean (no per-post attribution clutter
          per Phase 1c product call). */}
      <footer className="flex items-center justify-end">
        <span className="bcc-mono text-[9px] tracking-[0.18em] text-bcc-text-secondary">
          POWERED BY GIPHY
        </span>
      </footer>
    </div>
  );
}
