/**
 * The site's default share image: the branded card a pasted link shows for
 * any page without its own (the home page, the directories, sign-in). Pages
 * with a subject (a validator, member, community or post) keep their own
 * opengraph-image route, which overrides this one. No fetch: fixed copy.
 */

import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  loadBrandFonts,
  renderGenericCard,
} from "@/lib/og/card-image";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "Blue Collar Crypto: the Floor";

export default async function OpenGraphImage() {
  return renderGenericCard(await loadBrandFonts());
}
