/**
 * The reports queue's keyboard mark and its UNDO notice, on the real hooks:
 * only the three requests are stand-ins.
 *
 * The mark belongs to a report, not to a place in the list, so a report that
 * arrives while staff read another one never slips under H, D or R. One press
 * is one decision. The notice stays until its own answer has been read, and
 * never closes the notice of a later decision.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type ModerationAction, type ModerationReportItem } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));

const UNDO_SECONDS = 30;

const server = vi.hoisted(() => ({
  /** Report ids per page, newest first, as the server lists them. */
  pages: [[]] as number[][],
  hidden: new Set<number>(),
  decided: [] as string[],
  /** What the server does to its list when a decision arrives. */
  onDecision: (() => {}) as (id: number) => void,
  /** An answer to a decision waits for this. */
  gate: Promise.resolve(),
  answerUndo: [] as Array<{ ok: () => void; refuse: (code: string) => void }>,
}));

vi.mock("@/lib/api/admin-reports-endpoints", () => ({
  getAdminReports: ({ page = 1 }: { page?: number }) =>
    Promise.resolve({
      items: (server.pages[page - 1] ?? []).map(report),
      pagination: {
        page,
        per_page: 20,
        total: server.pages.flat().length,
        total_pages: server.pages.length,
      },
    }),
  resolveAdminReport: (id: number, action: ModerationAction) => {
    server.decided.push(`${action} ${id}`);
    server.onDecision(id);
    return server.gate.then(() => ({
      ok: true,
      report_id: id,
      action,
      undo: {
        token: `token-${id}`,
        expires_at: new Date(Date.now() + UNDO_SECONDS * 1000).toISOString(),
        ttl_seconds: UNDO_SECONDS,
      },
    }));
  },
  undoAdminReport: () =>
    new Promise((resolve, reject) => {
      server.answerUndo.push({
        ok: () => resolve({ ok: true }),
        refuse: (code) => reject(new BccApiError(code, "refused", 409, null)),
      });
    }),
}));

import { ModerationQueue } from "@/components/admin/ModerationQueue";

function report(id: number): ModerationReportItem {
  return {
    id,
    status: 0,
    status_label: "Pending",
    reason_code: "spam",
    comment: "",
    created_at: "2026-10-31T00:00:00Z",
    reporter: { user_id: 3, handle: "sample-ines", display_name: "Ines", profile_url: "" },
    target: {
      target_kind: "feed_item",
      target_id: 500 + id,
      preview: `Post ${id}`,
      post_kind: "status",
      post_url: "",
      author_id: 9,
      posted_at: "2026-10-31T00:00:00Z",
    },
    currently_hidden: server.hidden.has(id),
  } as ModerationReportItem;
}

let client: QueryClient;

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function openQueue(...pages: number[][]) {
  server.pages = pages;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ModerationQueue />
    </QueryClientProvider>,
  );
  await pass(1);
}

/** The list is read again, as it is when staff come back to the tab. */
async function readAgain(...pages: number[][]) {
  server.pages = pages;
  await act(async () => void client.invalidateQueries({ queryKey: ["admin", "reports"] }));
  await pass(1);
}

async function press(key: string, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(document.body, { key, ...init });
  await pass(1);
}

/** The decided report leaves the list, as it does on the Pending filter. */
const takeOut = (...also: number[]) => (id: number) => {
  server.pages = server.pages.map((page) => page.filter((n) => n !== id && !also.includes(n)));
};

/** Answers to decisions wait until the returned function is called. */
function holdAnswers(): () => void {
  let open = () => {};
  server.gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  return () => open();
}

const chooseStatus = (label: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: /status/i }), {
    target: { value: label.toLowerCase() },
  });

const marked = () =>
  screen
    .queryAllByRole("listitem")
    .filter((row) => row.tabIndex === 0)
    .map((row) => Number(/report #(\d+)/.exec(row.textContent ?? "")?.[1]));

const notice = () => screen.queryByLabelText(/undo within/i)?.textContent ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = vi.fn();
  server.hidden.clear();
  server.decided = [];
  server.answerUndo = [];
  server.onDecision = takeOut();
  server.gate = Promise.resolve();
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
});

