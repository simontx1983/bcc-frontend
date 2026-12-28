/**
 * One read behind a page and its title. generateMetadata and the page body
 * both need the same answer; without this each asked the server, so every
 * signed-in visit read the page's subject twice.
 *
 * `cache()` shares the answer inside ONE request and never between two
 * visitors. Between visitors only the guest copy is shared, and that read
 * never carries a token: a signed-in answer is always read fresh and never
 * stored (`bccFetch`).
 *
 * ⛔ The title is what a GUEST may know, also for a member who may see more.
 * A signed-in answer is used for it only when that answer itself proves what
 * guests see (`guestView`). In every other case, and when the member's read
 * failed, the title comes from the guest read, as it always did.
 */

import { getServerSession, type Session } from "next-auth";
import { cache } from "react";

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { tokenFromSession } from "@/lib/api/client";
import { authOptions } from "@/lib/auth";

type Read<T> = (
  slug: string,
  token: string | null,
  options: { revalidate: number } | undefined,
) => Promise<T>;

export interface PageAnswer<T> {
  value: T;
  session: Session | null;
  /** Null when the read was the guests' own. */
  token: string | null;
  /** When the read started. */
  readAt: number;
}

export interface PageRead<T> {
  /** The page's own answer: the member's when signed in, else the guests'. Throws what the read threw. */
  forPage: (slug: string) => Promise<PageAnswer<T>>;
  /** What a guest may know, for the title and description. Throws what the guest read threw. */
  forTitle: (slug: string) => Promise<T>;
}

/**
 * @param guestView What guests see, out of a signed-in member's answer; null
 *   when the answer doesn't prove it. Must fail closed: null for any value it
 *   has no reading of. Without it the title always takes the guest read, so a
 *   new kind of page is safe before anybody has thought about it.
 */
export function pageRead<T>(read: Read<T>, guestView: (own: T) => T | null = () => null): PageRead<T> {
  const guestCopy = (slug: string) => read(slug, null, { revalidate: ANON_SSR_REVALIDATE_SECONDS });

  // A failure is an answer too: the title must know whose read it was.
  const readOnce = cache(async (slug: string) => {
    const session = await getServerSession(authOptions);
    const token = tokenFromSession(session);
    const readAt = Date.now();
    try {
      const value = await (token === null ? guestCopy(slug) : read(slug, token, undefined));
      return { ok: true as const, answer: { value, session, token, readAt } };
    } catch (error) {
      return { ok: false as const, error, token };
    }
  });

  async function forPage(slug: string): Promise<PageAnswer<T>> {
    const own = await readOnce(slug);
    if (!own.ok) throw own.error;
    return own.answer;
  }

  async function forTitle(slug: string): Promise<T> {
    const own = await readOnce(slug);
    if (own.ok) {
      const { value, token } = own.answer;
      return token === null ? value : (guestView(value) ?? guestCopy(slug));
    }
    if (own.token === null) throw own.error;
    return guestCopy(slug);
  }

  return { forPage, forTitle };
}
