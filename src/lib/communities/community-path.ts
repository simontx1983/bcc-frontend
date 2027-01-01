import type { Route } from "next";

/**
 * A community's page. `slug` is the address as the server stores it: letters,
 * digits, `_`, `-` and percent-encoded characters (`solana-%f0%9f%9a%80`), so
 * it is URL-safe already. Encoding it again would name another address.
 */
export function communityPath(slug: string): Route {
  return `/communities/${slug}` as Route;
}
