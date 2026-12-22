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
 * + a subtle external-link chip styling.
 *
 * A member's article (`memberArticle`) gets two more rules. Its external
 * links carry {@link MEMBER_LINK_REL}. And only a picture uploaded to BCC
 * loads: any other address becomes a link, so opening an article never
 * sends a reader's browser to a site the author picked
 * ({@link MarkdownPicture}). An announcement keeps the plain rules.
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

const LINK_CLASS = "text-bcc-text-safety underline-offset-2 hover:underline";

/** True inside a link's own content, where another link can't be drawn. */
const InsideLink = createContext(false);

/**
 * A picture in the text. A BCC upload loads. Any other address is a link
 * with the picture's description as its words, or the site's name when it
 * has none. Inside a link (`[![alt](src)](href)`) it is the words alone:
 * a link can't hold another link.
 */
function MarkdownPicture({ src, alt, title }: { src?: unknown; alt?: string | undefined; title?: string | undefined }) {
  const insideLink = useContext(InsideLink);
  const address = typeof src === "string" ? src : "";
  const titleProp = title !== undefined ? { title } : {};

  const upload = wpUploadHref(address);
  if (upload !== null) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a member's upload: its size isn't known here, which next/image needs
      <img src={upload} alt={alt ?? ""} loading="lazy" decoding="async" className="h-auto max-w-full" {...titleProp} />
    );
  }

  const link = pictureLinkOf(address);
  const description = (alt ?? "").trim();
  const words = description !== "" ? description : link !== null && link.host !== "" ? link.host : "Picture";
  if (link === null || insideLink) return <>{words}</>;
  return (
    <a href={link.href} target="_blank" rel={MEMBER_LINK_REL} className={LINK_CLASS} {...titleProp}>
      {words}
    </a>
  );
}

export function BlogMarkdownRenderer({
  body,
  memberArticle = false,
}: BlogMarkdownRendererProps) {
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
    <div className="bcc-blog-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, ...bccRemarkPlugins]}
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
          a: ({ href, children, title }) => {
            const url = href ?? "";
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
                rel={memberArticle ? MEMBER_LINK_REL : "noopener noreferrer"}
                className={LINK_CLASS}
                {...(title !== undefined ? { title } : {})}
              >
                <InsideLink.Provider value>{children}</InsideLink.Provider>
              </a>
            );
          },
          ...(memberArticle
            ? { img: ({ src, alt, title }) => <MarkdownPicture src={src} alt={alt} title={title} /> }
            : {}),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
