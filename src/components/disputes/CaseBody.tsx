/**
 * CaseBody: the text of a dispute. The downvote, the page owner's reason and
 * their link. It never says who gave the downvote.
 */

import { pictureLinkOf, safeUrlTransform } from "@/components/blog/markdown/url-allowlist";
import type { DisputeCase } from "@/lib/api/types";

/** `downvote` is missing in the list a member filed, which doesn't hold its text. */
export type CaseText = Omit<DisputeCase, "downvote"> & { downvote?: DisputeCase["downvote"] };

/** `own`: read from the viewer's own list, so the reason is theirs. */
export function CaseBody({ text, own = false }: { text: CaseText; own?: boolean }) {
  const { downvote, reason, evidence_url } = text;
  return (
    <div className="flex flex-col gap-8">
      {downvote !== undefined && (
        <section>
          <SectionLabel>THE DOWNVOTE</SectionLabel>
          {downvote === null ? (
            <Plain>This downvote is no longer there.</Plain>
          ) : downvote.text === null || downvote.text.trim() === "" ? (
            <Plain>No reason was written.</Plain>
          ) : (
            <Quote>{downvote.text}</Quote>
          )}
        </section>
      )}

      <section>
        <SectionLabel>
          {own
            ? "YOUR REASON"
            : text.page.kind === "member"
              ? "WHY THIS MEMBER DISPUTES IT"
              : "WHY THE PAGE OWNER DISPUTES IT"}
        </SectionLabel>
        <Quote>{reason}</Quote>
      </section>

      <section>
        <SectionLabel>EVIDENCE</SectionLabel>
        {evidence_url === null ? <Plain>No link was added.</Plain> : <Evidence url={evidence_url} />}
      </section>
    </div>
  );
}

/**
 * The other website a link opens, as the browser reads the address. Null for
 * a page on BCC and for an email address.
 */
function otherSite(url: string): string | null {
  const host = pictureLinkOf(url)?.host ?? "";
  return host === "" || host === window.location.hostname ? null : host;
}

/**
 * The scheme allowlist shared with blog markdown (http, https, mailto, or a
 * relative URL). Anything else is shown as text, never as a link.
 */
function Evidence({ url }: { url: string }) {
  const href = safeUrlTransform(url);
  if (href === "") {
    return <p className="mt-3 break-all font-serif text-bcc-text-secondary">{url}</p>;
  }
  const site = otherSite(href);
  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        className="mt-3 inline-block break-all font-serif text-bcc-accent-text underline underline-offset-2 hover:text-bcc-text-safety"
      >
        {url}
      </a>
      {site !== null && (
        <p className="mt-1 break-words font-serif text-sm text-bcc-text-secondary">This opens {site}.</p>
      )}
    </>
  );
}

function SectionLabel({ children }: { children: string }) {
  return <h2 className="bcc-mono font-normal text-bcc-text-safety">{children}</h2>;
}

function Plain({ children }: { children: string }) {
  return <p className="mt-3 font-serif text-bcc-text-secondary">{children}</p>;
}

function Quote({ children }: { children: string }) {
  return (
    <blockquote className="mt-3 whitespace-pre-line break-words border-l-[3px] border-safety pl-4 font-serif text-lg italic leading-relaxed text-bcc-text">
      &ldquo;{children}&rdquo;
    </blockquote>
  );
}
