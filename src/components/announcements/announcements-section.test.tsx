/**
 * A validator page's Announcements section (project owner, 2026-12-17): the
 * two latest in view under the header's buttons, "Read more" for all of them
 * in the same place, and the operator's writing box in the page. It replaced
 * the rotating strip at the top and the Announcements tab.
 *
 * Driven through a real QueryClient with the endpoints mocked, so what the
 * section asks the server for is under test as well as what it shows.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Announcement } from "@/lib/api/types";

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "9001", handle: "fixture-a" } },
    status: "authenticated",
  }),
  getSession: async () => ({ user: { id: "9001", handle: "fixture-a" } }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const getAnnouncementRotator = vi.fn();
const listAnnouncements = vi.fn();
const listOwnerAnnouncements = vi.fn();
const createAnnouncement = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", () => ({
  ROTATOR_MAX_ITEMS: 5,
  getAnnouncementRotator: (...a: unknown[]) => getAnnouncementRotator(...a),
  listAnnouncements: (...a: unknown[]) => listAnnouncements(...a),
  listOwnerAnnouncements: (...a: unknown[]) => listOwnerAnnouncements(...a),
  createAnnouncement: (...a: unknown[]) => createAnnouncement(...a),
  updateAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  setAnnouncementPin: vi.fn(),
  getAnnouncementAsClient: vi.fn(),
  listAnnouncementComments: vi.fn(),
  createAnnouncementComment: vi.fn(),
  removeAnnouncementComment: vi.fn(),
}));

const { AnnouncementsSection, asksForAnnouncements } = await import(
  "@/components/announcements/AnnouncementsSection"
);
const {
  ARCHIVED_ANNOUNCEMENT,
  OWNER_ANNOUNCEMENT_CAPABILITIES,
  OWNER_CAPABILITIES,
  SECOND_ANNOUNCEMENT,
  VISITOR_CAPABILITIES,
  announcementListResponse,
  ownerAnnouncementListResponse,
} = await import("@/lib/announcements/fixtures");

const { announcementRotatorQueryKey } = await import("@/hooks/useAnnouncements");

const PAGE_ID = 1842;

function row(id: string, title: string, over: Partial<Announcement> = {}): Announcement {
  return {
    ...SECOND_ANNOUNCEMENT,
    id,
    title,
    summary: `${title} summary`,
    is_pinned: false,
    links: { self: `/v/blacksmith-node/a/${id}` },
    ...over,
  };
}
// Pinned first, then newest: the rotator's order, here as the server sends it.
const PINNED = row("ann_2", "Pinned notice", { is_pinned: true });
const NEWEST = row("ann_9", "Newest notice");
const OLDER = row("ann_5", "Older notice");

let client: QueryClient;
const scrollIntoView = vi.fn();

/** What each read answers. `posted` is the rotator and the active list alike. */
function serve({
  posted = [],
  archived = [],
  drafts = [],
}: { posted?: Announcement[]; archived?: Announcement[]; drafts?: Announcement[] } = {}) {
  getAnnouncementRotator.mockResolvedValue(announcementListResponse(posted));
  listAnnouncements.mockImplementation((params: { state?: string }) =>
    Promise.resolve(announcementListResponse(params.state === "archived" ? archived : posted)),
  );
  listOwnerAnnouncements.mockImplementation((params: { status?: string }) => {
    const rows = params.status === "draft" ? drafts : params.status === "published" ? posted : [];
    return Promise.resolve(
      ownerAnnouncementListResponse(
        rows.map((item) => ({ ...item, capabilities: OWNER_ANNOUNCEMENT_CAPABILITIES })),
      ),
    );
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/v/blacksmith-node");
  Element.prototype.scrollIntoView = scrollIntoView;
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  serve();
});
afterEach(() => {
  cleanup();
  client.clear();
});

function mount(capabilities = VISITOR_CAPABILITIES, hasAny?: boolean) {
  return render(
    <QueryClientProvider client={client}>
      <AnnouncementsSection
        pageId={PAGE_ID}
        validatorName="Blacksmith Node"
        capabilities={capabilities}
        {...(hasAny !== undefined ? { hasAny } : {})}
      />
    </QueryClientProvider>,
  );
}

/** Let every read that is going to start, start and answer. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
const toggle = () => screen.queryByTestId("announcements-toggle");
const shownTitles = () =>
  screen
    .getAllByTestId("announcement-row")
    .filter((el) => el.closest("[hidden]") === null)
    .map((el) => within(el).getByRole("heading").textContent);

describe("nothing posted", () => {
  it("shows a visitor nothing at all, so no gap is left, and asks for nothing more", async () => {
    const { container } = mount();
    await settle();

    expect(container).toBeEmptyDOMElement();
    expect(getAnnouncementRotator).toHaveBeenCalledTimes(1);
    expect(listAnnouncements).not.toHaveBeenCalled();
    expect(listOwnerAnnouncements).not.toHaveBeenCalled();
  });

  it("still gives the operator the button to post the first one", async () => {
    mount(OWNER_CAPABILITIES);
    await settle();

    expect(screen.getByRole("button", { name: "NEW ANNOUNCEMENT" })).toBeInTheDocument();
    // Nothing more than what is on screen, so nothing to open.
    expect(toggle()).toBeNull();
    // No claim about who is speaking with nothing under it.
    expect(screen.queryByTestId("announcements-source")).toBeNull();
  });
});

describe("while the first read is in flight", () => {
  beforeEach(() => {
    getAnnouncementRotator.mockReturnValue(new Promise(() => undefined));
  });

  it("holds the space when the server says something is posted", () => {
    mount(VISITOR_CAPABILITIES, true);
    expect(screen.getByRole("region", { name: "Announcements" })).toBeInTheDocument();
  });

  it.each([false, undefined])("holds nothing when has_any is %s", (hasAny) => {
    const { container } = mount(VISITOR_CAPABILITIES, hasAny);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("the latest two", () => {
  it("shows two of three, in the server's order, and never sorts them", async () => {
    // Pinned is the OLDEST here, and the server still puts it first.
    serve({ posted: [PINNED, NEWEST, OLDER] });
    mount();
    await screen.findByText("Pinned notice");

    expect(shownTitles()).toEqual(["Pinned notice", "Newest notice"]);
    expect(screen.queryByText("Older notice")).toBeNull();
  });

  it("marks the pinned one in words and an icon, and only that one", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount();
    const flag = await screen.findByTestId("announcement-row-pinned");

    expect(flag).toHaveTextContent("PINNED");
    expect(flag.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(flag.closest("article")).toHaveTextContent("Pinned notice");
  });

  it("starts both titles on the same line: no flag row above a title", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount();
    await screen.findByText("Pinned notice");

    for (const item of screen.getAllByTestId("announcement-row")) {
      const above = within(item).getByRole("heading").previousElementSibling;
      expect(above?.childElementCount ?? 0).toBe(0);
    }
  });

  it("links each title with the server's own link, and prints no body", async () => {
    serve({ posted: [PINNED] });
    mount();
    expect(await screen.findByRole("link", { name: "Pinned notice" })).toHaveAttribute(
      "href",
      "/v/blacksmith-node/a/ann_2",
    );
    expect(screen.getByText("Pinned notice summary")).toBeInTheDocument();
  });

  it("stands still: no arrows, no pause, no timer", () => {
    // Answered before the first render, so every timer seen is the section's.
    client.setQueryData(
      announcementRotatorQueryKey(PAGE_ID),
      announcementListResponse([PINNED, NEWEST, OLDER]),
    );
    const interval = vi.spyOn(window, "setInterval");
    mount();

    expect(shownTitles()).toEqual(["Pinned notice", "Newest notice"]);
    expect(screen.queryByRole("button", { name: /next|previous|pause/i })).toBeNull();
    expect(interval).not.toHaveBeenCalled();
    interval.mockRestore();
  });

  it("says who is speaking, once, in plain words that vouch for nobody", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount();
    const source = await screen.findByTestId("announcements-source");

    expect(source.textContent).toBe("Update from the validator operator.");
    expect(source.querySelector("svg, img")).toBeNull();
    expect(source.className).not.toMatch(/verified|rounded|border|bg-/);
  });
});

describe("Read more", () => {
  it("is there when more than two are posted, without asking for anything else", async () => {
    serve({ posted: [PINNED, NEWEST, OLDER] });
    mount();
    await screen.findByText("Pinned notice");
    await settle();

    expect(toggle()).toHaveTextContent("Read more");
    expect(listAnnouncements).not.toHaveBeenCalled();
  });

  it("is not there when everything is already on screen", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount();
    await screen.findByText("Pinned notice");
    await settle();

    expect(toggle()).toBeNull();
  });

  it("is there when the archive holds something", async () => {
    serve({ posted: [PINNED], archived: [ARCHIVED_ANNOUNCEMENT] });
    mount();
    expect(await screen.findByTestId("announcements-toggle")).toHaveTextContent("Read more");
    // A visitor's page never asks for the operator's own lists.
    expect(listOwnerAnnouncements).not.toHaveBeenCalled();
  });

  it("is there for an operator who has a draft and nothing posted", async () => {
    serve({ drafts: [row("ann_d", "Half written")] });
    mount(OWNER_CAPABILITIES);
    fireEvent.click(await screen.findByTestId("announcements-toggle"));

    expect(await screen.findByText("Half written")).toBeInTheDocument();
  });

  it("is there for the operator when their own list can't be read: opening it says so", async () => {
    const { BccApiError } = await import("@/lib/api/types");
    listOwnerAnnouncements.mockRejectedValue(new BccApiError("bcc_unavailable", "x", 503, null));
    mount(OWNER_CAPABILITIES);
    expect(await screen.findByTestId("announcements-toggle")).toBeInTheDocument();
  });

  it("opens all of them in the same section, and Show less puts the two back", async () => {
    serve({ posted: [PINNED, NEWEST, OLDER], archived: [ARCHIVED_ANNOUNCEMENT] });
    mount();
    const button = await screen.findByTestId("announcements-toggle");
    expect(button).toHaveTextContent("Read more");
    fireEvent.click(button);

    expect(await screen.findByText("Older notice")).toBeInTheDocument();
    expect(screen.getByTestId("announcement-archived-section")).toHaveTextContent(ARCHIVED_ANNOUNCEMENT.title);
    const section = screen.getByRole("region", { name: "Announcements" });
    expect(section).toContainElement(screen.getByText("Older notice"));
    // The same button, still in hand: focus has nowhere to fall from.
    expect(toggle()).toBe(button);
    expect(button).toHaveTextContent("Show less");
    // The words change, so the button doesn't also carry an expanded state:
    // a screen reader would say "Show less, expanded".
    expect(button).not.toHaveAttribute("aria-expanded");

    fireEvent.click(button);
    expect(shownTitles()).toEqual(["Pinned notice", "Newest notice"]);
  });
});

describe("an old link to the tab", () => {
  it.each([
    { hash: "#announcements", search: "" },
    { hash: "#entity-tab-announcements", search: "" },
    { hash: "#entity-tabpanel-announcements", search: "" },
    { hash: "", search: "?tab=announcements" },
  ])("$hash$search lands on the section with the list open", async ({ hash, search }) => {
    window.history.replaceState(null, "", `/v/blacksmith-node${search}${hash}`);
    serve({ posted: [PINNED, NEWEST, OLDER] });
    mount();

    expect(await screen.findByText("Older notice")).toBeInTheDocument();
    expect(toggle()).toHaveTextContent("Show less");
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("region", { name: "Announcements" }));
  });

  it("stays closed after Show less when an unrelated in-page link changes the hash", async () => {
    window.history.replaceState(null, "", "/v/blacksmith-node?tab=announcements");
    serve({ posted: [PINNED, NEWEST, OLDER] });
    mount();
    expect(await screen.findByText("Older notice")).toBeInTheDocument();

    fireEvent.click(toggle() as HTMLElement);
    expect(toggle()).toHaveTextContent("Read more");

    // The skip link: the query is still in the address, the hash names something else.
    window.history.replaceState(null, "", "/v/blacksmith-node?tab=announcements#main");
    fireEvent(window, new HashChangeEvent("hashchange"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(toggle()).toHaveTextContent("Read more");

    // A hash that does name the section still opens it.
    window.history.replaceState(null, "", "/v/blacksmith-node?tab=announcements#announcements");
    fireEvent(window, new HashChangeEvent("hashchange"));
    await waitFor(() => expect(toggle()).toHaveTextContent("Show less"));
  });

  it("says nothing is posted, rather than landing on an empty page", async () => {
    window.history.replaceState(null, "", "/v/blacksmith-node#announcements");
    mount();
    expect(await screen.findByText("No announcements from Blacksmith Node yet.")).toBeInTheDocument();
  });

  it("leaves every other address alone", () => {
    for (const address of [
      { hash: "", search: "" },
      { hash: "#standing", search: "" },
      { hash: "", search: "?tab=reviews" },
    ]) {
      expect(asksForAnnouncements(address)).toBe(false);
    }
  });
});

describe("the writing box", () => {
  async function openBox() {
    mount(OWNER_CAPABILITIES);
    const button = await screen.findByRole("button", { name: "NEW ANNOUNCEMENT" });
    button.focus();
    fireEvent.click(button);
    return button;
  }
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it("opens in the page, not as a window, and takes the cursor", async () => {
    await openBox();

    expect(screen.queryByRole("dialog")).toBeNull();
    const box = screen.getByRole("form", { name: "New announcement" });
    expect(screen.getByRole("region", { name: "Announcements" })).toContainElement(box);
    expect(screen.getByLabelText("TITLE")).toHaveFocus();
  });

  it("gives the cursor back to its button on CANCEL", async () => {
    const button = await openBox();
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));

    expect(screen.queryByTestId("announcement-composer")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("keeps what was typed when the post is refused", async () => {
    const { BccApiError } = await import("@/lib/api/types");
    createAnnouncement.mockRejectedValue(new BccApiError("bcc_forbidden", "x", 403, null));
    await openBox();
    type("TITLE", "Maintenance on Friday");
    type("SUMMARY (REQUIRED)", "A short window");
    type("BODY (MARKDOWN)", "Details");
    fireEvent.submit(screen.getByTestId("announcement-composer"));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("TITLE")).toHaveValue("Maintenance on Friday");
  });

  it("closes once it is posted", async () => {
    createAnnouncement.mockResolvedValue({});
    await openBox();
    type("TITLE", "Maintenance on Friday");
    type("SUMMARY (REQUIRED)", "A short window");
    type("BODY (MARKDOWN)", "Details");
    fireEvent.submit(screen.getByTestId("announcement-composer"));

    await waitFor(() => expect(screen.queryByTestId("announcement-composer")).toBeNull());
    expect(createAnnouncement).toHaveBeenCalledTimes(1);
  });
});

describe("who may do what is the server's answer", () => {
  it("gives a visitor neither the button nor PIN, whoever is signed in", async () => {
    serve({ posted: [PINNED, NEWEST, OLDER] });
    mount(VISITOR_CAPABILITIES);
    await screen.findByText("Pinned notice");
    await settle();

    expect(screen.queryByTestId("announcement-compose")).toBeNull();
    expect(screen.queryByRole("button", { name: /PIN/ })).toBeNull();
    expect(listOwnerAnnouncements).not.toHaveBeenCalled();
  });

  it("keeps PIN and UNPIN on the operator's two", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount(OWNER_CAPABILITIES);
    expect(await screen.findByTestId("announcement-pin-ann_2")).toHaveTextContent("UNPIN");
    expect(screen.getByTestId("announcement-pin-ann_9")).toHaveTextContent("PIN");
  });

  it("is mounted only on a card that carries the capability block", () => {
    const page = readFileSync(join(process.cwd(), "src/components/entity/EntityProfile.tsx"), "utf8");
    expect(page).toMatch(/card\.announcements != null \? \(\s*<AnnouncementsSection/);
    expect(page).not.toMatch(/announcementsPanel|AnnouncementsTopSection/);
  });
});
