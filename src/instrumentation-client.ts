// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

import { initAnalytics } from "@/lib/analytics/posthog";
import { sentryEnvironment } from "@/lib/sentry/environment";
import { filterErrorEvent, filterSpan, filterTransaction, scrubTraceHeader } from "@/lib/sentry/scrub";
import { BROWSER_TRACE_PROPAGATION_TARGETS } from "@/lib/sentry/trace-targets";

// Product analytics is opt-in: this starts PostHog only when the build is
// configured AND this device has already consented. Otherwise the consent
// banner (or the Privacy page control) starts it on "Allow".
initAnalytics();

const client = Sentry.init({
  dsn: process.env['NEXT_PUBLIC_SENTRY_DSN'],

  // See sentry.server.config.ts for rationale.
  environment: sentryEnvironment(),

  // Stitch browser fetches to this site into the Next.js call chain.
  // Same-origin only: on the cross-origin WordPress API these headers
  // forced a CORS preflight before every call (see trace-targets.ts).
  tracePropagationTargets: [...BROWSER_TRACE_PROPAGATION_TARGETS],

  // Replay deliberately omitted. It records full DOM state, which on
  // BCC pages would capture wallet addresses, token balances, NFT
  // inventory, holder-group membership, and dispute content. Re-enable
  // only after a redaction policy is in place (maskAllText: true,
  // blockAllMedia: true at minimum) and a documented use case.

  // 10% sampling balances signal vs Sentry billing in production. Bump
  // to 1 only when actively debugging.
  tracesSampleRate: 0.1,

  // Disabled: see sentry.server.config.ts for rationale.
  enableLogs: false,

  // Disabled: see sentry.server.config.ts for rationale.
  sendDefaultPii: false,

  // See sentry.server.config.ts: URLs lose their query string and
  // fragment before any event leaves.
  beforeSend: filterErrorEvent,
  beforeSendTransaction: filterTransaction,
  // Interaction timings leave in their own envelope, past the two hooks above.
  beforeSendSpan: filterSpan,
});

// The envelope's trace header is built outside every hook above.
client?.on("createDsc", scrubTraceHeader);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
