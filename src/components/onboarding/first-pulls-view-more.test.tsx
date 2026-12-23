/**
 * The first-watch step opens with two cards and a "View more", so a member
 * who only wants to move on reaches Continue without scrolling past twelve.
 *
 * Real step, real suggestions hook and real useWizardPulls, held above the
 * step as the wizard holds it; the requests are stand-ins, and so is the
 * card face.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Card, CardKind, HomeChain, OnboardingSuggestions } from "@/lib/api/types";

const api = vi.hoisted(() => ({ suggestions: vi.fn(), watch: vi.fn(), unwatch: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/onboarding-endpoints", () => ({ getOnboardingSuggestions: api.suggestions }));
vi.mock("@/hooks/useWatch", () => ({
  useWatchMutation: () => ({ mutate: api.watch }),
  useUnwatchMutation: () => ({ mutate: api.unwatch }),
  watchErrorCopy: () => "Couldn't update.",
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/components/cards/CardFactory", () => ({
  CardFactory: ({ card, isPulled, onPull }: { card: Card; isPulled: boolean; onPull?: (c: Card) => void }) => (
    <button type="button" data-testid="card" aria-pressed={isPulled} onClick={() => onPull?.(card)}>
      {card.name}
    </button>
  ),
}));

const { FirstPullsStep } = await import("@/components/onboarding/FirstPullsStep");
const { useWizardPulls } = await import("@/components/onboarding/useWizardPulls");

const card = (kind: CardKind, id: number): Card =>
  ({ id, name: `${kind[0]}${id}`, card_kind: kind, reputation_tier: "neutral", viewer_is_watching: false, viewer_watch: null }) as unknown as Card;
const bucket = (kind: CardKind, ids: number[]) => ids.map((id) => card(kind, id));
/** Four of each, as the server sends. */
const answer = (validators = [1, 2, 3, 4]): OnboardingSuggestions => ({
  validators: bucket("validator", validators),
  projects: bucket("project", [11, 12, 13, 14]),
  creators: bucket("creator", [21, 22, 23, 24]),
});

const onDone = vi.fn();
function Wizard() {
  const pulls = useWizardPulls();
  const [chain, setChain] = useState<HomeChain | null>(null);
  const [here, setHere] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setHere(!here)}>leave or return</button>
      {here && (
        <FirstPullsStep pulls={pulls} homeChain={chain} onSelectChain={setChain} onBack={() => {}} onDone={onDone} />
      )}
    </>
  );
}
async function start() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Wizard />
    </QueryClientProvider>,
  );
  await screen.findAllByTestId("card");
}
const names = () => screen.queryAllByTestId("card").map((el) => el.textContent);
const tap = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const more = () => screen.queryByRole("button", { name: "View more" });

beforeEach(() => {
  onDone.mockReset();
  api.suggestions.mockReset().mockImplementation(() => Promise.resolve(answer()));
  api.watch.mockReset().mockImplementation((_req: unknown, o: { onSuccess: (r: unknown) => void; onSettled: () => void }) => {
    o.onSuccess({ item: { follow_id: 900, follow_source: "peepso" } });
    o.onSettled();
  });
  api.unwatch.mockReset().mockImplementation((_req: unknown, o: { onSuccess: () => void; onSettled: () => void }) => {
    o.onSuccess();
    o.onSettled();
  });
});
afterEach(cleanup);

describe("two cards, then four more at a time", () => {
  it("starts with the first two, and the button goes once all twelve show", async () => {
    await start();
    expect(names()).toEqual(["v1", "v2"]);
    await tap("View more");
    expect(names()).toEqual(["v1", "v2", "v3", "v4", "p11", "p12"]);
    await tap("View more");
    expect(names()).toHaveLength(10);
    await tap("View more");
    expect(names()).toHaveLength(12);
    expect(more()).toBeNull();
  });

  it("two cards or fewer: no button", async () => {
    api.suggestions.mockResolvedValue({ validators: bucket("validator", [1, 2]), projects: [], creators: [] });
    await start();
    expect(names()).toEqual(["v1", "v2"]);
    expect(more()).toBeNull();
  });

  it("asks the server for nothing new", async () => {
    await start();
    await tap("View more");
    expect(api.suggestions).toHaveBeenCalledTimes(1);
  });

  it("another chain goes back to two, that chain's first; so does un-picking it", async () => {
    api.suggestions.mockImplementation((chain: HomeChain | null) =>
      Promise.resolve(answer(chain === "cosmos" ? [8, 9, 1, 2] : undefined)),
    );
    await start();
    await tap("View more");
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v8", "v9"]));
    await tap("View more");
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v1", "v2"]));
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v8", "v9"]));
  });
});

