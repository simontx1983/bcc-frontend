/**
 * ArticleEndnotes — what closes a full article: its sources, then the
 * author's disclosure. Shared by a member's article list and the article's
 * own page, so the two cannot drift.
 */

import { readArticleDisclosure, readArticleSources } from "@/lib/blog/article-body";

export function ArticleEndnotes({ body }: { body: Record<string, unknown> }) {
  const sources = readArticleSources(body);
  return (
    <>
      {sources.length > 0 && (
        <section
          aria-label="Sources"
          className="border-t border-dashed border-bcc-border pt-3"
        >
          <p className="bcc-mono mb-2 text-[10px] tracking-[0.18em] text-bcc-text-secondary">
            SOURCES
          </p>
          <ol className="flex flex-col gap-1 text-[12px] text-bcc-text-secondary">
            {sources.map((src, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="bcc-mono shrink-0 tabular-nums text-bcc-text-secondary/70">
                  {idx + 1}.
                </span>
                <SourceEntry value={src} />
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="border-t border-dashed border-bcc-border pt-3">
        <DisclosureFooter disclosure={readArticleDisclosure(body)} />
      </footer>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// DisclosureFooter — fixed footer aside per §D6 trust posture.
// Empty disclosure renders "NO DISCLOSURES" — explicit silence is
// itself information.
// ─────────────────────────────────────────────────────────────────────

function DisclosureFooter({ disclosure }: { disclosure: { tickers: string[]; note: string } | null }) {
  if (
    disclosure === null ||
    (disclosure.tickers.length === 0 && disclosure.note.trim() === "")
  ) {
    return (
      <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
        NO DISCLOSURES
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
        DISCLOSURE
      </p>
      {disclosure.tickers.length > 0 && (
        <p className="bcc-mono text-[11px] text-bcc-text">
          {disclosure.tickers.join(" · ")}
        </p>
      )}
      {disclosure.note.trim() !== "" && (
        <p className="font-serif text-sm text-bcc-text">{disclosure.note}</p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// SourceEntry — renders a single source string. URLs become external
// links; everything else renders as plain text. We only auto-link
// http(s) so an author can't smuggle javascript: or data: URIs
// through the citation slot.
// ─────────────────────────────────────────────────────────────────────

function SourceEntry({ value }: { value: string }) {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return (
      <a
        href={trimmed}
        target="_blank"
        rel="ugc nofollow noopener noreferrer"
        className="min-w-0 break-all text-bcc-accent-text hover:underline underline-offset-2"
      >
        {trimmed}
      </a>
    );
  }
  return <span className="min-w-0 break-words">{trimmed}</span>;
}
