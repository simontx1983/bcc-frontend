/**
 * The reports queue's filter box: four drop-downs and the reporter field.
 * What each sends to the server, the date pop-up's keyboard and focus, and
 * the letter shortcuts next to a <select>.
 */

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const asked = vi.hoisted(() => ({ last: null as unknown, page: 0, resolved: [] as unknown[], hidden: false, media: null as unknown, reason: "spam" }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useAdminReports", () => ({
  ADMIN_REPORTS_QUERY_KEY_ROOT: ["admin", "reports"],
  DEFAULT_ADMIN_REPORTS_FILTERS: {
    status: "pending",
    reason: null,
    reporterHandle: "",
    postKind: null,
    since: "",
    until: "",
  },
  useAdminReports: (filters: unknown, page: number) => {
    asked.last = filters;
    asked.page = page;
    return {
      isPending: false,
      isError: false,
      isLoadingError: false,
      isRefetchError: false,
      isPlaceholderData: false,
      error: null,
      refetch: vi.fn(),
      data: {
        items: [
          {
            id: 1,
            status: 0,
            status_label: "Pending",
            reason_code: asked.reason,
            comment: "Obvious link farm.",
            created_at: "2026-10-31T00:00:00Z",
            reporter: { user_id: 3, handle: "sample-ines", display_name: "Ines", profile_url: "/u/sample-ines" },
            target: {
              target_kind: "feed_item",
              target_id: 501,
              preview: asked.media === null ? "Buy cheap followers here" : "",
              media: asked.media,
              post_kind: "status",
              post_url: "",
              author_id: 9,
              posted_at: "2026-10-31T00:00:00Z",
            },
            currently_hidden: asked.hidden,
          },
        ],
        pagination: { page: 1, per_page: 20, total: 60, total_pages: 3 },
      },
    };
  },
  useResolveAdminReport: () => ({
    mutate: (vars: unknown) => asked.resolved.push(vars),
    isPending: false,
    isError: false,
    error: null,
  }),
  useUndoAdminReport: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { ModerationQueue } from "@/components/admin/ModerationQueue";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  asked.last = null;
  asked.resolved = [];
  asked.hidden = false;
  asked.media = null;
  asked.reason = "spam";
});

afterEach(cleanup);

const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const labels = (label: string) =>
  within(screen.getByLabelText(label)).getAllByRole("option").map((o) => o.textContent);
const dateButton = () => screen.getByRole("button", { name: /^DATE/ });
const datePanel = () => screen.queryByRole("dialog", { name: "Report dates" });

describe("the drop-downs", () => {
  it("offer every choice the chips had", () => {
    render(<ModerationQueue />);
    expect(labels("STATUS")).toEqual(["Pending", "Resolved", "Dismissed", "All"]);
    expect(labels("REASON")).toEqual([
      "Any", "Child abuse material", "Intimate picture", "May be under 18",
      "Spam", "Harassment", "Hate", "Violence", "Misinformation", "Other",
    ]);
    expect(labels("POST KIND")).toEqual(["Any", "Status", "Article", "Review", "Photo", "GIF", "Comment"]);
  });

  it("send the choice to the server, and Any sends none", () => {
    render(<ModerationQueue />);
    pick("STATUS", "resolved");
    pick("REASON", "hate");
    pick("POST KIND", "blog");
    expect(asked.last).toMatchObject({ status: "resolved", reason: "hate", postKind: "blog" });
    expect(screen.getByLabelText("STATUS")).toHaveDisplayValue("Resolved");
    expect(screen.getByLabelText("REASON")).toHaveDisplayValue("Hate");
    expect(screen.getByLabelText("POST KIND")).toHaveDisplayValue("Article");
    pick("REASON", "");
    pick("POST KIND", "");
    expect(asked.last).toMatchObject({ status: "resolved", reason: null, postKind: null });
  });

  it("a new choice goes back to the first page", () => {
    render(<ModerationQueue />);
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(asked.page).toBe(2);
    pick("REASON", "spam");
    expect(asked.page).toBe(1);
  });

  it("the reporter stays a text field, and / still goes to it", async () => {
    render(<ModerationQueue />);
    fireEvent.keyDown(document.body, { key: "/", code: "Slash" });
    const reporter = screen.getByLabelText("REPORTER");
    expect(reporter).toHaveFocus();
    fireEvent.change(reporter, { target: { value: "ines" } });
    await waitFor(() => expect(asked.last).toMatchObject({ reporterHandle: "ines" }));
  });
});

