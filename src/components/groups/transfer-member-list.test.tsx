/**
 * Handing over a community: the list of members to pick from. When it can't be
 * read there is a Retry, and while it isn't complete it says how to get more.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { BccApiError, type GroupDetailResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", async (orig) => ({ ...(await orig<object>()), bccFetchAsClient: read }));

import { GroupTransferOwnership } from "@/components/groups/GroupTransferOwnership";

const MORE = "Don't see them? Load more members.";
const FAILED = "Couldn't load the member list.";
const failure = () => new BccApiError("bcc_unavailable", "raw", 503, null);
const page = (name: string, offset: number, has_more: boolean) => ({
  items: [{ id: offset + 1, handle: name.toLowerCase(), display_name: name, role: "member" }],
  pagination: { offset, limit: 24, total: 2, has_more },
});
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GroupTransferOwnership group={{ id: 52, name: "Night Shift", type: "user" } as unknown as GroupDetailResponse} />
    </QueryClientProvider>,
  );
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  cleanup();
  read.mockReset();
});

it("a list that can't be read has a Retry that reads it", async () => {
  read.mockRejectedValueOnce(failure()).mockResolvedValue(page("Ada", 0, false));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILED);
  press("Retry");
  expect(await screen.findByRole("option", { name: "Ada (@ada)" })).toBeInTheDocument();
  expect(screen.queryByText(FAILED)).toBeNull();
});

it("says how to get more names, until all of them are there", async () => {
  read.mockResolvedValueOnce(page("Ada", 0, true)).mockResolvedValueOnce(page("Ben", 24, false));
  show();
  expect(await screen.findByText(MORE)).toBeInTheDocument();
  press("MORE MEMBERS");
  expect(await screen.findByRole("option", { name: "Ben (@ben)" })).toBeInTheDocument();
  expect(screen.queryByText(MORE)).toBeNull();
});

it("when the next names fail, Retry asks for those and keeps the first", async () => {
  read
    .mockResolvedValueOnce(page("Ada", 0, true))
    .mockRejectedValueOnce(failure())
    .mockResolvedValueOnce(page("Ben", 24, false));
  show();
  await screen.findByText(MORE);
  press("MORE MEMBERS");
  await screen.findByText(FAILED);
  expect(screen.getByRole("option", { name: "Ada (@ada)" })).toBeInTheDocument();
  press("Retry");
  expect(await screen.findByRole("option", { name: "Ben (@ben)" })).toBeInTheDocument();
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
  expect(read.mock.calls[2]![0]).toContain("offset=24");
});
