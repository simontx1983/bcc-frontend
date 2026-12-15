import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MyValidatorTeams, MY_TEAMS_COPY } from "@/components/validator-team/MyValidatorTeams";
import { BccApiError } from "@/lib/api/types";

const list = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/validator-team-endpoints", () => ({ getMyValidatorTeams: (...args: unknown[]) => list(...args) }));

beforeEach(() => list.mockReset());
afterEach(cleanup);

const FIRST = { membership_id: 103, page: { page_id: 40, title: "First validator", slug: "first" }, role: "administrator" };
const SECOND = { membership_id: 102, page: { page_id: 41, title: "Second validator", slug: "second" }, role: "representative" };
const page = (items: unknown[], next: string | null = null) => ({ items, pagination: { next_cursor: next, has_more: next !== null } });
const unavailable = () => new BccApiError("bcc_unavailable", "private server detail", 503, null);

function show() {
  const qc = new QueryClient();
  return render(<QueryClientProvider client={qc}><MyValidatorTeams /></QueryClientProvider>);
}

describe("Active validator teams", () => {
  it("uses the server cursor and roles, appends the next page and links to each team", async () => {
    list.mockResolvedValueOnce(page([FIRST], "next-page")).mockResolvedValue(page([SECOND]));
    show();
    await screen.findByText("First validator");
    expect(screen.getByRole("link")).toHaveAccessibleName("Manage team for First validator");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/me/validator-pages/40/team");
    expect(screen.getByText("ADMINISTRATOR")).toBeInTheDocument();
    expect(list).toHaveBeenNthCalledWith(1, { limit: 25 }, expect.any(AbortSignal));
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: "Manage team for Second validator" })).toHaveAttribute("href", "/me/validator-pages/41/team");
    expect(list).toHaveBeenNthCalledWith(2, { cursor: "next-page", limit: 25 }, expect.any(AbortSignal));
    expect(screen.getByRole("link", { name: "Manage team for First validator" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("continues through an empty cursor page without claiming the member has no teams", async () => {
    list.mockResolvedValueOnce(page([], "filtered-page")).mockResolvedValue(page([SECOND]));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    expect(screen.queryByText(MY_TEAMS_COPY.emptyHeading)).toBeNull();
    expect(await screen.findByRole("link", { name: "Manage team for Second validator" })).toBeInTheDocument();
    expect(list).toHaveBeenNthCalledWith(2, { cursor: "filtered-page", limit: 25 }, expect.any(AbortSignal));
  });

  it("a failed next page retains loaded rows and retries that exact cursor", async () => {
    list.mockImplementation(({ cursor }: { cursor?: string }) => cursor === undefined ? Promise.resolve(page([FIRST], "retry-page")) : Promise.reject(unavailable()));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    const retry = await screen.findByRole("button", { name: "Retry" }, { timeout: 5000 });
    list.mockResolvedValue(page([SECOND]));
    fireEvent.click(retry);
    await waitFor(() => expect(screen.getByRole("link", { name: "Manage team for Second validator" })).toBeInTheDocument(), { timeout: 5000 });
    expect(screen.getByRole("link", { name: "Manage team for First validator" })).toBeInTheDocument();
    for (const [params] of list.mock.calls.slice(1)) expect(params).toEqual({ cursor: "retry-page", limit: 25 });
    expect(screen.queryByText("private server detail")).toBeNull();
  });
});
