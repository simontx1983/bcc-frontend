/**
 * A signed-out visitor's Backing roster, from a seed the page did not wait
 * for.
 *
 * A direct Backing link (`/u/[handle]?tab=backing`) reads the Received
 * roster's first page on the server and hands it down as a promise:
 * StreamedAttestationRoster reads it with `use()` inside the roster's own
 * Suspense, then AttestationRoster seeds its query. These tests run that real
 * chain and the real query cache; only the wire, the avatars and the Given
 * view are faked. A validator page uses the same component, with a seed it
 * waited for (a visitor) or one it did not (a member).
 *
 *   - A seed on its way: the roster's usual loading box, then the rows, and
 *     the browser does not read them.
 *   - A seed that resolves to nothing (failed, or past its deadline): the
 *     browser reads, as with no seed.
 *   - A seed that rejects (the page's stream ended before it arrived): the
 *     browser reads, and nothing escapes the panel.
 *   - Received → Given → Received: the seed serves again, with no read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toAnonSeed, type AnonSeed } from "@/lib/api/anon-seed";
import type { AttestationRosterItem, AttestationRosterResponse } from "@/lib/api/types";

const api = vi.hoisted(() => ({ getAttestationRoster: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/lib/api/attestations-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getAttestationRoster: (...a: unknown[]) => api.getAttestationRoster(...a),
}));
vi.mock("@/components/profile/EndorsementsGivenView", () => ({
  EndorsementsGivenView: () => <p>Given view</p>,
}));

const { BackingPanel } = await import("@/components/profile/panels/BackingPanel");
const { StreamedAttestationRoster } = await import("@/components/profile/AttestationRoster");

type Seed = AnonSeed<AttestationRosterResponse>;

function row(id: number, name: string): AttestationRosterItem {
  return {
    id,
    kind: "vouch",
    attestor: {
      id: id + 100,
      handle: `attestor${id}`,
      display_name: name,
      avatar_url: "",
      reliability_standing: null,
      badges: [],
    } as AttestationRosterItem["attestor"],
    is_pre_consensus_pick: false,
    attestation_order: id,
    context_note: null,
    created_at: "2026-11-01T00:00:00Z",
    revoked_at: null,
  };
}

function roster(items: AttestationRosterItem[]): AttestationRosterResponse {
  return {
    items,
    summary: { vouch_count: items.length, stand_behind_count: 0 },
    pagination: { page: 1, per_page: 50, total_pages: 1, has_more: false },
  };
}

/** A guest's copy of the roster, read just now, from the 60 s shared cache. */
const seed = (names: string[]): Seed => toAnonSeed(roster(names.map((n, i) => row(i + 1, n))), Date.now(), 60);

/** The roster's loading box: the panel with its title and no line yet. */
const loadingBox = () => document.querySelector('article[aria-busy="true"]');

/** Rendered inside an awaited act: React 19 holds a suspension that starts
 * in a synchronous act until one is awaited. */
async function guestBacking(rosterSeed?: Promise<Seed | undefined>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <BackingPanel
          handle="dana"
          targetUserId={42}
          reputationScore={10}
          {...(rosterSeed !== undefined ? { rosterSeed } : {})}
        />
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  api.getAttestationRoster.mockReset();
  api.getAttestationRoster.mockResolvedValue(roster([row(9, "From the browser")]));
});
afterEach(cleanup);

describe("a guest's Received roster from a seed the page did not wait for", () => {
  it("on its way: the roster's loading box, then the server's rows, with no browser read", async () => {
    let arrive: (value: Seed | undefined) => void = () => {};
    const pending = new Promise<Seed | undefined>((resolve) => {
      arrive = resolve;
    });
    await guestBacking(pending);
    // The panel's own strip is there already; only the roster waits.
    expect(screen.getByRole("tab", { name: "RECEIVED" })).toBeInTheDocument();
    expect(loadingBox()).not.toBeNull();
    expect(screen.queryByText("This member has no vouches yet. Their reputation will form as they participate.")).toBeNull();

    await act(async () => {
      arrive(seed(["Ada Backer"]));
    });
    expect(await screen.findByText("Ada Backer")).toBeInTheDocument();
    expect(loadingBox()).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getAttestationRoster).not.toHaveBeenCalled();
  });

  it("resolved to nothing (the server's read failed or ran past its deadline): the browser reads, as before", async () => {
    await guestBacking(Promise.resolve(undefined));
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(api.getAttestationRoster).toHaveBeenCalledTimes(1);
  });

  it("rejected (the page's stream ended before it arrived): the browser reads, and nothing escapes the panel", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const rejected = Promise.reject(new Error("Connection closed."));
      rejected.catch(() => {});
      await guestBacking(rejected);
      expect(await screen.findByText("From the browser")).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "RECEIVED" })).toBeInTheDocument();
      expect(api.getAttestationRoster).toHaveBeenCalledTimes(1);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("Received → Given → Received: the seed serves again, with no read", async () => {
    await guestBacking(Promise.resolve(seed(["Ada Backer"])));
    expect(await screen.findByText("Ada Backer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "GIVEN" }));
    expect(screen.getByText("Given view")).toBeInTheDocument();
    expect(screen.queryByText("Ada Backer")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("tab", { name: "RECEIVED" }));
    });
    expect(screen.getByText("Ada Backer")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getAttestationRoster).not.toHaveBeenCalled();
  });

  it("no seed (a member, or another tab first): the browser reads, as before", async () => {
    await guestBacking();
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(api.getAttestationRoster).toHaveBeenCalledTimes(1);
  });
});

describe("a validator page's roster", () => {
  const page = (rosterSeed: Seed | Promise<Seed | undefined>) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StreamedAttestationRoster
        targetKind="validator_card"
        targetId={42}
        emptyState={{ body: "No vouches yet." }}
        seed={rosterSeed}
      />
    </QueryClientProvider>
  );

  it("a visitor's seed, waited for: the rows are in the page's first HTML", () => {
    const html = renderToString(page(seed(["Ada Backer"])));
    expect(html).toContain("Ada Backer");
    expect(html).not.toContain('aria-busy="true"');
  });

  it("a member's seed, not waited for: the rows arrive, with no browser read", async () => {
    await act(async () => {
      render(page(Promise.resolve(seed(["Ada Backer"]))));
    });
    expect(await screen.findByText("Ada Backer")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getAttestationRoster).not.toHaveBeenCalled();
  });

  it("a member the copy doesn't fit: one browser read", async () => {
    await act(async () => {
      render(page(Promise.resolve(undefined)));
    });
    expect(await screen.findByText("From the browser")).toBeInTheDocument();
    expect(api.getAttestationRoster).toHaveBeenCalledTimes(1);
  });
});
