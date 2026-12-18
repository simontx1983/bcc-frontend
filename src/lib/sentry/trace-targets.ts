/**
 * The requests the BROWSER Sentry SDK may add its `sentry-trace` and
 * `baggage` headers to (`tracePropagationTargets` in
 * src/instrumentation-client.ts).
 *
 * Same-origin requests only. The WordPress API is a different origin, and
 * neither header is one a browser sends cross-origin without asking first:
 * with them on, every API call, signed-out reads included, needed a CORS
 * preflight (OPTIONS) before it, and the backend starts a whole WordPress
 * request to answer each one. WordPress runs no Sentry SDK and reads
 * neither header, so the propagated trace was never joined there anyway.
 *
 * How the SDK (v10) matches: every target is tested against the full
 * request URL (a string matches when the URL contains it), and for a
 * same-origin request also against the pathname. So `/^\//` matches every
 * request to this site, relative or absolute, and nothing else: no
 * absolute URL starts with "/". That is also what the SDK (10.75.2) does
 * with no list at all; the list stays explicit so the choice is written
 * down and tested, whatever a later SDK's default becomes. The list here
 * used to start with "localhost" too, an older SDK default: it is gone
 * because it matches ANY URL containing that word, a WordPress search for
 * it included.
 *
 * The server and edge configs keep their own list. A request from the
 * Next server is not subject to CORS, so the headers cost nothing there.
 */
export const BROWSER_TRACE_PROPAGATION_TARGETS: ReadonlyArray<string | RegExp> = [/^\//];
