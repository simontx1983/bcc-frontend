/**
 * The title and description of a member's pages, for a search result or a
 * pasted link (Phillip, 2026-12-16).
 *
 * A search engine can keep a line for weeks, so nothing here can be taken
 * back by the member in the meantime: no count of reviews or vouches, no
 * Hall, and no rank (a new member's page shows none).
 */

import { formatJoinDate, presentationTitle } from "@/lib/format";
import { metaDescription, oneLine, OWN_WORDS_MIN } from "@/lib/seo/meta-description";
import { SITE_NAME } from "@/lib/seo/page-metadata";
import type { MemberProfile } from "@/lib/api/types";

/** A bio shorter than this ("Watch.") says nothing quoted on its own. */
const QUOTABLE_BIO_MIN = 20;
const TITLE_MAX = 65;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** "NOV 2026" (formatJoinDate) as a sentence has it: "November 2026". Null for its dash. */
function inWords(joined: string): string | null {
  const [short = "", year] = joined.split(" ");
  const month = MONTHS.find((name) => name.slice(0, 3).toUpperCase() === short);
  return month === undefined || year === undefined ? null : `${month} ${year}`;
}

/** "Betty (@bettycook87)"; the name alone when the handle only repeats it. */
function nameWithHandle(member: MemberProfile): string {
  const name = presentationTitle(member);
  const repeats = name.toLowerCase() === member.handle.toLowerCase();
  return repeats || member.handle === "" || member.handle.includes("@") ? name : `${name} (@${member.handle})`;
}

/** The profile's title names the site itself, so it is used whole (`title: { absolute }`). */
export function memberTitle(member: MemberProfile): string {
  const full = `${nameWithHandle(member)} on ${SITE_NAME}`;
  return full.length <= TITLE_MAX ? full : `${presentationTitle(member)} on ${SITE_NAME}`;
}

export function memberDescription(member: MemberProfile): string {
  const bio = oneLine(member.bio);
  if (bio.length >= OWN_WORDS_MIN) return metaDescription(bio);

  const name = presentationTitle(member);
  const month = inWords(formatJoinDate(member.joined_at));
  const intro = month === null ? `${name} is a member of ${SITE_NAME}.` : `${name} joined ${SITE_NAME} in ${month}.`;
  return metaDescription(
    bio.length >= QUOTABLE_BIO_MIN
      ? `${intro} In their own words: “${bio}”`
      : `${intro} See their Trust Score and any reviews or vouches from other members.`,
  );
}

export function memberSubpageDescription(member: MemberProfile, subpage: "about" | "articles" | "reviews"): string {
  const name = presentationTitle(member);
  if (subpage === "reviews") return `Reviews of ${nameWithHandle(member)}, written by other members of ${SITE_NAME}.`;
  if (subpage === "articles") return `Articles by ${nameWithHandle(member)}, a member of ${SITE_NAME}.`;
  if (oneLine(member.bio) !== "") return `About ${name}, a member of ${SITE_NAME}, in their own words.`;
  const month = inWords(formatJoinDate(member.joined_at));
  return `About ${name}, a member of ${SITE_NAME}${month === null ? "" : ` who joined in ${month}`}.`;
}
