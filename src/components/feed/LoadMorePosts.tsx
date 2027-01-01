"use client";

/**
 * LoadMorePosts — the end of a list of posts: "Load more", the failed page
 * with its Retry, or the line that says the list is over.
 *
 * More posts come only when somebody presses the button; no list loads on
 * by itself when its end comes into view.
 *
 *   - The button stays where it is and keeps the keyboard focus while the
 *     page loads: `aria-disabled` + `aria-busy`, not `disabled` (the browser
 *     blurs a focused control that turns disabled), and a constant name.
 *   - When the pressed button goes away (the last page, a failed page), the
 *     focus goes to what stands in its place. Only when it was on the
 *     button, and it never scrolls.
 *   - A screen reader hears how many posts came.
 *
 * Shared by Home, tags, a group's posts, a page's posts, a member's wall and
 * the posts from others on a profile.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";

import { buttonRoleClass } from "@/components/ui/button-roles";
import { Spinner } from "@/components/ui/Spinner";

interface LoadMorePostsProps {
  /** Every page so far. What comes after the press is counted from these. */
  pages: readonly { items: readonly unknown[] }[];
  /** The list on screen, when one mounted parent shows several, one per tab. */
  listKey?: string;
  /** There are more posts, and this viewer may ask for them. */
  canLoadMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  /**
   * The further page failed: its message and Retry. The button is withdrawn
   * then, so it can't go past the page that failed.
   */
  failure: ReactNode;
  /** "End of the feed." Null while the server hasn't said that the list is over. */
  end: string | null;
}

export function LoadMorePosts({
  pages,
  listKey = "",
  canLoadMore,
  isLoadingMore,
  onLoadMore,
  failure,
  end,
}: LoadMorePostsProps) {
  const failed = failure !== null;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLParagraphElement | null>(null);

  // ── What came after the press ────────────────────────────────────────
  const pressed = useRef<{ listKey: string; pages: number } | null>(null);
  const [came, setCame] = useState<{ listKey: string; pages: number; posts: number } | null>(null);
  useEffect(() => {
    const before = pressed.current;
    if (before === null) return;
    if (before.listKey !== listKey) {
      pressed.current = null;
      return;
    }
    if (pages.length <= before.pages) return;
    pressed.current = null;
    const posts = pages.slice(before.pages).reduce((sum, page) => sum + page.items.length, 0);
    setCame({ listKey, pages: pages.length, posts });
  }, [pages, listKey]);

  // Another tab: gone for good, or coming back would read it out again.
  useEffect(() => () => setCame(null), [listKey]);

  // ── The keyboard's place ─────────────────────────────────────────────
  // The pressed control, while the focus is on it or on what took its place.
  const held = useRef<Element | null>(null);
  useEffect(() => {
    if (held.current === null || document.activeElement === held.current) return;
    // Still there, or the focus is elsewhere: the reader has left it.
    const gone = !held.current.isConnected && document.activeElement === document.body;
    const next = gone ? (boxRef.current?.querySelector("button") ?? endRef.current) : null;
    held.current = next;
    next?.focus({ preventScroll: true });
  });

  return (
    <div
      ref={boxRef}
      className="flex flex-col"
      // Noted at the press, for the button and for Retry: afterwards the
      // pressed one may be gone, and the focus with it.
      onClickCapture={() => {
        const at = document.activeElement;
        held.current = boxRef.current?.contains(at) === true ? at : null;
      }}
    >
      {failure}
      {!failed && canLoadMore && (
        <div className="mx-auto mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (isLoadingMore) return;
              pressed.current = { listKey, pages: pages.length };
              onLoadMore();
            }}
            aria-disabled={isLoadingMore}
            aria-busy={isLoadingMore}
            className={buttonRoleClass("quiet", isLoadingMore)}
          >
            Load more
          </button>
          {isLoadingMore && (
            <span className="text-[var(--bcc-accent-text)]">
              <Spinner size={18} />
            </span>
          )}
        </div>
      )}
      {!failed && end !== null && (
        <p ref={endRef} tabIndex={-1} className="bcc-mono mt-4 text-center text-bcc-text-secondary">
          {end}
        </p>
      )}
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {came !== null && came.listKey === listKey && <span key={came.pages}>{cameText(came.posts)}</span>}
      </p>
    </div>
  );
}

/** A page can be empty for this viewer although more exist. */
function cameText(posts: number): string {
  if (posts === 0) return "No more posts to show so far.";
  return posts === 1 ? "1 more post loaded." : `${posts} more posts loaded.`;
}
