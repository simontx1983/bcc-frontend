/**
 * scrubSentryEvent — strips the query string and fragment from every URL
 * in a Sentry event, and what identifies a person, before it leaves the
 * process. Wired through `filterErrorEvent` and `filterTransaction` in all
 * three Sentry configs (browser, server, edge), and `filterSpan` in the
 * browser, where interaction timings are sent on their own. The hooks never
 * throw (see "Hooks" below).
 *
 * Why: Sentry records page and request URLs whole. Several BCC links
 * carry secrets in the query string: `?pt=` on /signup/complete-profile
 * (the provider token), `?key=&login=` on the password-reset link, and
 * OAuth `?code=` / `?state=`. Sentry's server-side scrubber matches field
 * NAMES like "password" and "token", not these keys, so they would be
 * stored as sent. `sendDefaultPii: false` does not cover URLs.
 *
 * How: one recursive pass over the event, the same cut the analytics
 * filter uses (stripEmbeddedQueryStrings in lib/analytics/sanitize):
 *   - every string has the `?…` / `#…` tail of any URL inside it removed:
 *     request.url, the Referer header, the transaction name, breadcrumb
 *     from/to/url, span descriptions, exception text;
 *   - fields that hold ONLY a query or fragment are dropped:
 *     `query_string`, and the `http.query` / `http.fragment` /
 *     `url.query` / `url.fragment` span attributes.
 *
 * Paths are kept (they are what makes an error findable), except that a
 * segment naming a person becomes its route pattern (`/u/alice` →
 * `/u/[handle]`), by the same function the analytics filter uses. File
 * names and source lines in a stack trace only get this when the whole
 * value is a page address, so code paths stay readable and source maps
 * still match. Non-URL text is left alone.
 *
 * Also drops, wherever they appear:
 *   - console breadcrumbs: free text, some of it written by the visitor's
 *     browser extensions;
 *   - element labels: click breadcrumbs, interaction timings and the
 *     layout elements on a page load keep only the element type (`button`);
 *   - request cookies recorded as trace fields, whatever their name;
 *   - Vercel's own request headers (`x-vercel-*`: visitor location and
 *     address, platform credentials) except the request id, and the headers
 *     that repeat the page address in an encoded form (two from Next.js, and
 *     `baggage`).
 *
 * Also drops what identifies or authenticates the request (#322 review):
 * `request.cookies`, `request.data` (the body), and the `cookie`,
 * `authorization` and `proxy-authorization` headers in any case. With
 * @sentry/nextjs 10, `sendDefaultPii: false` does NOT stop the server's
 * requestData integration collecting those (its defaults include cookies,
 * data and headers), so the next-auth session cookie could ride along.
 * The server and edge configs also switch that collection off; this is
 * the second layer.
 *
 * Bounded (#322 review): only PLAIN objects and arrays are walked. A class
 * instance, above all the live Sentry Scopes in `sdkProcessingMetadata`
 * (which reach the whole client: options, integrations, transport), is
 * passed through by reference, never copied: walking one measured ~18.8M
 * nodes and ~5.8 s. `sdkProcessingMetadata` itself is internal and never
 * sent, so it is passed through untouched. Past MAX_DEPTH, or on a
 * cycle, a subtree is replaced by a marker: the walk fails closed.
 *
 * Pure and dependency-free so it can be tested without the SDK.
 */

import {
  generaliseUrlPath,
  scrubEmbeddedUrls,
  stripEmbeddedQueryStrings,
} from "@/lib/analytics/sanitize";

/** Keys whose whole value is a query string or a fragment. */
const QUERY_ONLY_KEYS: ReadonlySet<string> = new Set([
  "query_string",
  "http.query",
  "http.fragment",
  "url.query",
  "url.fragment",
]);

/** Request headers that carry credentials. Compared lower-cased. */
const CREDENTIAL_HEADERS: ReadonlySet<string> = new Set([
  "cookie",
  "authorization",
  "proxy-authorization",
]);

/** Trace fields that hold one cookie each (`http.request.header.cookie.<name>`). */
const COOKIE_ATTRIBUTE = /^http\.(?:request|response)\.header\.(?:set[-_])?cookie/i;

/**
 * Request headers dropped under either spelling: as sent (`x-vercel-ip-city`)
 * on error events, or as a trace field (`http.request.header.x_vercel_ip_city`).
 * `x-vercel-id` stays: it finds the request in the Vercel log.
 */