describe("the letter shortcuts next to a drop-down", () => {
  it("work right after a choice made with the mouse", () => {
    render(<ModerationQueue />);
    const reason = screen.getByLabelText("REASON");
    fireEvent.pointerDown(reason);
    act(() => reason.focus());
    pick("REASON", "spam");
    expect(reason).not.toHaveFocus();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "d" });
    expect(asked.resolved).toHaveLength(1);
  });

  it("stay quiet while the keyboard is in a drop-down, which keeps focus", () => {
    render(<ModerationQueue />);
    const reason = screen.getByLabelText("REASON");
    act(() => reason.focus());
    fireEvent.keyDown(reason, { key: "h" });
    pick("REASON", "harassment");
    expect(reason).toHaveFocus();
    expect(asked.resolved).toHaveLength(0);
  });

  it("a choice finished with the keyboard keeps focus, even when the mouse opened the list", () => {
    render(<ModerationQueue />);
    const reason = screen.getByLabelText("REASON");
    fireEvent.pointerDown(reason);
    act(() => reason.focus());
    fireEvent.keyDown(reason, { key: "ArrowDown" });
    pick("REASON", "spam");
    expect(reason).toHaveFocus();
  });
});

describe("a letter with Ctrl, Cmd or Alt is the browser's", () => {
  it.each([
    ["Ctrl+R, reload, on a hidden post", { key: "r", ctrlKey: true }, true],
    ["Cmd+R", { key: "r", metaKey: true }, true],
    ["Ctrl+D, bookmark, on a pending report", { key: "d", ctrlKey: true }, false],
    ["Ctrl+H, history", { key: "h", ctrlKey: true }, false],
    ["Alt+D, address bar", { key: "d", altKey: true }, false],
  ])("%s", (_name, press, hidden) => {
    asked.hidden = hidden;
    render(<ModerationQueue />);
    fireEvent.keyDown(document.body, press);
    fireEvent.keyDown(screen.getByLabelText("REPORTER"), press);
    expect(asked.resolved).toHaveLength(0);
    // Without the modifier the same letter acts.
    fireEvent.keyDown(document.body, { key: press.key });
    expect(asked.resolved).toHaveLength(1);
  });
});

describe("the letter shortcuts behind a window", () => {
  // On a post that is hidden already, all three letters have something to do.
  beforeEach(() => {
    asked.hidden = true;
  });
  const press = (target: Element, ...keys: string[]) => keys.forEach((key) => fireEvent.keyDown(target, { key }));

  it("stay quiet in the date pop-up, also with focus on its edge", () => {
    render(<ModerationQueue />);
    fireEvent.click(dateButton());
    const panel = datePanel()!;
    act(() => panel.focus());
    press(panel, "h", "d", "r");
    expect(datePanel()).not.toBeNull();
    expect(asked.resolved).toHaveLength(0);
  });

  it("stay quiet while the shortcut sheet is open, and act again once it's closed", () => {
    render(<ModerationQueue />);
    fireEvent.click(screen.getByRole("button", { name: "Open keyboard-shortcut help" }));
    const close = screen.getByRole("button", { name: "Close shortcut sheet" });
    press(close, "h", "d", "r");
    press(document.body, "h", "d", "r");
    expect(asked.resolved).toHaveLength(0);
    fireEvent.click(close);
    press(document.body, "r");
    expect(asked.resolved).toHaveLength(1);
  });
});