describe("the mark stays on the report that was read", () => {
  it("when a new report arrives above it", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    expect(marked()).toEqual([20]);

    await readAgain([40, 30, 20, 10]);
    expect(marked()).toEqual([20]);

    await press("h");
    expect(server.decided).toEqual(["hide 20"]);
  });

  it("also the first one, before any key was pressed", async () => {
    await openQueue([30, 20]);
    await readAgain([40, 30, 20]);

    await press("d");
    expect(server.decided).toEqual(["dismiss 30"]);
  });

  it("also when it was marked with the mouse", async () => {
    await openQueue([30, 20, 10]);
    fireEvent.click(screen.getByText("Post 10"));
    await readAgain([50, 40, 30, 20, 10]);
    expect(marked()).toEqual([10]);
  });

  it("and J and K go on from there", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    await readAgain([40, 30, 20, 10]);
    await press("j");
    expect(marked()).toEqual([10]);
    await press("k");
    await press("k");
    expect(marked()).toEqual([30]);
    await press("k");
    expect(marked()).toEqual([40]);
  });
});

describe("the marked report is gone because someone else dealt with it", () => {
  it("nothing is marked and no key decides, until J or K chooses a report", async () => {
    await openQueue([40, 30, 20, 10]);
    await press("j");
    await readAgain([40, 20, 10]);

    expect(marked()).toEqual([]);
    await press("h");
    await press("d");
    expect(server.decided).toEqual([]);

    await press("j");
    expect(marked()).toEqual([20]);
  });

  it("K goes to the report above the gap", async () => {
    await openQueue([40, 30, 20, 10]);
    await press("j");
    await press("j");
    await readAgain([50, 40, 30, 10]);
    await press("k");
    expect(marked()).toEqual([30]);
  });

  it("J goes to the report below the gap, also when new ones arrived above in the meantime", async () => {
    await openQueue([40, 30, 20, 10]);
    await press("j");
    await readAgain([40, 20, 10]);
    await readAgain([60, 50, 40, 20, 10]);
    expect(marked()).toEqual([]);
    await press("j");
    expect(marked()).toEqual([20]);
  });

  it("also when it had been chosen with J while the decision before it was on its way", async () => {
    await openQueue([40, 30, 20, 10]);
    const answer = holdAnswers();
    await press("h");
    await press("j");
    expect(marked()).toEqual([30]);
    answer();
    await pass(1);
    expect(marked()).toEqual([30]);

    await readAgain([20, 10]);
    expect(marked()).toEqual([]);
    expect(server.decided).toEqual(["hide 40"]);
  });

  it("also when it had been decided here, and another report was chosen before it left", async () => {
    await openQueue([40, 30, 20, 10]);
    server.onDecision = () => {}; // the next list still holds it
    await press("h");
    await press("j");
    await readAgain([20, 10]);
    expect(marked()).toEqual([]);
  });

  it("a list read once more in between changes nothing", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    await readAgain([30, 10]);
    await readAgain([30, 10]);
    expect(marked()).toEqual([]);
    await press("j");
    expect(marked()).toEqual([10]);
  });
});

describe("after one's own decision", () => {
  it("the mark goes to the next report", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    await press("h");
    expect(marked()).toEqual([10]);
  });

  it("to the next one also when a new report arrived at the same moment", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    server.onDecision = () => {
      server.pages = [[40, 30, 10]];
    };
    await press("h");
    expect(marked()).toEqual([10]);
  });

  it("past other reports about the same post, which the server closed with it", async () => {
    await openQueue([40, 30, 20, 10]);
    await press("j");
    server.onDecision = takeOut(20);
    await press("h");
    expect(marked()).toEqual([10]);
  });

  it("from the last report on a page to the one that moves up from the next page", async () => {
    await openQueue([30, 20], [10]);
    await press("j");
    server.onDecision = () => {
      server.pages = [[30, 10]];
    };
    await press("d");
    expect(marked()).toEqual([10]);
  });

  it("from the last report of all to the first", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    await press("j");
    await press("d");
    expect(marked()).toEqual([30]);
  });
});

