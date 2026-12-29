"use client";

/**
 * CommentGifPicker — themed GIF picker for the comment composer.
 *
 * Functionally identical to the post composer's `GifPicker` (search +
 * trending-by-default, debounced, Giphy attribution), but painted in the
 * `--bcc-*` day/night chrome tokens instead of the cardstock/ink palette:
 * the comment drawer is page chrome (§ design system) and must flip with
 * light/dark, whereas the post composer sits on a fixed dark cardstock
 * surface. Reuses the same `useGiphySearch` hook + `GiphySearchResult`
 * shape, so it's presentation-only — no new data path.
 *
 * Per §A2 the picker reads its config from the server (via the caller's
 * `useGiphyIntegration`); it never embeds an API key in the bundle.
 */

import { useRef, useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useGiphySearch } from "@/hooks/useGiphySearch";
import type { GiphyIntegrationConfig, GiphySearchResult } from "@/lib/api/types";
import { enterSendsNothing } from "@/lib/dom/enter-sends-nothing";

export interface CommentGifPickerProps {
  config: GiphyIntegrationConfig;
  onSelect: (gif: GiphySearchResult) => void;
  onClose: () => void;
}

export function CommentGifPicker({ config, onSelect, onClose }: CommentGifPickerProps) {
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
      className="mt-2 flex flex-col gap-2 rounded-xl border border-[var(--bcc-border)] bg-[var(--bcc-surface)] px-3 py-3"
    >
      <header className="flex items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={enterSendsNothing}
          placeholder="Search GIFs…"
          aria-label="Search GIFs"
          className="bcc-mono flex-1 rounded-lg border border-[var(--bcc-border)] bg-transparent px-3 py-1.5 text-[12px] text-[var(--bcc-text)] placeholder:text-[var(--bcc-text-placeholder)] focus:border-[var(--bcc-accent)]"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close GIF picker"
          className={`${HIT_AREA_44} bcc-mono shrink-0 px-2 text-[10px] tracking-[0.24em] text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)]`}
        >
          CLOSE
        </button>
      </header>

      {/* Constrained height + internal scroll keeps the picker from
          dominating the drawer. ~240px gives ~3 rows at typical preview
          aspect ratio. */}
      <div className="max-h-[50vh] overflow-y-auto sm:max-h-[240px]">
        {search.isLoading && (
          <p className="bcc-mono py-6 text-center text-[11px] text-[var(--bcc-text-secondary)]">
            Loading GIFs…
          </p>
        )}
        {search.isError && (
          <LoadFailure message="Couldn't load GIFs. Try again." onRetry={retry} />
        )}
        {isEmpty && (
          <p className="bcc-mono py-6 text-center text-[11px] text-[var(--bcc-text-secondary)]">
            No GIFs match &ldquo;{query}&rdquo;.
          </p>
        )}
        {items.length > 0 && (
          <ul className="grid grid-cols-3 gap-1">
            {items.map((gif) => (
              <li key={gif.id}>
                <button
                  type="button"
                  onClick={() => onSelect(gif)}
                  // Inset focus ring (UI audit B-15): the grid scrolls,
                  // so the global ring's offset is clipped at its edges.
                  // No room for the page's bars either: it would cut a tall GIF off.
                  className="block w-full scroll-my-0 overflow-hidden rounded-lg border border-[var(--bcc-border)] transition hover:border-[var(--bcc-accent)] focus:border-[var(--bcc-accent)] focus-visible:outline-offset-[-2px]"
                  aria-label={gif.title !== "" ? gif.title : "Select GIF"}
                  title={gif.title}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote Giphy preview, no per-tenant remotePatterns allow-list */}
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

      {/* Giphy attribution (Giphy TOS) — lives inside the picker only. */}
      <footer className="flex items-center justify-end">
        <span className="bcc-mono text-[9px] tracking-[0.18em] text-[var(--bcc-text-secondary)]">
          POWERED BY GIPHY
        </span>
      </footer>
    </div>
  );
}