const DROPPED_HEADER =
  /^(?:http\.request\.header\.)?(?:x[-_]vercel[-_](?!id$)|next[-_]router[-_]state[-_]tree$|baggage$|x[-_]now[-_]route[-_]matches$)/i;

/** Stack-trace fields that name code, not pages. */
const CODE_KEYS: ReadonlySet<string> = new Set([
  "filename",
  "abs_path",
  "code_file",
  "module",
  "context_line",
  "pre_context",
  "post_context",
]);

/** Trace fields whose value describes a page element. */
const ELEMENT_KEYS = /(?:^|\.)(?:lcp\.element|cls\.source\.\d+)$/;

/** Element types reported as they are. Anything else becomes ELEMENT_OTHER. */
const ELEMENT_TYPES: ReadonlySet<string> = new Set(
  ("a article aside body button canvas code dd details dialog div dl dt em fieldset figure footer form " +
    "h1 h2 h3 h4 h5 h6 header iframe img input label legend li main nav ol option p path picture pre " +
    "section select small span strong summary svg table tbody td textarea th thead time tr ul video").split(" "),
);
export const ELEMENT_OTHER = "element";

/**
 * The type of the element a Sentry selector points at: `div > button.x
 * [aria-label="…"]` → `button`. The label is free text and could itself look
 * like a selector, so only a known type is ever returned.
 */
function elementType(selector: string): string {
  const last = selector.split(" > ").at(-1) ?? "";
  const type = /^[a-z][a-z0-9]*/.exec(last)?.[0] ?? "";
  return ELEMENT_TYPES.has(type) ? type : ELEMENT_OTHER;
}

/**
 * An element the SDK wrote out as text: `[HTMLElement: div > img[alt="…"]]`.
 * Everything from the marker on is replaced: the label may hold brackets, and
 * the SDK may have cut the text short.
 */
