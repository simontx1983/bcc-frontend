/**
 * SeedUserQuery: the viewer's own profile page hands its server read of them
 * to the client cache, so `useUser(me)` doesn't read it again.
 *
 * Per viewer only. The component writes only for the session's own viewer,
 * never during a teardown, and never over a copy the tab already holds. One
 * test per guard, plus the two reasons it writes in a layout effect: the
 * header renders first and must still read nothing (a passive effect comes
 * too late), and the server's HTML must match the browser's first render (a
 * write during render does not).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { use } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToReadableStream } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MemberProfile } from "@/lib/api/types";

const state = vi.hoisted(() => ({
  session: {
    status: "authenticated" as "authenticated" | "unauthenticated" | "loading",
    handle: "anvil",
  },
  ending: false,
}));
const getUserAsClient = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example/wp-json/bcc/v1" } }));
vi.mock("next-auth/react", () => ({
  useSession: () =>
    state.session.status === "authenticated"
      ? { status: "authenticated", data: { user: { handle: state.session.handle } } }
      : { status: state.session.status, data: null },
}));
vi.mock("@/lib/auth/session-boundary", () => ({ isEndingSession: () => state.ending }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUserAsClient }));

const { SeedUserQuery } = await import("@/components/system/SeedUserQuery");
const { useUser, userQueryKey } = await import("@/hooks/useUser");

const PROFILE = { handle: "anvil", display_name: "Anvil", avatar_url: "https://img.example/a.png" } as unknown as MemberProfile;
const KEY = userQueryKey("anvil");

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderSeed(qc: QueryClient, readAt: number, handle = "anvil") {
  return render(
    <QueryClientProvider client={qc}>
      <SeedUserQuery handle={handle} profile={PROFILE} readAt={readAt} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  state.session = { status: "authenticated", handle: "anvil" };
  state.ending = false;
  getUserAsClient.mockReset();
  getUserAsClient.mockReturnValue(new Promise(() => {}));
});

afterEach(cleanup);

describe("SeedUserQuery writes the viewer's own profile", () => {
  it("under useUser's key, stamped with the server's read time", () => {
    const qc = client();
    const readAt = Date.now() - 5_000;
    renderSeed(qc, readAt);
    expect(qc.getQueryData(KEY)).toBe(PROFILE);
    expect(qc.getQueryState(KEY)?.dataUpdatedAt).toBe(readAt);
  });

  it("a header that renders FIRST reads nothing and shows the seeded profile", async () => {
    function Header() {
      const { data } = useUser("anvil");
      return <p>{data?.display_name ?? "no profile"}</p>;
    }
    const qc = client();
    render(
      <QueryClientProvider client={qc}>
        <Header />
        <SeedUserQuery handle="anvil" profile={PROFILE} readAt={Date.now()} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Anvil")).toBeInTheDocument();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(getUserAsClient).not.toHaveBeenCalled();
  });

  it("caps the stamp at now: a server clock ahead can't make the copy look newer", () => {
    const qc = client();
    const before = Date.now();
    renderSeed(qc, before + 60_000);
    const stamped = qc.getQueryState(KEY)?.dataUpdatedAt ?? 0;
    expect(stamped).toBeGreaterThanOrEqual(before);
    expect(stamped).toBeLessThanOrEqual(Date.now());
  });
});

describe("SeedUserQuery writes nothing", () => {
  it("for a different viewer (an account switch, or a page shown again after one)", () => {
    state.session = { status: "authenticated", handle: "smith" };
    const qc = client();
    renderSeed(qc, Date.now());
    expect(qc.getQueryData(KEY)).toBeUndefined();
    expect(qc.getQueryData(userQueryKey("smith"))).toBeUndefined();
  });

  it("when this tab is signed out (a page shown again after a sign-out)", () => {
    state.session = { status: "unauthenticated", handle: "" };
    const qc = client();
    renderSeed(qc, Date.now());
    expect(qc.getQueryData(KEY)).toBeUndefined();
  });

  it("while a session teardown is running", () => {
    state.ending = true;
    const qc = client();
    renderSeed(qc, Date.now());
    expect(qc.getQueryData(KEY)).toBeUndefined();
  });

  it("over a newer copy already in the cache", () => {
    const qc = client();
    const newer = { ...PROFILE, display_name: "Anvil (newer)" } as MemberProfile;
    const now = Date.now();
    qc.setQueryData(KEY, newer, { updatedAt: now });
    renderSeed(qc, now - 1_000);
    expect(qc.getQueryData(KEY)).toBe(newer);
    expect(qc.getQueryState(KEY)?.dataUpdatedAt).toBe(now);
  });

  // Back/Forward shows the page again with its old seed. A server clock
  // ahead of the browser's can stamp that seed later than a copy this tab
  // read since; the seed only ever saves the first read.
  it("over any copy this tab already holds, even one stamped earlier than the seed", () => {
    const qc = client();
    const held = { ...PROFILE, display_name: "Anvil (read in this tab)" } as MemberProfile;
    const now = Date.now();
    qc.setQueryData(KEY, held, { updatedAt: now - 60_000 });
    renderSeed(qc, now - 1_000);
    expect(qc.getQueryData(KEY)).toBe(held);
    expect(qc.getQueryState(KEY)?.dataUpdatedAt).toBe(now - 60_000);
  });
});

/** The whole HTML of a server render stream. */
async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let html = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return html + decoder.decode();
    html += decoder.decode(value, { stream: true });
  }
}

