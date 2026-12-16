/**
 * Source guards for the link flow's return path.
 *
 * The one-time ticket lives in the URL fragment, which a server redirect
 * discards. So no layout or page on the way to /connect/return may redirect
 * or read the server session, and the link flow must never point at a route
 * that does (`/u/me` does: it keeps only `tab`).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const SRC = path.resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(path.join(SRC, rel), "utf8");

const ROUTE_FILES = [
  "app/layout.tsx",
  "app/(main)/layout.tsx",
  "app/(main)/(app)/layout.tsx",
  "app/(main)/(app)/connect/return/page.tsx",
  "components/oauth/ConnectReturn.tsx",
];

/** Strip comments so prose that mentions `redirect()` does not trip the guard. */
function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("the return route chain has no server redirect", () => {
  it.each(ROUTE_FILES.filter((f) => f !== "app/layout.tsx"))("%s", (file) => {
    const src = code(read(file));
    expect(src).not.toMatch(/\bredirect\(/);
    expect(src).not.toMatch(/\bpermanentRedirect\(/);
    expect(src).not.toMatch(/getServerSession/);
  });

  it("the guard can see a redirect (control): /u/me redirects, which is why it is not the return page", () => {
    expect(code(read("app/(main)/(app)/u/me/page.tsx"))).toMatch(/\bredirect\(/);
  });
});

describe("the link flow starts with the fixed return page", () => {
  it("both auth-url calls send return_to = origin + /connect/return and nothing else", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ auth_url: "https://p.example/x" });
    vi.resetModules();
    vi.doMock("@/lib/api/bcc-trust-client", () => ({ bccTrustFetch: fetchSpy }));
    const { getGitHubAuthUrl, getXAuthUrl } = await import("@/lib/api/oauth-endpoints");
    await getGitHubAuthUrl();
    await getXAuthUrl();
    const want = `?return_to=${encodeURIComponent(`${window.location.origin}/connect/return`)}`;
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(`/github/auth${want}`);
    expect(fetchSpy.mock.calls[1]?.[0]).toBe(`/x/auth${want}`);
    vi.doUnmock("@/lib/api/bcc-trust-client");
  });

  it("the ticket goes in the body of complete, never the URL", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ connected: true, username: "u" });
    vi.resetModules();
    vi.doMock("@/lib/api/bcc-trust-client", () => ({ bccTrustFetch: fetchSpy }));
    const { completeGitHub, completeX } = await import("@/lib/api/oauth-endpoints");
    await completeGitHub("t1");
    await completeX("t2");
    expect(fetchSpy).toHaveBeenNthCalledWith(1, "/github/complete", { method: "POST", body: { ticket: "t1" } });
    expect(fetchSpy).toHaveBeenNthCalledWith(2, "/x/complete", { method: "POST", body: { ticket: "t2" } });
    vi.doUnmock("@/lib/api/bcc-trust-client");
  });

  it("ConnectionsSection no longer parses the old outcome parameters", () => {
    const src = code(read("components/settings/ConnectionsSection.tsx"));
    expect(src).not.toMatch(/x_verified|github_verified/);
  });
});
