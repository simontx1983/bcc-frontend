"use client";

/**
 * VercelAnalytics — Vercel Web Analytics and Speed Insights, both with the
 * URL filter applied.
 *
 * A client wrapper because `beforeSend` is a function, and a function
 * cannot be passed as a prop from the server root layout to a client
 * component. Renders nothing itself. Mount the Vercel SDKs only here, so
 * neither ever runs without the filter.
 *
 * Needs no consent gate: both are cookieless and aggregate. Neither does
 * anything unless it is enabled for the Vercel project — the SDKs load
 * `/_vercel/insights/script.js` and `/_vercel/speed-insights/script.js`,
 * which only exist when they are, and in development they load the debug
 * scripts, which log instead of sending.
 */

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { vercelAnalyticsBeforeSend } from "@/lib/analytics/vercel";

export function VercelAnalytics() {
  return (
    <>
      <Analytics beforeSend={vercelAnalyticsBeforeSend} />
      <SpeedInsights beforeSend={vercelAnalyticsBeforeSend} />
    </>
  );
}
