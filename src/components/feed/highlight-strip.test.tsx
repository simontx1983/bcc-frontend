/**
 * "What to know" at the head of the Signals tab: dismissing a card, and the
 * width of the cards. The columns themselves are a matter for a browser; here
 * is only that they follow the list and not the window.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { HighlightItem } from "@/lib/api/types";

const api = vi.hoisted(() => ({ get: vi.fn(), dismiss: vi.fn() }));
vi.mock("@/lib/api/highlights-endpoints", () => ({
  getHighlights: () => api.get(),
  dismissHighlight: (id: string) => api.dismiss(id),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 1 } } }),
  getSession: () => Promise.resolve({ user: { id: 1 } }),
}));

const { HighlightStrip } = await import("@/components/feed/HighlightStrip");

const card = (id: string, slot: HighlightItem["slot"]): HighlightItem => ({
  id, slot, category: "x", title: `Title ${id}`, body: `Body ${id}`,
  cta: { label: "See", href: `/v/${id}` },
  actions: { dismiss: { href: "/x", method: "POST" } } as unknown as HighlightItem["actions"],
});
const CARDS = [card("a", "negative"), card("b", "positive"), card("c", "external")];

async function show(items = CARDS) {
  api.get.mockResolvedValue({ items });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><HighlightStrip /></QueryClientProvider>);
  await screen.findByRole("region", { name: "What to know" });
  return client;
}
const shown = () => screen.queryAllByRole("listitem").map((li) => li.getAttribute("aria-labelledby"))
  .map((id) => document.getElementById(id ?? "")?.textContent);
const cross = (id: string) => screen.getByRole("button", { description: `Title ${id}` });

beforeEach(() => { api.dismiss.mockResolvedValue({ status: "dismissed" }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("says which card a button or link belongs to", async () => {
  await show();
  expect(cross("b")).toHaveAccessibleName("Dismiss highlight");
  expect(screen.getByRole("link", { description: "Title c" })).toHaveAttribute("href", "/v/c");
});

it("a dismissed card leaves, and the keyboard goes on at the card in its place", async () => {
  await show();
  cross("b").focus();
  fireEvent.click(cross("b"));
  await waitFor(() => expect(shown()).toEqual(["Title a", "Title c"]));
  expect(document.activeElement).toBe(screen.getAllByRole("listitem")[1]);
});

it.each([[["a"]], [["a", "b"]]])("cards the server refuses to dismiss come back, readable and usable: %s", async (ids) => {
  let refuse = () => {};
  const answer = new Promise((_resolve, reject) => { refuse = () => reject(new Error("no")); });
  api.dismiss.mockReturnValue(answer);
  await show();
  for (const id of ids) fireEvent.click(cross(id));
  await waitFor(() => expect(shown()).toHaveLength(3 - ids.length));
  await act(async () => { refuse(); await answer.catch(() => {}); });
  await waitFor(() => expect(shown()).toEqual(["Title a", "Title b", "Title c"]));
  await waitFor(() => {
    for (const li of screen.getAllByRole("listitem")) expect(li.className).not.toContain("opacity-0");
  });
  for (const id of ids) expect(cross(id)).toBeEnabled();
});

it("cards already shown stay when a later read fails", async () => {
  const client = await show();
  api.get.mockRejectedValue(new Error("no"));
  // The list hears about it a tick later.
  await act(async () => { await client.refetchQueries(); await new Promise((r) => setTimeout(r, 20)); });
  expect(client.getQueryState(["me", "highlights"])?.status).toBe("error");
  expect(shown()).toHaveLength(3);
});

it("the columns follow the list's width, not the window's", async () => {
  await show();
  const { className } = screen.getByRole("list");
  expect(className).toContain("auto-fit");
  expect(className).not.toMatch(/\b(sm|md|lg|xl):grid-cols/);
});
