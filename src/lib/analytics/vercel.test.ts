import { describe, expect, it } from "vitest";

import { ANALYTICS_DENIED_ROUTES } from "@/lib/analytics/sanitize";
import { vercelAnalyticsBeforeSend } from "@/lib/analytics/vercel";

const ORIGIN = "https://bluecollarcrypto.io";
const view = (url: string) => ({ type: "pageview" as const, url });

describe("Vercel Web Analytics beforeSend", () => {
  it("strips the query string and fragment", () => {
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}/feed?utm_source=x&secret=y#top`))).toEqual(
      view(`${ORIGIN}/feed`),
    );
  });

  it("generalises a person path", () => {
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}/u/alice?tab=posts`))).toEqual(
      view(`${ORIGIN}/u/[handle]`),
    );
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}/u/alice/post/abc123`))).toEqual(
      view(`${ORIGIN}/u/[handle]/post/[shortcode]`),
    );
  });

  it("keeps a public entity page's slug", () => {
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}/v/cosmoshub`))).toEqual(view(`${ORIGIN}/v/cosmoshub`));
  });

  it.each(ANALYTICS_DENIED_ROUTES)("drops %s and below", (route) => {
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}${route}`))).toBeNull();
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}${route}/x?token=t`))).toBeNull();
  });

  it("drops a denied route carrying its sensitive query", () => {
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}/verify-email?email=a%40b.co&token=t`))).toBeNull();
  });

  it("treats custom events the same way", () => {
    expect(vercelAnalyticsBeforeSend({ type: "event" as const, url: `${ORIGIN}/feed?a=1` })).toEqual({
      type: "event",
      url: `${ORIGIN}/feed`,
    });
  });

  it("adds no route to an event that had none", () => {
    expect(vercelAnalyticsBeforeSend(view(`${ORIGIN}/feed`))).not.toHaveProperty("route");
  });
});

describe("Vercel Speed Insights beforeSend", () => {
  const vital = (url: string, route?: string) =>
    route === undefined ? { type: "vital" as const, url } : { type: "vital" as const, url, route };

  it("strips and generalises both the URL and the route, keeping the vital", () => {
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}/u/alice?tab=posts#top`, "/u/alice?tab=posts#top"))).toEqual(
      vital(`${ORIGIN}/u/[handle]`, "/u/[handle]"),
    );
  });

  it("generalises a raw person path the SDK left in the route", () => {
    // The SDK falls back to the pathname when no param value matches it,
    // e.g. a percent-encoded handle.
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}/u/caf%C3%A9`, "/u/caf%C3%A9"))).toEqual(
      vital(`${ORIGIN}/u/[handle]`, "/u/[handle]"),
    );
  });

  it("keeps a route the SDK already generalised", () => {
    expect(
      vercelAnalyticsBeforeSend(vital(`${ORIGIN}/u/alice/post/abc123`, "/u/[handle]/post/[shortcode]")),
    ).toEqual(vital(`${ORIGIN}/u/[handle]/post/[shortcode]`, "/u/[handle]/post/[shortcode]"));
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}/v/cosmoshub`, "/v/[slug]"))).toEqual(
      vital(`${ORIGIN}/v/cosmoshub`, "/v/[slug]"),
    );
  });

  it.each(ANALYTICS_DENIED_ROUTES)("drops a vital on %s and below", (route) => {
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}${route}`, route))).toBeNull();
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}${route}/x?token=t`, `${route}/x`))).toBeNull();
  });

  it("drops a vital whose route is denied even when its URL is not", () => {
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}/feed`, "/verify-email"))).toBeNull();
  });

  it("filters a vital with no route by its URL alone", () => {
    expect(vercelAnalyticsBeforeSend(vital(`${ORIGIN}/u/alice?tab=posts`))).toEqual(vital(`${ORIGIN}/u/[handle]`));
  });
});
