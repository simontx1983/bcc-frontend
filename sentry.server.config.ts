// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

import { sentryEnvironment } from "@/lib/sentry/environment";
import { filterErrorEvent, filterTransaction, scrubServerTraceHeader } from "@/lib/sentry/scrub";

const client = Sentry.init({
  dsn: process.env['NEXT_PUBLIC_SENTRY_DSN'],

  // Live, staging, preview and local errors are filed apart. Not NODE_ENV,
  // which is "production" in every build. See lib/sentry/environment.
  environment: sentryEnvironment(),

  // Stitch traces across the Next.js → bcc-trust WP boundary. Outbound
  // requests matching these patterns get sentry-trace + baggage headers
  // attached, so an error on the WP side correlates back to the Next.js
  // request that triggered it. Localhost stays in to keep `next dev`
  // traces working; same-origin (^\/) covers Next API routes; the
  // wp-json/bcc segment matches any deployment of the BCC REST surface.
  tracePropagationTargets: [
    "localhost",
    /^\//,
    /\/wp-json\/bcc/,
  ],

  // 10% sampling balances signal vs Sentry billing in production. Bump
  // to 1 only when actively debugging.
  tracesSampleRate: 0.1,

  // Disabled: console.* forwarding combined with PII would leak user
  // data via incidental log statements. Re-enable only with an explicit
  // beforeSend redaction layer.
  enableLogs: false,

  // Disabled: BCC handles wallet addresses, NFT holdings, dispute
  // metadata, and PeepSo private-group membership. Sending IPs, headers,
  // cookies, and request bodies to Sentry by default is incompatible
  // with that surface. Selectively opt back in if a specific field is
  // genuinely needed.
  sendDefaultPii: false,

  // Never collect request cookies or the body. In @sentry/nextjs 10 the
  // requestData integration includes cookies, data and headers by default
  // whatever sendDefaultPii says, so the next-auth session cookie could be
  // attached to a server event. Headers stay (user agent, referer); the
  // scrubber drops cookie/authorization headers and every URL query.
  integrations: [
    Sentry.requestDataIntegration({
      include: { cookies: false, data: false, query_string: false, headers: true, url: true },
    }),
  ],

  // URLs keep their path but lose the query string and fragment before
  // any event leaves: `?pt=`, the password-reset `?key=&login=` and OAuth
  // `?code=` would otherwise be stored as sent. Sentry's own scrubber
  // matches field names, not these keys. See lib/sentry/scrub.
  beforeSend: filterErrorEvent,
  beforeSendTransaction: filterTransaction,
});

// The trace header is built outside both hooks above.
client?.on("createDsc", scrubServerTraceHeader);