describe("the date pop-up", () => {
  const open = () => {
    render(<ModerationQueue />);
    act(() => dateButton().focus());
    fireEvent.click(dateButton());
  };

  it("is closed at first and says Any", () => {
    render(<ModerationQueue />);
    expect(datePanel()).toBeNull();
    expect(dateButton()).toHaveAccessibleName("DATE Any");
    expect(dateButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("opens on the first date, and stays open while both are chosen", () => {
    open();
    expect(dateButton()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("SINCE")).toHaveFocus();
    fireEvent.change(screen.getByLabelText("SINCE"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("UNTIL"), { target: { value: "2026-12-05" } });
    expect(datePanel()).not.toBeNull();
    expect(asked.last).toMatchObject({ since: "2026-12-01T00:00:00Z", until: "2026-12-05T23:59:59Z" });
  });

  describe("the button names the chosen days, the same days the server gets", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
    });
    afterEach(() => vi.useRealTimers());

    /** Without a year, the month and the day hold together so they stay on one line. */
    const day = (iso: string, year?: "numeric") => {
      const text = new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
        ...(year === undefined ? {} : { year }),
      });
      return year === undefined ? text.replace(/ /g, "\u00a0") : text;
    };

    it("without the year while they are in this one", () => {
      open();
      fireEvent.change(screen.getByLabelText("SINCE"), { target: { value: "2026-12-01" } });
      expect(dateButton()).toHaveAccessibleName(`DATE Since ${day("2026-12-01")}`);
      fireEvent.change(screen.getByLabelText("UNTIL"), { target: { value: "2026-12-05" } });
      expect(dateButton()).toHaveAccessibleName(`DATE ${day("2026-12-01")} – ${day("2026-12-05")}`);
      fireEvent.change(screen.getByLabelText("SINCE"), { target: { value: "" } });
      expect(dateButton()).toHaveAccessibleName(`DATE Until ${day("2026-12-05")}`);
      expect(dateButton()).not.toHaveTextContent("2026");
    });

    it("with the year on both as soon as one is in another year", () => {
      open();
      fireEvent.change(screen.getByLabelText("SINCE"), { target: { value: "2025-12-28" } });
      fireEvent.change(screen.getByLabelText("UNTIL"), { target: { value: "2026-01-04" } });
      expect(dateButton()).toHaveAccessibleName(
        `DATE ${day("2025-12-28", "numeric")} – ${day("2026-01-04", "numeric")}`,
      );
      expect(dateButton()).toHaveTextContent("2025");
      expect(dateButton()).toHaveTextContent("2026");
    });

    it("in full: never cut off, and small enough for a narrow phone", () => {
      open();
      const value = () => within(dateButton()).getByText(/Any|Since/);
      expect(value()).not.toHaveClass("text-[13px]");
      fireEvent.change(screen.getByLabelText("SINCE"), { target: { value: "2026-12-01" } });
      expect(value()).toHaveClass("text-[13px]");
      expect(value()).not.toHaveClass("truncate");
    });
  });

  it("Escape closes it and gives focus back to the button", () => {
    open();
    fireEvent.keyDown(screen.getByLabelText("SINCE"), { key: "Escape" });
    expect(datePanel()).toBeNull();
    expect(dateButton()).toHaveFocus();
  });

  it("a press outside closes it, and so does a second press on the button", () => {
    open();
    fireEvent.mouseDown(document.body);
    expect(datePanel()).toBeNull();
    fireEvent.click(dateButton());
    expect(datePanel()).not.toBeNull();
    fireEvent.mouseDown(dateButton());
    fireEvent.click(dateButton());
    expect(datePanel()).toBeNull();
  });

  it("stays open when the browser window itself loses focus", () => {
    open();
    fireEvent.blur(screen.getByLabelText("SINCE"), { relatedTarget: null });
    expect(datePanel()).not.toBeNull();
  });

  it("/ closes it and leaves focus in the reporter field", () => {
    open();
    fireEvent.keyDown(screen.getByLabelText("SINCE"), { key: "/", code: "Slash" });
    expect(datePanel()).toBeNull();
    expect(screen.getByLabelText("REPORTER")).toHaveFocus();
  });
});

it("a reported comment that is only a picture shows the picture, and no line about a missing preview", () => {
  asked.media = { kind: "photo", url: "https://pictures.example/a.jpg", width: 400, height: 300 };
  render(<ModerationQueue />);
  expect(screen.getByRole("button", { name: "View image" }).querySelector("img")).toHaveAttribute("src", "https://pictures.example/a.jpg");
  expect(screen.queryByText(/No preview available/)).toBeNull();
});

it.each([
  ["child_abuse", "CHILD ABUSE MATERIAL"],
  ["intimate_picture", "INTIMATE PICTURE"],
  ["under_18", "MAY BE UNDER 18"],
  ["spam", "SPAM"],
  ["a_reason_from_later", "A_REASON_FROM_LATER"],
])("a report for %s is marked %s", (code, words) => {
  asked.reason = code;
  render(<ModerationQueue />);
  expect(screen.getByText(words)).toBeVisible();
});

it("staff can look at one of the three first reasons alone", () => {
  render(<ModerationQueue />);
  pick("REASON", "child_abuse");
  expect(asked.last).toMatchObject({ reason: "child_abuse" });
});