it.each(["All", "Dismissed"])(
  "under %s a decided report stays, so its later leaving marks nothing",
  async (status) => {
    server.hidden = new Set([20]);
    server.onDecision = () => {};
    await openQueue([20, 10]);
    chooseStatus(status);
    await pass(1);
    await press("r");
    expect(server.decided).toEqual(["restore 20"]);
    expect(marked()).toEqual([20]);

    await readAgain([40, 30]);
    expect(marked()).toEqual([]);
  },
);

it("under Resolved a restored report leaves, and the mark goes to the next one", async () => {
  server.hidden = new Set([20]);
  await openQueue([20, 10]);
  chooseStatus("Resolved");
  await pass(1);
  await press("r");
  expect(marked()).toEqual([10]);
});

it("another page starts on its first report", async () => {
  await openQueue([40, 30], [20, 10]);
  await press("j");
  fireEvent.click(screen.getByRole("button", { name: /next/i }));
  await pass(1);
  expect(marked()).toEqual([20]);
});

describe("one press is one decision", () => {
  it.each([
    ["h", "hide 30"],
    ["d", "dismiss 30"],
    ["r", "restore 30"],
  ])("holding %s down decides one report", async (key, decision) => {
    server.hidden = new Set([30, 20, 10]);
    await openQueue([30, 20, 10]);
    await press(key);
    await press(key, { repeat: true });
    await press(key, { repeat: true });
    expect(server.decided).toEqual([decision]);
    expect(marked()).toEqual([20]);

    // Control: a new press decides the next one.
    await press(key);
    expect(server.decided).toHaveLength(2);
  });

  it("holding J still runs down the list", async () => {
    await openQueue([30, 20, 10]);
    await press("j");
    await press("j", { repeat: true });
    expect(marked()).toEqual([10]);
  });
});

describe("the UNDO notice", () => {
  const undo = async () => {
    fireEvent.click(screen.getByRole("button", { name: "UNDO" }));
    await pass(1);
  };

  it("closes by itself when nobody presses UNDO", async () => {
    await openQueue([30, 20]);
    await press("h");
    await pass((UNDO_SECONDS - 1) * 1000);
    expect(notice()).toContain("REPORT #30");
    await pass(1500);
    expect(notice()).toBeNull();
  });

  it("pressed in the last second, it waits for the answer and shows it for four seconds", async () => {
    await openQueue([30, 20]);
    await press("h");
    await pass((UNDO_SECONDS - 1) * 1000 + 500);
    await undo();
    await pass(2000);
    expect(notice()).toContain("Reversing…");

    server.answerUndo[0]!.refuse("bcc_undo_expired");
    await pass(3900);
    expect(notice()).toContain("Undo window expired.");
    await pass(200);
    expect(notice()).toBeNull();
  });

  it("an error that arrives just before the end is shown for four seconds too", async () => {
    await openQueue([30, 20]);
    await press("h");
    await pass((UNDO_SECONDS - 1) * 1000);
    await undo();
    server.answerUndo[0]!.refuse("bcc_undo_stale_state");
    await pass(3900);
    expect(notice()).toContain("Another moderator already acted on this report.");
    await pass(200);
    expect(notice()).toBeNull();
  });

  it("closes at once when the undo worked, also after the countdown", async () => {
    await openQueue([30, 20]);
    await press("h");
    await pass((UNDO_SECONDS - 1) * 1000 + 500);
    await undo();
    await pass(2000);
    server.answerUndo[0]!.ok();
    await pass(1);
    expect(notice()).toBeNull();
  });

  it.each(["refuse", "ok"] as const)("an earlier undo (%s) never closes the next report's notice", async (how) => {
    await openQueue([30, 20, 10]);
    await press("h");
    await undo();
    if (how === "refuse") {
      server.answerUndo[0]!.refuse("bcc_undo_expired");
      await pass(1000);
      await press("h");
    } else {
      await press("h");
      server.answerUndo[0]!.ok();
    }
    await pass(5000);
    expect(notice()).toContain("REPORT #20");
  });
});
