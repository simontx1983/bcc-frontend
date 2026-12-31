"use client";

/**
 * BlogMarkdownRenderer — shared §D6 markdown rendering pipeline.
 *
 * Mounted in three places:
 *   1. Composer preview (`<BodyEditor>`) — renders the author's
 *      in-progress draft as they type.
 *   2. Post-view (`<UserBlogList>`) — renders the final body on the
 *      Articles tab.
 *   3. A validator page's announcement (`<AnnouncementDetailView>`).
 *
 * Single source of truth so the preview cannot drift from the
 * published render. Wraps `react-markdown` with:
 *
 *   - remark-gfm for tables / strikethrough / autolinks / footnotes
 *   - the three crypto-aware remark plugins (mentions, entity refs,
 *     auto-links)
 *   - a module-level Shiki singleton for syntax-highlighted code blocks,
 *     applied in the `pre` override rather than as a rehype plugin (see
 *     the note above the component for why a plugin cannot work here)
 *   - `disallowedElements` + `unwrapDisallowed` for XSS safety (no
 *     `<script>`, `<iframe>`, `<object>`, `<embed>`, `<style>`; no
 *     `rehype-raw`, so HTML in markdown is escaped, not rendered)
 *   - an explicit `urlTransform` scheme allowlist (audit F4) so link/image
 *     URL safety is intentional, not an implicit reliance on the default
 *
 * The renderer overrides anchor (`a`) rendering: internal links
 * (starting with `/`) use Next.js `<Link>` for client-side nav;
 * external links open in a new tab with `rel="noopener noreferrer"`
 * + a subtle external-link chip styling. A link within the text (`#…`, a
 * footnote's mark and its way back) stays in the same tab. Each text has its
 * own addresses for them, because the Articles tab shows several texts on
 * one page.
 *
 * It overrides pictures (`img`) too: only a picture uploaded to BCC loads.
 * Any other address becomes a link, so reading never sends a browser to a
 * site the author picked ({@link MarkdownPicture}).
 *
 * In a member's article (`memberArticle`) external links also carry
 * {@link MEMBER_LINK_REL}, and the text gets {@link ARTICLE_TEXT}.
 *
 * §3.3.12 invariant: mentions[] offsets reference RAW stored content.
 * The remarkBccMentions plugin renders `@handle` as a plain
 * `/u/{handle}` Link without cross-checking the mentions array — that
 * cross-check is a V1.5 polish step (would let us swap in canonical
 * display names from the resolved overlay).
 */

import Link from "next/link";
import type { Route } from "next";
import {
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { Mention } from "@/lib/api/types";
import { wpUploadHref } from "@/lib/media";
import { getShiki, highlightCode, shikiReady } from "@/lib/shiki";

import { bccRemarkPlugins } from "./plugins";
import { internalPathOf, pictureLinkOf, safeUrlTransform } from "./url-allowlist";

// Syntax highlighting — path (b) from the old V1 note, now shipped:
// Shiki's grammar loader is async and react-markdown 10.x calls the
// unified pipeline via `runSync` (a Shiki rehype plugin would throw
// "runSync finished async"), so instead of a rehype plugin we warm a
// module-level Shiki singleton (src/lib/shiki.ts — the warm-up kicks
// off when this module is imported with the blog chunk) and highlight
// synchronously in the `pre` component override below. Before the
// warm-up resolves, fenced blocks render via react-markdown's default
// unstyled `<pre><code>` chrome and re-render highlighted once ready.

/**
 * Narrow react-markdown's `pre` children to the fenced-code `<code>`
 * element it emits (`<pre><code class="language-x">…`). Inline code
 * never sits inside a `pre`, so this only matches fenced blocks.
 */
function isFencedCode(
  node: ReactNode
): node is ReactElement<{ className?: string; children?: ReactNode }> {
  return isValidElement(node) && node.type === "code";
}

interface BlogMarkdownRendererProps {
  body: string;
  /** The text is a member's article: pass it wherever one is shown. */
  memberArticle?: boolean;
  /**
   * §3.3.12 overlay. Reserved for V1.5 mention-resolution polish;
   * V1 renderer accepts the prop but doesn't yet use it.
   */
  mentions?: Mention[];
}

const DISALLOWED_ELEMENTS = [
  "script",
  "iframe",
  "object",
  "embed",
  "style",
] as const;

/**
 * What a link a member wrote tells the browser and search engines: `ugc`
 * and `nofollow` say the site doesn't vouch for it, `noopener noreferrer`
 * keep the new tab apart from this one.
 */
const MEMBER_LINK_REL = "ugc nofollow noopener noreferrer";
const PLAIN_LINK_REL = "noopener noreferrer";

const LINK_CLASS = "text-bcc-text-safety underline-offset-2 hover:underline";

/**
 * An article's text. The CSS reset takes the space between paragraphs, the
 * size of headings and the bullets of lists away, so they are given back
 * here. Wide things (code, tables) scroll in their own box, never the page.
 */
const ARTICLE_TEXT = [
  "break-words leading-relaxed [&>:first-child]:mt-0 [&>:last-child]:mb-0",
  "[&_p]:my-4",
  "[&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:leading-tight",
  "[&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:leading-tight",
  "[&_h4]:mb-2 [&_h4]:mt-6 [&_h4]:font-bold",
  "[&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1",
  "[&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-bcc-border-strong [&_blockquote]:pl-4 [&_blockquote]:text-bcc-text-secondary",
  "[&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-bcc-md [&_pre]:border [&_pre]:border-bcc-border [&_pre]:p-3 [&_code]:font-mono [&_code]:text-sm",
  "[&_table]:my-4 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-bcc-border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-bcc-border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left",
  "[&_hr]:my-6 [&_hr]:border-bcc-border",
  // A footnote reached from its mark stops below the fixed site header.
  "[&_.footnotes_li]:scroll-mt-24",
].join(" ");

/** True inside a link's own content, where another link can't be drawn. */
const InsideLink = createContext(false);

/**
 * A picture in the text. A BCC upload loads. Any other address is a link
 * with the picture's description as its words, or the site's name when it
 * has none. Inside a link (`[![alt](src)](href)`) it is the words alone:
 * a link can't hold another link.
 */
function MarkdownPicture({
  src,
  alt,
  title,
  linkRel,
}: {
  src?: unknown;
  alt?: string | undefined;
  title?: string | undefined;
  linkRel: string;
}) {
  const insideLink = useContext(InsideLink);
  const address = typeof src === "string" ? src : "";
  const titleProp = title !== undefined ? { title } : {};

  const upload = wpUploadHref(address);
  if (upload !== null) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a member's upload: its size isn't known here, which next/image needs
      <img src={upload} alt={alt ?? ""} loading="lazy" decoding="async" className="my-4 h-auto max-w-full" {...titleProp} />
    );
  }

  const link = pictureLinkOf(address);
  const description = (alt ?? "").trim();
  const words = description !== "" ? description : link !== null && link.host !== "" ? link.host : "Picture";
  if (link === null || insideLink) return <>{words}</>;
  return (
    <a href={link.href} target="_blank" rel={linkRel} className={LINK_CLASS} {...titleProp}>
      {words}
    </a>
  );
}

