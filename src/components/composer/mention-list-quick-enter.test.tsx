/**
 * The "@" list is a short pause behind the typing. Enter must not mention
 * somebody from the list for the text before.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const searchMentions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/mentions-endpoints", () => ({ searchMentions }));

import { MentionPopover } from "@/components/composer/MentionPopover";

const person = (user_id: number, handle: string) => ({ user_id, handle, display_name: handle, avatar_url: "" });
const ANSWERS: Record<string, unknown[]> = {
  bo: [person(1, "bo"), person(2, "bob")],
  bob: [person(2, "bob"), person(3, "bobby")],
};
const onSelect = vi.fn();
let client: QueryClient;

const list = (query: string) => (
  <QueryClientProvider client={client}>
    <MentionPopover query={query} open listboxId="list" anchorRef={{ current: null }} onSelect={onSelect} onClose={() => {}} />
  </QueryClientProvider>
);
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
/** The pause, then the answer: the request starts only once the pause was drawn. */
const pass = async (ms: number) => {
  await wait(ms);
  await wait(1);
};
/** True when the page would still act on the key, as for a new line. */
const press = (key: string) => fireEvent.keyDown(document.body, { key });
const active = () => screen.getAllByRole("option").findIndex((row) => row.getAttribute("aria-selected") === "true");

beforeEach(() => {
  vi.useFakeTimers();
  onSelect.mockReset();
  searchMentions.mockReset().mockImplementation(async (text: string) => ({ items: ANSWERS[text] ?? [] }));
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
});

it("Enter picks nobody while the list still answers the text before, then the right member", async () => {
  const { rerender } = render(list("bo"));
  await pass(400);
  expect(screen.getAllByRole("option")).toHaveLength(2);

  rerender(list("bob"));
  await pass(100);
  // The older list is still there: Enter belongs to it, but picks nobody.
  expect(screen.getAllByRole("option")).toHaveLength(2);
  expect(press("Enter")).toBe(false);
  expect(onSelect).not.toHaveBeenCalled();

  await pass(400);
  press("Enter");
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect.mock.calls[0]?.[0]).toMatchObject({ handle: "bob" });
});

it("a list that has caught up starts at its first row, even at the same length", async () => {
  client.setQueryData(["mentions", "search", "bob"], ANSWERS["bob"]);
  const { rerender } = render(list("bo"));
  await pass(400);
  rerender(list("bob"));
  await pass(100);
  press("ArrowDown");
  expect(active()).toBe(1);
  await pass(400);
  expect(screen.getAllByRole("option")[1]).toHaveTextContent("bobby");
  expect(active()).toBe(0);
});

it("a space around the text doesn't hold the list back, and pressing a row always picks it", async () => {
  const { rerender } = render(list("bo"));
  await pass(400);
  rerender(list("bo "));
  press("Enter");
  expect(onSelect).toHaveBeenCalledTimes(1);

  rerender(list("bob"));
  fireEvent.click(screen.getAllByRole("option")[1]!);
  expect(onSelect).toHaveBeenCalledTimes(2);
  expect(onSelect.mock.calls[1]?.[0]).toMatchObject({ handle: "bob" });
});
