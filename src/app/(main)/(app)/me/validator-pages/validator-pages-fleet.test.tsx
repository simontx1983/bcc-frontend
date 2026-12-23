/**
 * /me/validator-pages: the "Your validators" strip appears from two claimed
 * validators, sits above the owned-pages list, and never appears on the
 * empty or error states. The page runs for real against a stubbed
 * `getMeValidatorPages`. Fixtures only.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";

const getMeValidatorPages = vi.hoisted(() => vi.fn());
const getMyValidatorTeams = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const session = vi.hoisted(() => ({ value: { bccToken: "t" } as { bccToken: string } | null }));

vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({ getMeValidatorPages }));
vi.mock("@/lib/api/validator-team-endpoints", () => ({ getMyValidatorTeams }));
// The dashboard's description editor has its own tests; here it stays loading.
vi.mock("@/lib/api/me-operator-profile-endpoints", () => ({
  getMeOperatorProfileAsClient: () => new Promise(() => {}),
  updateMeOperatorBioAsClient: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh, replace: vi.fn(), prefetch: vi.fn() }),
}));

import { BccApiError } from "@/lib/api/types";

import ValidatorPagesDashboard from "./page";

beforeEach(() =>
  getMyValidatorTeams.mockResolvedValue({ items: [], pagination: { next_cursor: null, has_more: false } }),
);

afterEach(() => {
  cleanup();
  getMeValidatorPages.mockReset();
  getMyValidatorTeams.mockReset();
  refresh.mockReset();
  session.value = { bccToken: "t" };
});

function row(over: Partial<MeValidatorPageRow> = {}): MeValidatorPageRow {
  return {
    claim_role: "operator",
    claim_status: "verified",
    page_id: 40,
    page_slug: "figment",
    chain: { slug: "cosmoshub", name: "Cosmos Hub", type: "cosmos" },
    validator: { id: 7, moniker: "Figment", operator_address: "cosmosvaloper1abc" },
    chain_reported_status: "active",
    ...over,
  };
}

const second = () =>
  row({
    page_id: 41,
    page_slug: "chorus-one",
    chain: { slug: "osmosis", name: "Osmosis", type: "cosmos" },
    validator: { id: 8, moniker: "Chorus One", operator_address: "osmovaloper1def" },
  });

async function renderPage() {
  const page = await ValidatorPagesDashboard();
  return render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
}

describe("/me/validator-pages: the fleet strip", () => {
  it("one claimed validator: the page is as it was, with no strip", async () => {
    getMeValidatorPages.mockResolvedValue({ items: [row()], total: 1 });
    await renderPage();
    expect(screen.queryByRole("heading", { name: "Your validators" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Owned validator pages" })).toBeInTheDocument();
  });

  it("a lockout reads LOCKED OUT, on the row and in the strip", async () => {
    getMeValidatorPages.mockResolvedValue({
      items: [row({ chain_reported_status: "jailed" }), second()],
      total: 2,
    });
    await renderPage();
    expect(screen.getByText("CHAIN REPORTED: LOCKED OUT")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/jailed/i);
  });

  it("two claimed validators: the strip shows, before the owned-pages heading in document order", async () => {
    getMeValidatorPages.mockResolvedValue({ items: [row(), second()], total: 2 });
    await renderPage();
    const fleet = screen.getByRole("heading", { name: "Your validators" });
    const owned = screen.getByRole("heading", { name: "Owned validator pages" });
    expect(fleet.compareDocumentPosition(owned) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The strip's tiles and the chain sections below it name the same chains.
    expect(screen.getAllByText("Cosmos Hub").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Osmosis").length).toBeGreaterThanOrEqual(2);
  });

  it("an owner gets the description editor; a member who only helps run a page does not", async () => {
    const editor = () => screen.queryByRole("heading", { name: "Your description" });
    getMeValidatorPages.mockResolvedValue({ items: [row()], total: 1 });
    await renderPage();
    expect(editor()).toBeInTheDocument();
    cleanup();
    getMeValidatorPages.mockResolvedValue({ items: [row({ relationship: "team_member" })], total: 1 });
    await renderPage();
    expect(editor()).toBeNull();
  });

  it("a read failure shows the error line and no strip", async () => {
    getMeValidatorPages.mockRejectedValue(new Error("boom"));
    await renderPage();
    expect(screen.getByText(/Couldn.t load your validator pages/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your validators" })).toBeNull();
  });

  it("no claimed validators: the empty state and no strip", async () => {
    getMeValidatorPages.mockResolvedValue({ items: [], total: 0 });
    await renderPage();
    expect(screen.getByText("You have not claimed a validator page yet.")).toBeInTheDocument();
    expect(screen.getByText(/One account can run several pages; each is claimed on its own\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Learn more about claiming" })).toHaveAttribute(
      "href",
      "/who-we-are#how-claiming-works",
    );
    expect(screen.queryByRole("heading", { name: "Your validators" })).toBeNull();
  });
});

describe("/me/validator-pages: the counts at the top", () => {
  const counts = () => screen.queryByText(/\bCLAIMED\b/);

  it("a failed read shows no count at all, not a zero", async () => {
    getMeValidatorPages.mockRejectedValue(new Error("boom"));
    await renderPage();
    expect(counts()).toBeNull();
    expect(document.body).not.toHaveTextContent(/\d+ CHAINS?\b/);
    expect(screen.queryByText("You have not claimed a validator page yet.")).toBeNull();
  });

  it("a read that worked keeps them, a true zero included", async () => {
    getMeValidatorPages.mockResolvedValue({ items: [row(), second()], total: 2 });
    await renderPage();
    expect(counts()).toHaveTextContent("2 CLAIMED // 2 CHAINS");
    cleanup();
    getMeValidatorPages.mockResolvedValue({ items: [], total: 0 });
    await renderPage();
    expect(counts()).toHaveTextContent("0 CLAIMED // 0 CHAINS");
  });
});

describe("/me/validator-pages: trying a failed read again", () => {
  const retry = () => screen.queryByRole("button", { name: "Retry" });
  const tree = async (client: QueryClient) => (
    <QueryClientProvider client={client}>{await ValidatorPagesDashboard()}</QueryClientProvider>
  );

  it("Retry runs the server read again, once per failure, and again after a second failure", async () => {
    getMeValidatorPages.mockRejectedValue(new Error("boom"));
    const client = new QueryClient();
    const view = render(await tree(client));
    expect(screen.getByRole("alert")).toHaveTextContent(/Your claims are unaffected/);
    fireEvent.click(retry()!);
    fireEvent.click(retry()!);
    expect(refresh).toHaveBeenCalledTimes(1);

    // The new server render failed too: the button works again.
    view.rerender(await tree(client));
    fireEvent.click(retry()!);
    expect(refresh).toHaveBeenCalledTimes(2);

    // This one worked: the failure is gone and the pages are there.
    getMeValidatorPages.mockResolvedValue({ items: [row()], total: 1 });
    view.rerender(await tree(client));
    expect(retry()).toBeNull();
    expect(screen.getByText("Figment")).toBeInTheDocument();
  });

  it.each(["bcc_unauthorized", "bcc_token_expired", "bcc_token_invalid"])(
    "an expired sign-in (%s) says so and keeps Retry: the sign-in can recover meanwhile",
    async (code) => {
      getMeValidatorPages.mockRejectedValue(new BccApiError(code, "raw", 401, null));
      await renderPage();
      expect(screen.getByText(/Your session expired\. Sign in again/)).toBeInTheDocument();
      expect(retry()).toBeInTheDocument();
    },
  );

  it("a refusal has no Retry, because the same read is refused again", async () => {
    getMeValidatorPages.mockRejectedValue(new BccApiError("bcc_permission_denied", "raw", 403, null));
    await renderPage();
    expect(screen.getByRole("alert")).toHaveTextContent(/Your claims are unaffected/);
    expect(retry()).toBeNull();
  });
});