describe("SeedUserQuery: the server's HTML and the browser's first render agree", () => {
  type SeedProps = { handle: string; profile: MemberProfile; readAt: number };

  // The same branch as Avatar: an image element with a URL, initials without.
  function Reader({ id }: { id: string }) {
    const { data } = useUser("anvil");
    const url = data?.avatar_url;
    return typeof url === "string" && url !== "" ? (
      <picture data-reader={id} data-src={url} />
    ) : (
      <span data-reader={id}>AN</span>
    );
  }

  // The feed page: on the server its own read may still be out while the
  // rest of the layout renders. In the browser its props are already there.
  function Page({ seed }: { seed: SeedProps | Promise<SeedProps> }) {
    const props = seed instanceof Promise ? use(seed) : seed;
    return <SeedUserQuery {...props} />;
  }

  // The (app) layout's order: the header, the page, then the side menu.
  function Layout({ qc, seed }: { qc: QueryClient; seed: SeedProps | Promise<SeedProps> }) {
    return (
      <QueryClientProvider client={qc}>
        <Reader id="header" />
        <Page seed={seed} />
        <Reader id="menu" />
      </QueryClientProvider>
    );
  }

  it("with the page still loading on the server: no hydration error, nothing read, then both readers show the profile", async () => {
    const seed: SeedProps = { handle: "anvil", profile: PROFILE, readAt: Date.now() };

    let release: (value: SeedProps) => void = () => {};
    const pending = new Promise<SeedProps>((resolve) => {
      release = resolve;
    });
    const rendering = renderToReadableStream(<Layout qc={client()} seed={pending} />);
    // The stream renders the side menu while the page waits for its read.
    await new Promise((r) => setTimeout(r, 0));
    release(seed);
    const stream = await rendering;
    await stream.allReady;
    const html = await readAll(stream);

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    expect(container.querySelector('[data-reader="menu"]')?.tagName).toBe("SPAN");

    const errors: unknown[] = [];
    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, <Layout qc={client()} seed={seed} />, {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(errors).toEqual([]);
    expect(getUserAsClient).not.toHaveBeenCalled();
    expect(container.querySelector('[data-reader="header"]')?.tagName).toBe("PICTURE");
    expect(container.querySelector('[data-reader="menu"]')?.tagName).toBe("PICTURE");

    act(() => root?.unmount());
    container.remove();
  });
});
