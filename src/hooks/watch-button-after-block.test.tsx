/**
 * A watch button stops saying "Watching" once its member is blocked.
 *
 * The server ends the watch with the block. Its answer was "not watching"
 * before the watch and is "not watching" after the block, so the answer never
 * changes, and the button kept the outcome of its own press until a reload.
 *
 * The real hooks and button; only the requests are mocked.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CardKind, ViewerWatch } from "@/lib/api/types";

const h = vi.hoisted(() => ({ watchCard: vi.fn(), unwatchCard: vi.fn(), blockUser: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/watching-endpoints", () => ({
  watchCard: (...a: unknown[]) => h.watchCard(...a),
  unwatchCard: (...a: unknown[]) => h.unwatchCard(...a),
}));
vi.mock("@/lib/api/blocks-endpoints", () => ({
  blockUser: (...a: unknown[]) => h.blockUser(...a),
  unblockUser: vi.fn(),
  getMyBlocks: vi.fn(),
}));

const { useBlockUser } = await import("@/hooks/useBlocks");
const { useViewerWatch } = await import("@/hooks/useViewerWatch");

const WATCH: ViewerWatch = { follow_id: 9100, source: "peepso" };

function Button({ kind = "member", id = 42, server }: { kind?: CardKind; id?: number; server: ViewerWatch | null }) {
  const watch = useViewerWatch({ card_kind: kind, id, viewer_is_watching: server !== null, viewer_watch: server });
  return (
    <>
      <button type="button" onClick={watch.toggle}>{watch.watching ? "Watching" : "Watch"}</button>
      {watch.error !== null && <p role="status">{watch.error}</p>}
    </>
  );
}

function BlockButton({ userId }: { userId: number }) {
  const block = useBlockUser();
  return <button type="button" onClick={() => block.mutate(userId)}>{block.isError ? "Block failed" : block.isSuccess ? "Blocked" : "Block"}</button>;
}

let qc: QueryClient;
const page = (button: React.ReactNode, blocks = 42) => (
  <QueryClientProvider client={qc}>
    {button}
    <BlockButton userId={blocks} />
  </QueryClientProvider>
);
const shown = () => screen.getAllByRole("button")[0]?.textContent;
async function press(name: string, then: string) {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  await screen.findByRole("button", { name: then });
}

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.watchCard.mockReset().mockResolvedValue({ item: { follow_id: 9100, follow_source: "peepso" } });
  h.unwatchCard.mockReset();
  h.blockUser.mockReset().mockResolvedValue({ ok: true, user_id: 42, state: "created" });
});
afterEach(() => {
  cleanup();
  qc.clear();
});

describe("a watch button after a block", () => {
  it("goes back to Watch when the member was watched and then blocked", async () => {
    render(page(<Button server={null} />));
    await press("Watch", "Watching");
    await press("Block", "Blocked");
    expect(shown()).toBe("Watch");
  });

  it("goes back to Watch when the page itself said Watching", async () => {
    render(page(<Button server={WATCH} />));
    await press("Block", "Blocked");
    expect(shown()).toBe("Watch");
  });

  it("goes back to Watch when the page's answer changed before the block", async () => {
    const view = render(page(<Button server={null} />));
    view.rerender(page(<Button server={WATCH} />));
    expect(shown()).toBe("Watching");
    await press("Block", "Blocked");
    expect(shown()).toBe("Watch");
  });

  it("can be pressed again afterwards, and a new answer of the server still counts", async () => {
    const view = render(page(<Button server={null} />));
    await press("Watch", "Watching");
    await press("Block", "Blocked");
    await press("Watch", "Watching");
    await press("Blocked", "Blocked");
    await waitFor(() => expect(shown()).toBe("Watch"));
    view.rerender(page(<Button server={WATCH} />));
    expect(shown()).toBe("Watching");
  });

  it("drops the sentence of a watch that failed", async () => {
    h.watchCard.mockRejectedValue(new Error("offline"));
    render(page(<Button server={null} />));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Watch" })); });
    expect(await screen.findByRole("status")).toBeTruthy();
    await press("Block", "Blocked");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stays when the block fails", async () => {
    h.blockUser.mockRejectedValue(new Error("offline"));
    render(page(<Button server={null} />));
    await press("Watch", "Watching");
    await press("Block", "Block failed");
    expect(shown()).toBe("Watching");
  });

  it("stays when somebody else is blocked", async () => {
    render(page(<Button server={WATCH} />, 43));
    await press("Block", "Blocked");
    expect(shown()).toBe("Watching");
  });

  it("stays on a page that has the same number as the blocked member", async () => {
    render(page(<Button kind="validator" server={WATCH} />));
    await press("Block", "Blocked");
    expect(shown()).toBe("Watching");
  });
});
