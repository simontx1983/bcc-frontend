/**
 * What a repost adds to a post card:
 *
 *   - RepostedByLine: "@x reposted", above the original on a plain repost's
 *     card;
 *   - RepostedOriginal: the original inside a quote, read-only, or a line in
 *     its place when this viewer can't read it. The quote's own words stay.
 *
 * The card's click-to-open handler passes over links, so each link here goes
 * where it says.
 */

import type { Route } from "next";
import Link from "next/link";

import { RepostIcon } from "@/components/feed/actionIcons";
import { POST_KIND_LABELS, postPreviewText, readString } from "@/components/feed/postBody";
import { PostThumb } from "@/components/feed/PostThumb";
import { reviewGradeTone } from "@/components/feed/review-grade-tones";
import { formatRelativeTime } from "@/lib/format";
import type { FeedItem } from "@/lib/api/types";

function authorName(item: FeedItem): string {
  const { display_name: name, handle } = item.author;
  return name !== undefined && name !== "" ? name : `@${handle}`;
}

/** `repost` is the reposter's own item: its author, and the link to them. */
export function RepostedByLine({ repost }: { repost: FeedItem }) {
  return (
    <p
      data-testid="reposted-by"
      className="bcc-mono flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--bcc-text-secondary)]"
    >
      <RepostIcon size={13} className="shrink-0" />
      <span className="min-w-0 truncate">
        <Link href={repost.links.author as Route} className="text-[var(--bcc-text)] hover:underline">
          {authorName(repost)}
        </Link>{" "}
        reposted
      </span>
    </p>
  );
}

/** The original of a quote, the line in its place, or nothing when it is no repost. */
export function RepostedOriginal({ item }: { item: FeedItem }) {
  if (item.repost_of != null) return <OriginalPreview original={item.repost_of} />;
  if (item.repost_of_unavailable !== true) return null;
  return (
    <p
      data-testid="repost-original-unavailable"
      className="bcc-mono rounded-bcc-md border border-dashed border-[var(--bcc-border)] p-3 text-[11px] text-[var(--bcc-text-secondary)]"
    >
      The original post isn&apos;t available.
    </p>
  );
}

/** What a reviewed page got, in words: "Solid on Anvil Nodes". */
function reviewLine(item: FeedItem): string {
  if (item.post_kind !== "review") return "";
  const grade = reviewGradeTone(readString(item.body, "grade") ?? "")?.label;
  const page = readString(item.body, "page_name");
  return [grade, page !== null ? `on ${page}` : undefined].filter((part) => part !== undefined).join(" ");
}

/** One link to the original. Plain text only: a mention's link can't sit in it. */
function OriginalPreview({ original }: { original: FeedItem }) {
  const title = original.post_kind === "blog_excerpt" ? readString(original.body, "title") : null;
  const words = postPreviewText(original);
  const kind = POST_KIND_LABELS[original.post_kind] ?? original.post_kind.toUpperCase();
  const when = formatRelativeTime(original.posted_at);
  const review = reviewLine(original);
  const details = [when, kind === "POSTED" ? "" : kind, review].filter((part) => part !== "");

  return (
    <div className="rounded-bcc-md border border-[var(--bcc-border)]">
      <Link
        href={original.links.self as Route}
        data-testid="reposted-post-preview"
        className="block min-w-0 rounded-bcc-md p-3 transition-colors hover:bg-[var(--bcc-surface-active)]"
      >
        <span className="sr-only">Original post: </span>
        <span className="bcc-mono block break-words text-[11px] text-[var(--bcc-text-secondary)]">
          <span className="text-[var(--bcc-text)]">{authorName(original)}</span>
          {details.map((part) => (
            <span key={part}> · {part}</span>
          ))}
        </span>
        {title !== null && (
          <span className="bcc-stencil mt-1 block break-words text-[15px] leading-tight text-[var(--bcc-text)]">
            {title}
          </span>
        )}
        {words !== "" && (
          <span className="mt-1 line-clamp-4 whitespace-pre-line break-words font-serif text-[14px] leading-normal text-[var(--bcc-text)]">
            {words}
          </span>
        )}
        <PostThumb
          item={original}
          alt={readString(original.body, "alt") ?? ""}
          width={560}
          className="mt-2 h-40 rounded-bcc-md"
        />
        {title === null && words === "" && (
          <span className="bcc-mono mt-1 block text-[11px] text-[var(--bcc-text-secondary)]">
            VIEW ORIGINAL POST <span aria-hidden="true">→</span>
          </span>
        )}
      </Link>
    </div>
  );
}