describe("a chosen card stays in view", () => {
  it("after leaving the step and after another chain, on top of the first two", async () => {
    await start();
    await tap("View more");
    await tap("p12");
    await tap("leave or return");
    await tap("leave or return");
    expect(names()).toEqual(["v1", "v2", "p12"]);
    expect(screen.getByRole("button", { name: "Continue (1 on your list)" })).toBeInTheDocument();

    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v1", "v2", "p12"]));
    // It isn't counted as one of the four.
    await tap("View more");
    expect(names()).toEqual(["v1", "v2", "v3", "v4", "p11", "p12", "p13"]);
  });

  it("even when the next chain's answer leaves it out, and it can still be undone there", async () => {
    api.suggestions.mockImplementation((chain: HomeChain | null) =>
      Promise.resolve(answer(chain === "cosmos" ? [8, 9, 5, 6] : undefined)),
    );
    await start();
    await tap("v2");
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v8", "v9", "v2"]));
    expect(screen.getByRole("button", { name: "v2" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Continue (1 on your list)" })).toBeInTheDocument();
    // Counted among the cards, and "View more" adds the answer's own.
    await tap("View more");
    expect(names()).toEqual(["v8", "v9", "v5", "v6", "p11", "p12", "v2"]);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 7 of 13 cards.");

    // Undone: it stays under the finger, and goes with the next chain.
    await tap("v2");
    expect(api.unwatch).toHaveBeenCalledTimes(1);
    expect(names()).toContain("v2");
    expect(screen.getByRole("button", { name: "Continue — skip for now" })).toBeInTheDocument();
    await tap("Osmosis");
    await waitFor(() => expect(names()).toEqual(["v1", "v2"]));
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v8", "v9"]));
  });

  it("an answer with no cards at all still shows the chosen one", async () => {
    api.suggestions.mockImplementation((chain: HomeChain | null) =>
      Promise.resolve(chain === "cosmos" ? { validators: [], projects: [], creators: [] } : answer()),
    );
    await start();
    await tap("v1");
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v1"]));
    expect(screen.queryByText("No suggestions yet")).toBeNull();
  });

  it("a choice still being saved, or one that failed, stays too", async () => {
    let fail = () => {};
    api.suggestions.mockImplementation((chain: HomeChain | null) =>
      Promise.resolve(answer(chain === "cosmos" ? [8, 9, 5, 6] : undefined)),
    );
    api.watch.mockImplementation((_req: unknown, o: { onError: (e: unknown) => void; onSettled: () => void }) => {
      fail = () => { o.onError(new Error("offline")); o.onSettled(); };
    });
    await start();
    await tap("v1");
    await tap("Cosmos");
    await waitFor(() => expect(names()).toEqual(["v8", "v9", "v1"]));
    expect(screen.getByRole("group", { name: "v1" })).toHaveTextContent("Saving…");
    await act(async () => fail());
    expect(names()).toEqual(["v8", "v9", "v1"]);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't update.");
  });

  it("undoing it there doesn't make it vanish, even while the request runs", async () => {
    await start();
    await tap("View more");
    await tap("p12");
    await tap("leave or return");
    await tap("leave or return");
    api.unwatch.mockImplementation(() => {});
    await tap("p12");
    expect(names()).toEqual(["v1", "v2", "p12"]);
    expect(api.unwatch).toHaveBeenCalledTimes(1);
  });
});

describe("while a choice is being saved", () => {
  it("says it is saving a new one and removing an old one, not the reverse", async () => {
    await start();
    let finish = () => {};
    api.watch.mockImplementation((_req: unknown, o: { onSuccess: (r: unknown) => void; onSettled: () => void }) => {
      finish = () => { o.onSuccess({ item: { follow_id: 900, follow_source: "peepso" } }); o.onSettled(); };
    });
    api.unwatch.mockImplementation(() => {});
    const card = screen.getByRole("group", { name: "v1" });

    await tap("v1");
    expect(card).toHaveTextContent("Saving…");
    expect(card).not.toHaveTextContent("Removing…");

    await act(async () => finish());
    expect(card).not.toHaveTextContent("Saving…");

    await tap("v1");
    expect(card).toHaveTextContent("Removing…");
    expect(card).not.toHaveTextContent("Saving…");
  });
});

describe("keyboard and screen readers", () => {
  it.each([
    ["a key press scrolls to it", 0, false],
    ["a click doesn't move the page", 1, true],
  ])("focus goes to the first new card: %s", async (_name, detail, preventScroll) => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    await start();
    await act(async () => void fireEvent.click(more()!, { detail }));
    const target = screen.getByRole("group", { name: "v3" });
    expect(document.activeElement).toBe(target);
    expect(focus).toHaveBeenCalledWith({ preventScroll });
    focus.mockRestore();
  });

  it("choosing a card afterwards leaves focus where it is", async () => {
    await start();
    await tap("View more");
    const p11 = screen.getByRole("button", { name: "p11" });
    p11.focus();
    await tap("p11");
    expect(document.activeElement).toBe(p11);
  });

  it("says the new number in the step's own status line, unseen, and clears it for another chain", async () => {
    await start();
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("");
    await tap("View more");
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Showing 6 of 12 cards.");
    expect(screen.getByText("Showing 6 of 12 cards.")).toHaveClass("sr-only");
    await tap("Cosmos");
    expect(status).toHaveTextContent("");
  });

  it("after the chain's own line, as a sentence of its own", async () => {
    api.suggestions.mockResolvedValue({ ...answer(), bias: { chain: "cosmos", applied_to: ["validators"] } });
    await start();
    await tap("Cosmos");
    await screen.findByText("Cosmos validators come first.");
    await tap("View more");
    expect(screen.getByRole("status").textContent).toBe("Cosmos validators come first. Showing 6 of 12 cards.");
  });
});

describe("a choice that keeps saving", () => {
  const LINE = "This is taking longer than usual.";
  type Handlers = { onSuccess: (r: unknown) => void; onSettled: () => void };
  let answers: Handlers[];
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const saved = () =>
    act(async () => {
      const h = answers.shift()!;
      h.onSuccess({ item: { follow_id: 900, follow_source: "peepso" } });
      h.onSettled();
    });
  beforeEach(async () => {
    answers = [];
    api.watch.mockImplementation((_req: unknown, h: Handlers) => void answers.push(h));
    await start();
    vi.useFakeTimers();
  });
  afterEach(() => void vi.useRealTimers());

  it("holds Continue for ten seconds, then lets the member go on", async () => {
    await tap("v1");
    await wait(9_900);
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(screen.queryByText(LINE)).toBeNull();

    await wait(200);
    expect(screen.getByText(LINE)).toHaveAttribute("role", "alert");
    await tap("Continue anyway");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("counts each wait on its own", async () => {
    await tap("v1");
    await wait(6_000);
    await saved();
    await tap("v2");
    await wait(6_000);
    expect(screen.queryByText(LINE)).toBeNull();
    await wait(4_100);
    expect(screen.getByText(LINE)).toBeInTheDocument();
  });

  it("goes back to the normal Continue when the save finishes, and starts over for the next one", async () => {
    await tap("v1");
    await wait(10_100);
    await saved();
    expect(screen.queryByText(LINE)).toBeNull();
    expect(screen.getByRole("button", { name: "Continue (1 on your list)" })).toBeEnabled();

    await tap("v2");
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    await wait(9_900);
    expect(screen.queryByText(LINE)).toBeNull();
  });
});
