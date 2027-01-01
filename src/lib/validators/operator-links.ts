/**
 * The links an operator adds to their validator pages: which addresses are
 * taken, which are shown, and the words around them.
 *
 * A name must not hide where a link goes. "X", "Discord", "Telegram" and
 * "YouTube" only lead to a profile, a channel, an invite or a video there: not
 * to another site, and not to a page that changes something in the app or
 * sends the reader on. A stored address of another kind isn't shown. The
 * website and the links an operator names themselves stand with the site they
 * lead to beside the name. The rules are the server's (`OperatorLinkRules` in
 * bcc-trust); both are tested with the same `operator-link-cases.json`.
 */

import type { CardOperatorProfile, OperatorLink, OperatorLinkLimits } from "@/lib/api/types";

/** The limit of a server that sends none (`link_limits`), counted in characters. */
export const OPERATOR_LINK_MAX = 255;

export type OperatorLinkField = "website_url" | "x_url" | "discord_url" | "telegram_url" | "youtube_url";

/** What the form reads and saves. The last two are absent on a server that can't store them. */
export type OperatorLinkValues = Record<Exclude<OperatorLinkField, "youtube_url">, string> & {
  youtube_url?: string;
  /** Saved as one list: sending it replaces all of them. */
  links?: OperatorLink[];
};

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
  {
    field: "youtube_url",
    name: "YouTube",
    example: "https://youtube.com/@yourname",
    shape:
      String.raw`(?:youtu\.be/[\w-]+|youtube\.com/(?:watch|playlist|(?:live|shorts)/[\w-]+|(?:@|(?:c|channel|user)/)(?:[\w.-]|%[89a-f][0-9a-f])+(?:/[a-z]+)?))` +
      TAIL,
    wrongShape: "Enter an address on youtube.com or youtu.be.",
  },
];

/** An own link's address: any site, like the website's. */
const OWN_LINK = { shape: null, wrongShape: "" };

export const OPERATOR_LINKS_COPY = {
  noteWithText: "This text and these links come from this validator's operator. Blue Collar Crypto has not checked them.",
  noteLinksOnly: "These links come from this validator's operator. Blue Collar Crypto has not checked them.",
  add: "Add links",
  edit: "Edit links",
  notAnAddress: "Enter a full address, such as https://example.com.",
  notHttps: "Enter an address that starts with https://.",
  tooLong: (max: number) => `This address is too long. Use up to ${max} characters.`,
  nameMissing: "Enter a name for this link.",
  nameTooLong: (max: number) => `This name is too long. Use up to ${max} characters.`,
  addressMissing: "Enter the address for this link.",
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

const hasItsShape = ({ shape }: Pick<LinkKind, "shape">, url: URL) =>
  shape === null || new RegExp(`^https?://(?:(?:www|m)\\.)?${shape}$`, "i").test(url.href);

/**
 * What saving would send for a typed address, or what is wrong with it. The
 * browser's own reading of it is sent, so what was checked is what is kept.
 */
export function checkOperatorLink(
  kind: Pick<LinkKind, "shape" | "wrongShape">,
  typed: string,
  max = OPERATOR_LINK_MAX,
): { url: string } | { error: string } {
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
  return [...href].length > max ? { error: OPERATOR_LINKS_COPY.tooLong(max) } : { url: href };
}

/**
 * Characters nobody sees, or that turn the reading direction around; the
 * server refuses them in a name. The two joiners (U+200C, U+200D) stay:
 * scripts and emoji need them.
 */
const UNSEEN =
  /[\p{Cc}\p{Cs}\u00AD\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF9-\uFFFB]/gu;
const SOMETHING_TO_SEE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/**
 * A typed name as it is sent: one line, without what nobody can see and so
 * nobody could find and take out. "" when nothing to see is left.
 */
function ownLinkName(typed: string): string {
  const name = typed.replace(/[\t\n\r]+/g, " ").replace(UNSEEN, "").trim();
  return SOMETHING_TO_SEE.test(name) ? name : "";
}

/** Both boxes are empty: left out when saving. */
export const isBlankOwnLink = (typed: OperatorLink) => ownLinkName(typed.label) === "" && typed.url.trim() === "";

/** What saving would send for one of their own links, or what is wrong with its boxes. */
export function checkOwnLink(
  typed: OperatorLink,
  limits: OperatorLinkLimits,
): { link: OperatorLink } | { errors: Partial<OperatorLink> } {
  const label = ownLinkName(typed.label);
  const address = checkOperatorLink(OWN_LINK, typed.url, limits.url_max);
  const errors: Partial<OperatorLink> = {};
  if (label === "") errors.label = OPERATOR_LINKS_COPY.nameMissing;
  else if ([...label].length > limits.label_max) errors.label = OPERATOR_LINKS_COPY.nameTooLong(limits.label_max);
  if ("error" in address) errors.url = address.error;
  else if (address.url === "") errors.url = OPERATOR_LINKS_COPY.addressMissing;
  else if (errors.label === undefined) return { link: { label, url: address.url } };
  return { errors };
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
export function shownOperatorLink(
  kind: Pick<LinkKind, "name" | "shape"> & { field: OperatorLinkField | "links" },
  saved: string,
): ShownOperatorLink | null {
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
  const saved: Record<OperatorLinkField, string> = {
    website_url: profile.website_url,
    x_url: profile.socials.x,
    discord_url: profile.socials.discord,
    telegram_url: profile.socials.telegram,
    youtube_url: profile.socials.youtube ?? "",
  };
  return [
    ...OPERATOR_LINKS.flatMap((kind) => shownOperatorLink(kind, saved[kind.field]) ?? []),
    ...(profile.links ?? []).flatMap(
      ({ label, url }) => shownOperatorLink({ ...OWN_LINK, field: "links", name: label }, url) ?? [],
    ),
  ];
}