const ELEMENT_TEXT = /\[HTMLElement: ([\s\S]*)$/;

/** Deeper than any real event. Anything below is replaced, not passed on. */
const MAX_DEPTH = 24;
export const SCRUB_TRUNCATED = "[truncated]";
export const SCRUB_CIRCULAR = "[circular]";

function isPlainObject(value: object): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** One string, by the name of the field that holds it. */
function scrubText(text: string, key: string): string {
  if (ELEMENT_KEYS.test(key)) return elementType(text);
  if (CODE_KEYS.has(key)) return generaliseUrlPath(stripEmbeddedQueryStrings(text));
  return scrubEmbeddedUrls(
    text.replace(ELEMENT_TEXT, (_match, selector: string) => `[HTMLElement: ${elementType(selector)}]`),
  );
}

function isDroppedKey(key: string): boolean {
  return QUERY_ONLY_KEYS.has(key) || COOKIE_ATTRIBUTE.test(key) || DROPPED_HEADER.test(key);
}

function isConsoleBreadcrumb(value: unknown): boolean {
  return value !== null && typeof value === "object" && "category" in value && value.category === "console";
}

/** Replace the element description in a click breadcrumb or interaction span. */
function dropElementLabels(copy: Record<string, unknown>): void {
  const { category, message, op, description } = copy;
  if (typeof category === "string" && category.startsWith("ui.") && typeof message === "string") {
    copy["message"] = elementType(message);
  }
  if (typeof op === "string" && op.startsWith("ui.interaction.") && typeof description === "string") {
    copy["description"] = elementType(description);
  }
}

function scrub(value: unknown, depth: number, seen: WeakSet<object>, key = ""): unknown {
  if (typeof value === "string") return scrubText(value, key);
  if (value === null || typeof value !== "object") return value;
  const isArray = Array.isArray(value);
  // A class instance (Scope, Date, Error, …) is never walked or copied.
  if (!isArray && !isPlainObject(value)) return value;
  if (depth >= MAX_DEPTH) return SCRUB_TRUNCATED;
  if (seen.has(value)) return SCRUB_CIRCULAR;
  seen.add(value);
  let out: unknown;
  if (isArray) {
    const items = value as unknown[];
    const kept = key === "breadcrumbs" ? items.filter((v) => !isConsoleBreadcrumb(v)) : items;
    out = kept.map((v) => scrub(v, depth + 1, seen, key));
  } else {
    const copy: Record<string, unknown> = {};
    for (const [name, v] of Object.entries(value)) {
      if (isDroppedKey(name)) continue;
      copy[name] = scrub(v, depth + 1, seen, name);
    }
    dropElementLabels(copy);
    out = copy;
  }
  seen.delete(value);
  return out;
}

/** Drop the request's credentials and body from an already-copied event. */
function dropRequestSecrets(event: Record<string, unknown>): void {
  const request = event["request"];
  if (request === null || typeof request !== "object" || Array.isArray(request)) return;
  const req = request as Record<string, unknown>;
  delete req["cookies"];
  delete req["data"];
  const headers = req["headers"];
  if (headers !== null && typeof headers === "object" && !Array.isArray(headers)) {
    const h = headers as Record<string, unknown>;
    for (const name of Object.keys(h)) {
      if (CREDENTIAL_HEADERS.has(name.toLowerCase())) delete h[name];
    }
  }
}

/**
 * The event with every URL's query string and fragment removed, people's
 * handles replaced, and the request's credentials and body dropped. Returns
 * a new object; the input is not changed (class instances inside it are
 * shared, not copied).
 * Typed loosely on purpose so the same function fits error events,
 * transaction events and single spans.
 */
export function scrubSentryEvent<T>(event: T): T {
  if (event === null || typeof event !== "object" || Array.isArray(event)) {
    return scrub(event, 0, new WeakSet()) as T;
  }
  const { sdkProcessingMetadata, ...rest } = event as Record<string, unknown>;
  const out = scrub(rest, 0, new WeakSet()) as Record<string, unknown>;
  dropRequestSecrets(out);
  if (sdkProcessingMetadata !== undefined) out["sdkProcessingMetadata"] = sdkProcessingMetadata;
  return out as T;
}

// ── Hooks ───────────────────────────────────────────────────────────────
// What Sentry calls. None may throw: a failure is handled here, and what goes
// out then is fixed text, times and random ids.

/** The error type to look for in Sentry if the filter ever fails. */
export const FILTER_FAILED = "TelemetryFilterFailed";

/**
 * `beforeSend`. On failure, a fixed event that says only that it failed, and in
 * which release and environment (both set by our own build and config).
 */
export function filterErrorEvent<
  T extends {
    event_id?: string;
    timestamp?: number;
    release?: string | undefined;
    environment?: string | undefined;
  },
>(event: T): T {
  try {
    return scrubSentryEvent(event);
  } catch {
    return {
      event_id: event.event_id,
      timestamp: event.timestamp,
      release: event.release,
      environment: event.environment,
      platform: "javascript",
      level: "error",
      exception: {
        values: [{ type: FILTER_FAILED, value: "The privacy filter failed. The original event was not sent." }],
      },
    } as unknown as T;
  }
}

/** `beforeSendTransaction`. On failure, the trace is not sent. */
export function filterTransaction<T>(event: T): T | null {
  try {
    return scrubSentryEvent(event);
  } catch {
    return null;
  }
}

/**
 * `beforeSendSpan`. On failure, the span without its name and fields. Not
 * `null`: the SDK reads that as "send it as it was".
 */
export function filterSpan<
  T extends { span_id: string; trace_id: string; start_timestamp: number; timestamp?: number },
>(span: T): T {
  try {
    return scrubSentryEvent(span);
  } catch {
    return {
      span_id: span.span_id,
      trace_id: span.trace_id,
      start_timestamp: span.start_timestamp,
      timestamp: span.timestamp,
      data: {},
    } as unknown as T;
  }
}

/** What the SDK's `createDsc` hook passes in. The hook edits it in place. */
type TraceHeader = { transaction?: string | undefined };

/**
 * The trace header sent next to every event, and with calls to our API, names
 * the request it belongs to: `GET /u/[handle]` once Next.js knows the route,
 * the address as requested before that. The name is kept, its address cleaned.
 * Wired as the server and edge clients' `createDsc` hook.
 */
export function scrubServerTraceHeader(header: TraceHeader): void {
  const name = header.transaction;
  delete header.transaction;
  if (typeof name !== "string") return;
  try {
    header.transaction = scrubEmbeddedUrls(name);
  } catch {
    // On failure the header goes out without a name.
  }
}

/**
 * The same for the browser, where the name is a bare route. An interaction
 * timing with no page load around it puts the element's description there
 * instead, so anything that is not a route is removed.
 */
export function scrubTraceHeader(header: TraceHeader): void {
  const name = header.transaction;
  if (typeof name === "string" && name.startsWith("/")) scrubServerTraceHeader(header);
  else delete header.transaction;
}