export function BlogMarkdownRenderer({
  body,
  memberArticle = false,
}: BlogMarkdownRendererProps) {
  const linkRel = memberArticle ? MEMBER_LINK_REL : PLAIN_LINK_REL;
  // `user-content-` keeps an id from the text apart from the page's own.
  const idPrefix = `user-content-${useId()}-`;

  // Shiki warm-up tracker — seeds from the singleton (already-warm on
  // every render after the first post), otherwise re-renders once the
  // module-level warm-up promise lands. `shikiReady` resolves null on
  // load failure, in which case we just stay on the unstyled fallback.
  const [shiki, setShiki] = useState(getShiki());
  useEffect(() => {
    if (shiki !== null) return;
    let cancelled = false;
    void shikiReady.then((h) => {
      if (!cancelled && h !== null) setShiki(h);
    });
    return () => {
      cancelled = true;
    };
  }, [shiki]);

  return (
    <div className={memberArticle ? `bcc-blog-prose ${ARTICLE_TEXT}` : "bcc-blog-prose"}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, ...bccRemarkPlugins]}
        remarkRehypeOptions={{ clobberPrefix: idPrefix }}
        disallowedElements={[...DISALLOWED_ELEMENTS]}
        unwrapDisallowed
        urlTransform={safeUrlTransform}
        components={{
          pre: ({ children }) => {
            // Fenced code → sync Shiki highlight on the warmed
            // singleton. Anything that doesn't match (no language tag,
            // highlighter not warm yet, non-string children) falls
            // through to the plain <pre>.
            if (shiki !== null && isFencedCode(children)) {
              const match = /language-([\w+#-]+)/.exec(
                children.props.className ?? ""
              );
              const raw = children.props.children;
              if (match?.[1] !== undefined && typeof raw === "string") {
                const html = highlightCode(raw.replace(/\n$/, ""), match[1]);
                if (html !== null) {
                  return (
                    // XSS posture unchanged: Shiki escapes all code
                    // content before emitting markup, so the only HTML
                    // injected here is Shiki's own pre/span scaffolding
                    // (same guarantee that lets us keep rehype-raw out).
                    <div dangerouslySetInnerHTML={{ __html: html }} />
                  );
                }
              }
            }
            return <pre>{children}</pre>;
          },
          a: ({
            href,
            children,
            title,
            id,
            "aria-label": ariaLabel,
            "aria-describedby": ariaDescribedBy,
          }) => {
            const url = href ?? "";

            // A footnote's mark and its way back point at each other's `id`.
            if (url.startsWith("#")) {
              return (
                <a
                  href={url}
                  id={id}
                  aria-label={ariaLabel}
                  aria-describedby={ariaDescribedBy === undefined ? undefined : `${idPrefix}${ariaDescribedBy}`}
                  className={`${LINK_CLASS} scroll-mt-24`}
                  {...(title !== undefined ? { title } : {})}
                >
                  <InsideLink.Provider value>{children}</InsideLink.Provider>
                </a>
              );
            }

            // The RESOLVED same-site path (or null): render what was checked,
            // never the raw string, which a browser may resolve off-site.
            const internalPath = internalPathOf(url);

            if (internalPath !== null) {
              return (
                <Link
                  href={internalPath as Route}
                  className={LINK_CLASS}
                  {...(title !== undefined ? { title } : {})}
                >
                  <InsideLink.Provider value>{children}</InsideLink.Provider>
                </Link>
              );
            }

            return (
              <a
                href={url}
                target="_blank"
                rel={linkRel}
                className={LINK_CLASS}
                {...(title !== undefined ? { title } : {})}
              >
                <InsideLink.Provider value>{children}</InsideLink.Provider>
              </a>
            );
          },
          // The hidden "Footnotes" heading is the only one with an `id`, and
          // the library gives it the same one in every text.
          h2: ({ id, className, children }) => (
            <h2 id={id === undefined ? undefined : `${idPrefix}${id}`} className={className}>
              {children}
            </h2>
          ),
          img: ({ src, alt, title }) => <MarkdownPicture src={src} alt={alt} title={title} linkRel={linkRel} />,
          // The page's one <h1> is the article's title.
          ...(memberArticle ? { h1: ({ children }) => <h2>{children}</h2> } : {}),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
