// @vitest-environment node
/**
 * /no-more-messages from the visitor's side: opening changes nothing, only a
 * confirmed save says "Done", every other outcome asks for an e-mail, and
 * what is sent to WordPress is signed for this purpose and holds no address.
 */

import { createHmac } from "node:crypto";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ secret: "made-up-secret" }));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://cms.example.test" },
  serverEnv: {
    get BCC_OAUTH_BRIDGE_SECRET(): string {
      if (env.secret === "") throw new Error("Missing required env var: BCC_OAUTH_BRIDGE_SECRET.");
      return env.secret;
    },
  },
}));

import * as route from "./route";
import { networkOf } from "@/lib/no-more-messages/save";

const CODE = "0123456789ab";
const PAGE = "https://bluecollarcrypto.io/no-more-messages";

const FAILED = "That did not work.";
const WRITE = "Please write to team@bluecollarcrypto.io and we will stop.";

const fetchMock = vi.fn<typeof fetch>();
const log = vi.fn();

const ask = (query: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  new NextRequest(`${PAGE}${query}`, init);
const post = (query: string, init: { body?: BodyInit; headers?: Record<string, string> } = {}) =>
  route.POST(ask(query, { method: "POST", ...init }));

const stored = () => Response.json({ data: { saved: true }, _meta: { version: "v1" } });

/** What a visitor reads: no style, no tags. */
const text = (html: string) =>
  html
    .replace(/<head>[\s\S]*<\/head>/, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([.,])/g, "$1")
    .trim();

const hmac = (key: string, value: string) => createHmac("sha256", key).update(value).digest("hex");

beforeEach(() => {
  env.secret = "made-up-secret";
  fetchMock.mockReset().mockImplementation(async () => stored());
  log.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(log);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("opening the page", () => {
  it("shows the question and one button, and saves nothing", async () => {
    const response = route.GET(ask(`?c=${CODE}`));
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(text(html)).toBe("Blue Collar Crypto Stop messages from Blue Collar Crypto? Do not contact me again");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(`<form method="post" action="/no-more-messages?c=${CODE}">`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("needs no script, sets no cookie, is never kept and never indexed", async () => {
    const response = route.GET(ask(`?c=${CODE}`));
    const html = await response.text();

    expect(html).not.toMatch(/<script|javascript:| on[a-z]+=/i);
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect([...response.headers.keys()].filter((h) => h.startsWith("access-control"))).toEqual([]);
  });

  it("answers HEAD like GET, without the page", async () => {
    for (const query of [`?c=${CODE}`, "?c=x"]) {
      const get = route.GET(ask(query));
      const head = route.HEAD(ask(query));
      expect(head.status).toBe(get.status);
      expect([...head.headers]).toEqual([...get.headers]);
      expect(await head.text()).toBe("");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("a missing or malformed code", () => {
  const bad = [
    "",
    "?c=",
    "?c=0123456789a",
    "?c=0123456789abc",
    "?c=0123456789AB",
    "?c=0123456789ag",
    "?c=0123456789ab%0A",
    `?c=${CODE}&c=${CODE}`,
    `?c[]=${CODE}`,
    `?C=${CODE}`,
    "?c=%3Cscript%3E",
  ];

  it.each(bad)("%s: asks for an e-mail, has no button and saves nothing", async (query) => {
    for (const response of [route.GET(ask(query)), await post(query)]) {
      const html = await response.text();
      expect(response.status).toBe(400);
      expect(text(html)).toContain(WRITE);
      expect(text(html)).not.toContain(FAILED);
      expect(text(html)).not.toContain("Done");
      expect(html).not.toMatch(/<button|<script/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("pressing", () => {
  it("saves the code once and says so, without a redirect or a cookie", async () => {
    const response = await post(`?c=${CODE}`);

    expect(response.status).toBe(200);
    expect(text(await response.text())).toBe(
      "Blue Collar Crypto Done. We will not write to you again. Was this a mistake? Write to team@bluecollarcrypto.io.",
    );
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["urlencoded", new URLSearchParams({ "List-Unsubscribe": "One-Click" })],
    [
      "multipart",
      (() => {
        const form = new FormData();
        form.set("List-Unsubscribe", "One-Click");
        return form;
      })(),
    ],
  ])("takes a mail program's one press, %s", async (_name, body) => {
    const response = await post(`?c=${CODE}`, { body });

    expect(response.status).toBe(200);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({ code: CODE });
  });

  it("signs the exact body for this purpose, and keeps the code out of the address", async () => {
    await post(`?c=${CODE}`);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    const time = headers.get("X-Bcc-Site-Timestamp") ?? "";
    expect(url).toBe("https://cms.example.test/wp-json/bcc/v1/no-more-messages");
    expect(Math.abs(Date.now() / 1000 - Number(time))).toBeLessThan(5);
    const signature = headers.get("X-Bcc-Site-Signature");
    expect(signature).toBe(hmac(hmac(env.secret, "bcc:no-more-messages:request:v1"), `${time}\n${String(init?.body)}`));
    expect(signature).not.toBe(hmac(env.secret, `${time}\n${String(init?.body)}`));
  });

  it("sends a fingerprint of the visitor's network and never the address", async () => {
    const from = async (address: string) => {
      await post(`?c=${CODE}`, { headers: { "x-vercel-forwarded-for": address, "x-forwarded-for": "198.51.100.1" } });
      const init = fetchMock.mock.lastCall?.[1];
      expect(JSON.stringify([init?.body, init?.headers])).not.toMatch(/203\.0\.113|198\.51\.100/);
      return (JSON.parse(String(init?.body)) as { network: string }).network;
    };

    const one = await from("203.0.113.7");
    expect(one).toMatch(/^[0-9a-f]{64}$/);
    expect(await from("203.0.113.200")).toBe(one);
    expect(await from("203.0.114.7")).not.toBe(one);
    expect(await from("not an address")).toBe("");
  });

  it.each<[string, () => Promise<Response>]>([
    ["a limit", async () => Response.json({ error: { code: "bcc_rate_limited" } }, { status: 429 })],
    ["a full list or a failed write", async () => Response.json({ error: {} }, { status: 503 })],
    ["a refused signature", async () => Response.json({ error: {} }, { status: 401 })],
    ["200 without a word about saving", async () => Response.json({ data: {} })],
    ["200 with saved as text", async () => Response.json({ data: { saved: "true" } })],
    ["200 with a page instead of JSON", async () => new Response("<html>", { status: 200 })],
    ["200 with null", async () => Response.json(null)],
    ["another success", async () => Response.json({ data: { saved: true } }, { status: 202 })],
    ["no answer in time", async () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError"))],
    ["no connection", async () => Promise.reject(new TypeError("fetch failed"))],
  ])("never says Done after %s", async (_name, wordpress) => {
    fetchMock.mockImplementation(wordpress);

    const response = await post(`?c=${CODE}`, { headers: { "x-vercel-forwarded-for": "203.0.113.7" } });
    const page = text(await response.text());

    expect(response.status).toBe(503);
    expect(page).toBe(`Blue Collar Crypto ${FAILED} ${WRITE}`);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(new RegExp(`${CODE}|203\\.0\\.113`));
  });

  it("gives up on a server that does not answer, well before the page's own 15 seconds", async () => {
    const limit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(limit.signal);
    fetchMock.mockImplementation(async (_url, init) => {
      limit.abort(new DOMException("too slow", "TimeoutError"));
      init?.signal?.throwIfAborted();
      return stored();
    });

    const response = await post(`?c=${CODE}`);

    expect(response.status).toBe(503);
    expect(text(await response.text())).toContain(FAILED);
    expect(timeout.mock.calls).toEqual([[8_000]]);
    expect(8_000).toBeLessThan(route.maxDuration * 1000);
  });

  it("does not follow a redirect of the server with the signed request", async () => {
    await post(`?c=${CODE}`);

    expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe("error");
  });

  it("without the secret it sends nothing, asks for an e-mail and names the setting in the log", async () => {
    env.secret = "";

    const response = await post(`?c=${CODE}`);

    expect(response.status).toBe(503);
    expect(text(await response.text())).toContain(WRITE);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log.mock.calls).toEqual([["[no-more-messages] not saved, BCC_OAUTH_BRIDGE_SECRET is not set"]]);
  });
});

describe("networkOf", () => {
  it.each([
    ["203.0.113.7", "203.0.113.0/24"],
    ["::ffff:203.0.113.7", "203.0.113.0/24"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1::/48"],
    ["2001:0DB8:0001::9", "2001:db8:1::/48"],
    ["2001:db8::1", "2001:db8:0::/48"],
    ["::1", "0:0:0::/48"],
    ["", null],
    ["203.0.113", null],
    ["example.test", null],
  ])("%s is in %s", (address, network) => {
    expect(networkOf(address)).toBe(network);
  });
});
