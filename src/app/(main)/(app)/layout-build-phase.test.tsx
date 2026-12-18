/**
 * The (app) layout skips the right rail's server reads during `next build`.
 *
 * The build renders this layout for every page under it that it tries to
 * prerender, several at a time in each worker, and keeps none of them:
 * each page turns dynamic at the root layout's session read. With the reads
 * on, every build asked WordPress for both lists once per page. At request
 * time, and in any other phase, the layout starts both reads as before.
 *
 * Only the network is faked. The seeds and the endpoint wrappers are real,
 * so this holds whatever the wrappers are called.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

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
