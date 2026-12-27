/**
 * The logo of a chain Hall's network, by the Hall's ADDRESS. Never by its
 * chain: a validator's page, an NFT collection and a member's community have
 * a chain too, and none of them gets a network's logo. Callers ask for a Hall
 * only.
 *
 * The files are imported, not put in `public/`: Next.js then serves each under
 * a fixed name that browsers keep.
 */

import * as files from "./files";

const LOGOS: ReadonlyMap<string, string> = new Map(
  Object.entries(files).map(([name, file]) => [`${name}-hall`, file.src]),
);
const ADDRESSES: ReadonlySet<string> = new Set(LOGOS.values());

/** The logo for the Hall at this address, or null: it keeps its letters. */
export function hallLogo(slug: string): string | null {
  return LOGOS.get(slug) ?? null;
}

/** Whether this picture is one of our logo files. */
export function isHallLogo(url: string | null | undefined): boolean {
  return typeof url === "string" && ADDRESSES.has(url);
}
