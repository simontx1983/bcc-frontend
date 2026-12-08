/**
 * vercel — the `beforeSend` filter for Vercel Web Analytics and Speed
 * Insights.
 *
 * Both are cookieless and aggregate (page-view counts and web vitals, no
 * identity, nothing stored on the device), so they run without the PostHog
 * consent gate. They still see a URL per event, and that URL gets the same
 * treatment as PostHog's:
 *
 *   - events raised on `ANALYTICS_DENIED_ROUTES` are dropped (`null`);
 *   - the query string and fragment are stripped;
 *   - person-identifying paths are generalised (`/u/alice` → `/u/[handle]`).
 *
 * A Speed Insights event also carries `route`, the page's dynamic route.
 * The SDK builds it by swapping known param values out of the pathname,
 * and falls back to the raw pathname when none match, so it gets the same
 * treatment: a denied route drops the event, and the rest is stripped and
 * generalised like `url`.
 *
 * Pure and SDK-free (the event shape is structural), so it is testable
 * without the script.
 */

import {
  generaliseUrlPath,
  isDeniedAnalyticsPath,
  stripQueryAndHash,
} from "@/lib/analytics/sanitize";

/**
 * Structurally both SDKs' `BeforeSendEvent`: only `url` and, for Speed
 * Insights, `route` are read or rewritten.
 */
interface VercelAnalyticsEvent {
  url: string;
  route?: string;
}

/** The pathname of an absolute or root-relative URL, or null if unparseable. */
function pathnameOf(url: string): string | null {
  try {
    return new URL(url, "http://placeholder.invalid").pathname;
  } catch {
    return null;
  }
}

export function vercelAnalyticsBeforeSend<T extends VercelAnalyticsEvent>(
  event: T,
): T | null {
  const path = pathnameOf(event.url);
  // Unparseable means we cannot prove the page is allowed: drop it.
  if (path === null || isDeniedAnalyticsPath(path)) return null;
  const url = generaliseUrlPath(stripQueryAndHash(event.url));
  if (event.route === undefined) return { ...event, url };

  const routePath = pathnameOf(event.route);
  if (routePath === null || isDeniedAnalyticsPath(routePath)) return null;
  return { ...event, url, route: generaliseUrlPath(stripQueryAndHash(event.route)) };
}
