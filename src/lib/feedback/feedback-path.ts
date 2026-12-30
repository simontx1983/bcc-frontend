/**
 * Which page a member was on, as far as feedback may say it. Only pages
 * that are about no person keep their address; for the others the first part
 * is enough to name the kind of page. Never a query, a handle, a message or
 * a community. The server cleans it once more.
 */

import { isEducationPath } from "@/lib/education/guides";

/** `/v/name`, `/p/name`, `/c/name`: that page, without what is below it. */
const NAMED = new Set(["v", "p", "c"]);

const INFO_PAGES = new Set(["contact", "who-we-are", "for-validators", "terms", "privacy", "cookies"]);

const KIND_ONLY = new Set([
  "articles", "communities", "messages", "disputes", "me", "members", "notifications", "search", "t", "watching",
]);

export function feedbackPath(pathname: string | null): string | null {
  if (pathname === null) return null;
  const path = pathname.split(/[?#]/, 1)[0] ?? "";
  if (path === "/") return "/";
  if (isEducationPath(path)) return path;
  const [first = "", second, third] = path.split("/").slice(1);
  if (NAMED.has(first) && second !== undefined && second !== "") return `/${first}/${second}`;
  if (first === "explore") return /^\/explore(\/[a-z-]+)*$/.test(path) ? path : "/explore";
  if (first === "u") return third === "post" ? "/post" : "/u";
  if (first === "post") return "/post";
  if (INFO_PAGES.has(first) || KIND_ONLY.has(first)) return `/${first}`;
  return null;
}

/**
 * The page /feedback was opened from, for as long as that page is open. It
 * is not in the address, so a shared link carries nobody's page.
 */
let openedFrom: string | null = null;

export function rememberFeedbackOrigin(pathname: string | null): void {
  if (pathname !== "/feedback") openedFrom = pathname;
}

export function feedbackOrigin(): string | null {
  return openedFrom;
}

export function forgetFeedbackOrigin(): void {
  openedFrom = null;
}
