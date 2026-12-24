/**
 * Blue Collar Crypto's official accounts elsewhere, in the order they are
 * shown. The only place their addresses are written: the "Follow us" links
 * and the Organization's structured data both read this list.
 *
 * `profile` marks the pages that are the organization's own profile, which
 * `sameAs` lists. Discord is not one: its address is an invite link, set to
 * never expire.
 * Linktree is not one either: it is a list of links.
 */
export const SOCIAL_ACCOUNTS = [
  { name: "Facebook", href: "https://www.facebook.com/BlueCollarCrypto.io", profile: true },
  { name: "X", href: "https://x.com/BCCrypto_io", profile: true },
  { name: "Discord", href: "https://discord.gg/2A4uV23UaE", profile: false },
  { name: "Linktree", href: "https://linktr.ee/Blue_Collar_Crypto", profile: false },
] as const;
