/**
 * How often the (app) layout asks WordPress for the right rail's lists: not
 * during `next build`, both for a signed-out visitor, and only the trending
 * hashtags for a signed-in one, whose browser reads the newest members.
 *
 * The build renders this layout for every page under it that it tries to
 * prerender, several at a time in each worker, and keeps none of them:
 * each page turns dynamic at the root layout's session read. With the reads
 * on, every build asked WordPress for both lists once per page.
 *
 * Only the network is faked. The seeds and the endpoint wrappers are real,
 * so this holds whatever the wrappers are called.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
const request = vi.hoisted(() => ({ cookies: [] as string[], fails: false, set: vi.fn(), redirect: vi.fn() }));

vi.mock("next/headers", () => ({
  cookies: async () => {
    if (request.fails) throw new Error("no request");
    return { getAll: () => request.cookies.map((name) => ({ name, value: "x" })), set: request.set, delete: request.set };
  },
}));
vi.mock("next/navigation", () => ({ redirect: request.redirect, permanentRedirect: request.redirect }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));
// The layout's other chrome, and the shell itself (its props are the point).
vi.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/components/celebration/CelebrationGate", () => ({ CelebrationGate: () => null }));
vi.mock("@/components/layout/MobileShell", () => ({ MobileShell: () => null }));
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: (props: Record<string, unknown> & { children: React.ReactNode }) => {
    shell.props = props;
    return <>{props.children}</>;
  },
}));

const { default: AppLayout } = await import("@/app/(main)/(app)/layout");

const network = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

function envelope(): Response {
  return new Response(
    JSON.stringify({
      data: { items: [], pagination: { page: 1, per_page: 5, total: 0, total_pages: 0 } },
      _meta: { version: "test" },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

/** The paths WordPress was asked for, without the API base. */
function pathsRead(): string[] {
  return network.mock.calls.map(([input]) => String(input).replace(/^.*\/wp-json\/bcc\/v1\//, ""));
}

/** Lets any read the render started reach the network. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  shell.props = null;
  request.cookies = [];
  request.fails = false;
  network.mockReset();
  network.mockImplementation(() => Promise.resolve(envelope()));
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the (app) layout's right-rail reads and `next build`", () => {
  it("during the build: no read, and the shell gets no seeds", async () => {
    vi.stubEnv("NEXT_PHASE", PHASE_PRODUCTION_BUILD);

    render(<AppLayout><p>page</p></AppLayout>);
    await settle();

    expect(screen.getByText("page")).toBeInTheDocument();
    expect(shell.props).not.toBeNull();
    expect(shell.props).not.toHaveProperty("trendingSeed");
    expect(shell.props).not.toHaveProperty("newestSeed");
    expect(network).not.toHaveBeenCalled();
  });

  it("control, at request time (no phase set): both reads start and the shell gets both seeds", async () => {
    vi.stubEnv("NEXT_PHASE", undefined);

    render(<AppLayout><p>page</p></AppLayout>);

    const props = shell.props as { trendingSeed?: unknown; newestSeed?: unknown };
    expect(props.trendingSeed).toBeInstanceOf(Promise);
    expect(props.newestSeed).toBeInstanceOf(Promise);
    await Promise.all([props.trendingSeed, props.newestSeed]);
    expect(network).toHaveBeenCalledTimes(2);
    expect(pathsRead().sort()).toEqual([expect.stringMatching(/^hashtags\/trending\?/), expect.stringMatching(/^members\?/)]);
  });

  it("only the build phase skips them: under the dev server both reads still start", async () => {
    vi.stubEnv("NEXT_PHASE", PHASE_DEVELOPMENT_SERVER);

    render(<AppLayout><p>page</p></AppLayout>);

    const props = shell.props as { trendingSeed?: unknown; newestSeed?: unknown };
    expect(props.trendingSeed).toBeInstanceOf(Promise);
    expect(props.newestSeed).toBeInstanceOf(Promise);
    await Promise.all([props.trendingSeed, props.newestSeed]);
    expect(network).toHaveBeenCalledTimes(2);
  });
});

describe("the (app) layout's reads and who is asking", () => {
  /** Renders the layout and waits for its reads; answers what WordPress was asked. */
  async function readsWith(...cookies: string[]): Promise<string[]> {
    vi.stubEnv("NEXT_PHASE", undefined);
    request.cookies = cookies;
    render(<AppLayout><p>page</p></AppLayout>);
    const props = shell.props as { trendingSeed?: unknown; newestSeed?: unknown };
    await Promise.all([props.trendingSeed, props.newestSeed]);
    await settle();
    return pathsRead().map((path) => path.replace(/\?.*/, "")).sort();
  }

  it("signed out: both lists, also with other cookies", async () => {
    expect(await readsWith("next-auth.csrf-token", "__Secure-next-auth.callback-url", "bcc-theme")).toEqual(["hashtags/trending", "members"]);
  });

  it.each([
    ["on http", ["next-auth.session-token"]],
    ["on https", ["__Secure-next-auth.session-token"]],
    ["split into parts", ["__Secure-next-auth.session-token.0", "__Secure-next-auth.session-token.1"]],
  ])("signed in, cookie %s: no read of the newest members", async (_name, cookies) => {
    expect(await readsWith(...cookies)).toEqual(["hashtags/trending"]);
    await expect((shell.props as { newestSeed: Promise<unknown> }).newestSeed).resolves.toBeUndefined();
  });

  it("the cookies can't be read: no read and no error, so the browser asks", async () => {
    request.fails = true;
    expect(await readsWith()).toEqual(["hashtags/trending"]);
    await expect((shell.props as { newestSeed: Promise<unknown> }).newestSeed).resolves.toBeUndefined();
  });

  it("only looks: it changes no cookie and redirects nobody (the way back to /connect/return runs through here)", async () => {
    await readsWith("__Secure-next-auth.session-token");
    expect(request.set).not.toHaveBeenCalled();
    expect(request.redirect).not.toHaveBeenCalled();
  });
});
