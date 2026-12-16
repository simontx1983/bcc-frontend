/**
 * A-5 — the one-time link ticket never reaches an analytics or error sink.
 *
 * /connect/return?github_link=ready#bcc_link=<ticket> is pushed through the
 * three scrubbers (PostHog before_send, Vercel beforeSend, Sentry), each of
 * which must leave no trace of the ticket. /connect/return is also on the
 * denied-route list, so PostHog and Vercel drop the event outright.
 *
 * Positive control: the same fixture on an ordinary route proves each
 * scrubber's strip is what removes the ticket (not a coincidence of the
 * fixture), so a gutted scrubber fails here.
 */

import { describe, expect, it } from "vitest";

import { ANALYTICS_DENIED_ROUTES, sanitizeAnalyticsEvent } from "@/lib/analytics/sanitize";
import { vercelAnalyticsBeforeSend } from "@/lib/analytics/vercel";
import { scrubSentryEvent } from "@/lib/sentry/scrub";

const TICKET = "a".repeat(63) + "b";
const ORIGIN = "https://bluecollarcrypto.io";
const RETURN_URL = `${ORIGIN}/connect/return?github_link=ready#bcc_link=${TICKET}`;
const ORDINARY_URL = `${ORIGIN}/feed?github_link=ready#bcc_link=${TICKET}`;

const everything = (value: unknown) => JSON.stringify(value);

describe("/connect/return is a denied analytics route", () => {
  it("is on the list", () => {
    expect(ANALYTICS_DENIED_ROUTES).toContain("/connect/return");
  });

  it("PostHog before_send drops the event", () => {
    expect(
      sanitizeAnalyticsEvent({
        event: "$pageview",
        properties: { $current_url: RETURN_URL, $pathname: "/connect/return" },
      }),
    ).toBeNull();
  });

  it("Vercel beforeSend drops the view and the vital", () => {
    expect(vercelAnalyticsBeforeSend({ type: "pageview", url: RETURN_URL })).toBeNull();
    expect(vercelAnalyticsBeforeSend({ type: "vital", url: RETURN_URL, route: "/connect/return" })).toBeNull();
  });
});

describe("no scrubber lets the ticket through", () => {
  it("Sentry: every URL in an error event loses its fragment and query", () => {
    const event = {
      message: `Failed on ${RETURN_URL}`,
      request: { url: RETURN_URL, query_string: "github_link=ready" },
      breadcrumbs: [{ category: "navigation", data: { from: RETURN_URL, to: `${ORIGIN}/u/me` } }],
    };
    expect(everything(scrubSentryEvent(event))).not.toContain(TICKET);
  });

  it("Sentry positive control: the fragment on an ordinary route is what the scrub removes", () => {
    const event = { request: { url: ORDINARY_URL }, message: `at ${ORDINARY_URL}` };
    const scrubbed = everything(scrubSentryEvent(event));
    expect(everything(event)).toContain(TICKET);
    expect(scrubbed).not.toContain(TICKET);
    expect(scrubbed).not.toContain("bcc_link");
  });

  it("PostHog: a URL on a route that is NOT denied is stripped of the ticket (positive control)", () => {
    const out = sanitizeAnalyticsEvent({
      event: "$pageview",
      properties: { $current_url: ORDINARY_URL, $pathname: "/feed", $referrer: ORDINARY_URL },
    });
    expect(out).not.toBeNull();
    expect(everything(out)).not.toContain(TICKET);
  });

  it("Vercel: a URL on a route that is NOT denied is stripped of the ticket (positive control)", () => {
    const out = vercelAnalyticsBeforeSend({ type: "pageview", url: ORDINARY_URL });
    expect(out).not.toBeNull();
    expect(everything(out)).not.toContain(TICKET);
  });

  it("the fixture itself carries the ticket (the control is meaningful)", () => {
    expect(RETURN_URL).toContain(TICKET);
    expect(ORDINARY_URL).toContain(TICKET);
  });
});
