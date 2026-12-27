/**
 * The words of /llms.txt: a short file in Markdown that tells AI assistants
 * what this site is and where to read more (the form is llmstxt.org's: a
 * name, a quoted summary, then lists of links).
 *
 * It says nothing of its own. The summary is SITE_DESCRIPTION, the guides are
 * the list /education shows, and every other link is named by its page's own
 * title; the test compares those that stand here with the pages.
 */

import type { Route } from "next";

import { EXPLORE_GROUP_LISTS } from "@/components/communities/explore-group-lists";
import { DEFAULT_VALIDATOR_FILTERS, validatorListTitle } from "@/lib/directory/validator-list-url";
import { EDUCATION_CRUMB, EDUCATION_PATH, GUIDE_GROUPS } from "@/lib/education/guides";
import { SITE_NAME } from "@/lib/seo/page-metadata";
import { SITE_DESCRIPTION } from "@/lib/seo/site-jsonld";

interface TextLink {
  readonly name: string;
  readonly href: Route;
}

interface LinkList {
  readonly heading: string;
  readonly links: readonly TextLink[];
}

/** Every page the file links to, in order. */
export const LLMS_LISTS: readonly LinkList[] = [
  {
    heading: EDUCATION_CRUMB,
    links: [
      { name: "Crypto staking guides: start here, then pick your chain", href: EDUCATION_PATH },
      ...GUIDE_GROUPS.flatMap((group) => group.guides.map(({ name, href }) => ({ name, href }))),
    ],
  },
  {
    heading: "Explore",
    links: [
      { name: validatorListTitle(DEFAULT_VALIDATOR_FILTERS), href: "/explore/validators" },
      { name: EXPLORE_GROUP_LISTS.halls.title, href: EXPLORE_GROUP_LISTS.halls.path },
      { name: "Communities", href: "/communities" },
    ],
  },
  {
    heading: "About",
    links: [
      { name: "Who We Are", href: "/who-we-are" },
      { name: "Contact Blue Collar Crypto", href: "/contact" },
    ],
  },
];

/** The whole file, with absolute addresses on `origin`. */
export function llmsTxt(origin: string): string {
  const line = (name: string, path: string) => `- [${name}](${origin}${path})`;
  const lists = LLMS_LISTS.map(({ heading, links }) =>
    [`## ${heading}`, "", ...links.map(({ name, href }) => line(name, href))].join("\n"),
  );
  return `${[`# ${SITE_NAME}`, `> ${SITE_DESCRIPTION}`, ...lists].join("\n\n")}\n${line("Sitemap", "/sitemap.xml")}\n`;
}
