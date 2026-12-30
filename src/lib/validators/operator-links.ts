/**
 * The links an operator adds to their validator pages: which addresses are
 * taken, which are shown, and the words around them.
 *
 * A name must not hide where a link goes. "X", "Discord" and "Telegram" only
 * lead to a profile, a channel or an invite there: not to another site, and
 * not to a page that changes something in the app or sends the reader on. A
 * stored address of another kind isn't shown. The website stands with its
 * address beside the name. The rules are the server's (`OperatorLinkRules` in
 * bcc-trust); both are tested with the same `operator-link-cases.json`.
 */

import type { CardOperatorProfile } from "@/lib/api/types";

/** The server's limit, counted in characters. */
export const OPERATOR_LINK_MAX = 255;

export type OperatorLinkField = "website_url" | "x_url" | "discord_url" | "telegram_url";
export type OperatorLinkValues = Record<OperatorLinkField, string>;

interface LinkKind {
  field: OperatorLinkField;
  name: string;
  example: string;
  /** What stands behind "https://", "www." or "m." aside. Null: any address. */
  shape: string | null;
  wrongShape: string;
}

/** What may follow: a slash, and what a Share button puts behind it. */
const TAIL = String.raw`/?(?:[?#].*)?`;

/** In the order they are shown. */
export const OPERATOR_LINKS: readonly LinkKind[] = [
  { field: "website_url", name: "Website", example: "https://example.com", shape: null, wrongShape: "" },
  {
    field: "x_url",
    name: "X",
    example: "https://x.com/yourname",
    shape:
      String.raw`(?:x|twitter)\.com/(?:i/communities/\d+|(?!(?:home|login|logout|redirect|search|settings|share)(?:[/?#]|$))\w{1,15}(?:/status/\d+)?)` +
      TAIL,
    wrongShape: "Enter the address of a profile on X, such as https://x.com/yourname.",
  },
  {
    field: "discord_url",
    name: "Discord",
    example: "https://discord.gg/invite",
    shape: String.raw`discord\.(?:gg/[\w-]{2,}|com/(?:invite/[\w-]{2,}|servers/[\w-]+|users/\d+|channels/\d+(?:/\d+){0,2}))/?(?:\?event=\d+)?`,
    wrongShape: "Enter an invite to your Discord server, such as https://discord.gg/invite.",
  },
  {
    field: "telegram_url",
    name: "Telegram",
    example: "https://t.me/yourname",
    shape: String.raw`(?:t|telegram)\.me/(?:\+[\w-]{16,}|joinchat/[\w-]{16,}|(?:s/)?(?!(?:addemoji|addlist|addstickers|addtheme|boost|confirmphone|contact|giftcode|invoice|joinchat|login|proxy|setlanguage|share|socks)(?:/|$))[a-z]\w{3,31}(?:/\d+){0,2})/?`,
    wrongShape: "Enter the address of a Telegram channel, group or profile, such as https://t.me/yourname.",
  },
];

export const OPERATOR_LINKS_COPY = {
  noteWithText: "This text and these links come from this validator's operator. Blue Collar Crypto has not checked them.",
  noteLinksOnly: "These links come from this validator's operator. Blue Collar Crypto has not checked them.",
  add: "Add links",
  edit: "Edit links",
  notAnAddress: "Enter a full address, such as https://example.com.",
  notHttps: "Enter an address that starts with https://.",
  tooLong: "This address is too long. Use up to 255 characters.",
} as const;

/** The form's place on the operator's dashboard. */
export const OPERATOR_LINKS_ANCHOR = "your-links";
export const OPERATOR_LINKS_HREF = `/me/validator-pages#${OPERATOR_LINKS_ANCHOR}`;

/** As the server reads a host: names with a dot, the last one starting with a letter, so no IP address. */
const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/;
/** The characters the server takes after the host. */
const REST = /^[a-z0-9\-~+_.?#=!&;,/:%@$|*'()[\]]*$/i;

/** An address on the public web, without a name or password in it. */
function parseAddress(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username !== "" || url.password !== "") return null;
  // "ironforge" and "localhost" parse too, and lead nowhere.
  return HOST.test(url.hostname) ? url : null;
}

const hasItsShape = ({ shape }: LinkKind, url: URL) =>
  shape === null || new RegExp(`^https?://(?:(?:www|m)\\.)?${shape}$`, "i").test(url.href);

/**
 * What saving would send for a typed address, or what is wrong with it. The
 * browser's own reading of it is sent, so what was checked is what is kept.
 */
export function checkOperatorLink(kind: LinkKind, typed: string): { url: string } | { error: string } {
  const text = typed.trim();
  if (text === "") return { url: "" };
  const url = parseAddress(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  if (url === null) return { error: OPERATOR_LINKS_COPY.notAnAddress };
  if (url.protocol !== "https:") return { error: OPERATOR_LINKS_COPY.notHttps };
  if (!hasItsShape(kind, url)) return { error: kind.wrongShape };
  // One saved with a port is still shown; no new one is taken.
  if (url.port !== "" || !REST.test(url.href.slice(url.origin.length))) {
    return { error: OPERATOR_LINKS_COPY.notAnAddress };
  }
  // "https://example.com" stays as people write it.
  const href = url.pathname === "/" && url.search === "" && url.hash === "" ? url.origin : url.href;
  return [...href].length > OPERATOR_LINK_MAX ? { error: OPERATOR_LINKS_COPY.tooLong } : { url: href };
}

export interface ShownOperatorLink {
  name: string;
  href: string;
  /** The site it leads to, where the name doesn't say it. */
  site: string | null;
  rel: string;
}

/**
 * A saved address as the page shows it; null when it isn't shown. One saved
 * with http is still shown.
 */
export function shownOperatorLink(kind: LinkKind, saved: string): ShownOperatorLink | null {
  const url = parseAddress(saved);
  if (url === null || !hasItsShape(kind, url)) return null;
  return {
    name: kind.name,
    href: url.href,
    // All of it: also "www." can be part of the name somebody registered.
    site: kind.shape === null ? url.host : null,
    // The owner's ruling: search engines follow an operator's website. The
    // rest carry what every link a member writes carries.
    rel: kind.field === "website_url" ? "noopener" : "ugc nofollow noopener noreferrer",
  };
}

export function shownOperatorLinks(profile: CardOperatorProfile | null | undefined): ShownOperatorLink[] {
  if (profile === null || profile === undefined) return [];
  const saved: OperatorLinkValues = {
    website_url: profile.website_url,
    x_url: profile.socials.x,
    discord_url: profile.socials.discord,
    telegram_url: profile.socials.telegram,
  };
  return OPERATOR_LINKS.flatMap((kind) => shownOperatorLink(kind, saved[kind.field]) ?? []);
}
