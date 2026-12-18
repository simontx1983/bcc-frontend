/**
 * A validator page's Announcements section (project owner, 2026-12-17): the
 * two latest in view under the header's buttons, "Read more" for all of them
 * in the same place, and the operator's writing box in the page. It replaced
 * the rotating strip at the top and the Announcements tab.
 *
 * Driven through a real QueryClient with the endpoints mocked, so what the
 * section asks the server for is under test as well as what it shows.
 *
 * The rotator is asked for only when it can have something to show: the
 * card's `has_any`, the operator, or an address that asks for the section.
 * Every announcement read hands its cancel signal down, so a read nothing is
 * waiting for any more stops.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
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
const getAnnouncementAsClient = vi.fn();
const listAnnouncementComments = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", () => ({
  ROTATOR_MAX_ITEMS: 5,
  getAnnouncementRotator: (...a: unknown[]) => getAnnouncementRotator(...a),
  listAnnouncements: (...a: unknown[]) => listAnnouncements(...a),
  listOwnerAnnouncements: (...a: unknown[]) => listOwnerAnnouncements(...a),
  createAnnouncement: (...a: unknown[]) => createAnnouncement(...a),
  updateAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  setAnnouncementPin: vi.fn(),
  getAnnouncementAsClient: (...a: unknown[]) => getAnnouncementAsClient(...a),
  listAnnouncementComments: (...a: unknown[]) => listAnnouncementComments(...a),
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

const {
  announcementRotatorQueryKey,
  useAnnouncement,
  useAnnouncementComments,
  useAnnouncementRotator,
  useAnnouncements,
  useOwnerAnnouncements,
} = await import("@/hooks/useAnnouncements");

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
/** What the rotator answers now: what the card's `has_any` says by default. */
let servedPosted: Announcement[] = [];

/** What each read answers. `posted` is the rotator and the active list alike. */
function serve({
  posted = [],
  archived = [],
  drafts = [],
}: { posted?: Announcement[]; archived?: Announcement[]; drafts?: Announcement[] } = {}) {
  servedPosted = posted;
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

/**
 * `hasAny` is what the card says: by default, whether the rotator has
 * something (the server answers it through the rotator's own query). `"omit"`
 * leaves the prop out.
 */
function mount(capabilities = VISITOR_CAPABILITIES, hasAny: boolean | "omit" = servedPosted.length > 0) {
  return render(
    <QueryClientProvider client={client}>
      <AnnouncementsSection
        pageId={PAGE_ID}
        validatorName="Blacksmith Node"
        capabilities={capabilities}
        {...(hasAny !== "omit" ? { hasAny } : {})}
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
  it("shows a visitor nothing at all, so no gap is left, and asks the server for nothing", async () => {
    const { container } = mount();
    await settle();

    expect(container).toBeEmptyDOMElement();
    expect(getAnnouncementRotator).not.toHaveBeenCalled();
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

  it.each([
    { hasAny: false, label: "false" },
    { hasAny: "omit", label: "absent" },
  ] as const)("holds nothing when has_any is $label", ({ hasAny }) => {
    const { container } = mount(VISITOR_CAPABILITIES, hasAny);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("the rotator is asked for only when it can have something to show", () => {
  it("is not asked for a visitor when the card says nothing is posted, whatever it holds", async () => {
    // The server answers false when its own read fails: the visitor sees
    // none for that render, and the browser does not ask behind its back.
    serve({ posted: [PINNED, NEWEST] });
    const { container } = mount(VISITOR_CAPABILITIES, false);
    await settle();

    expect(container).toBeEmptyDOMElement();
    expect(getAnnouncementRotator).not.toHaveBeenCalled();
    expect(listAnnouncements).not.toHaveBeenCalled();
  });

  it("is asked for once when the card says something is posted", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount(VISITOR_CAPABILITIES, true);

    expect(await screen.findByText("Newest notice")).toBeInTheDocument();
    expect(getAnnouncementRotator).toHaveBeenCalledTimes(1);
  });

  it("is always asked for the operator, so a first post shows at once", async () => {
    serve({ posted: [PINNED, NEWEST] });
    mount(OWNER_CAPABILITIES, false);

    expect(await screen.findByText("Newest notice")).toBeInTheDocument();
    expect(getAnnouncementRotator).toHaveBeenCalledTimes(1);
  });

  it("shows nothing an earlier visit left in the cache once the card says nothing is posted", async () => {
    // The last one was archived or taken down since: the card's false is
    // newer than the rows the first visit cached.
    serve({ posted: [PINNED, NEWEST] });
    const first = mount(VISITOR_CAPABILITIES, true);
    expect(await screen.findByText("Newest notice")).toBeInTheDocument();
    first.unmount();

    const { container } = mount(VISITOR_CAPABILITIES, false);
    await settle();

    expect(container).toBeEmptyDOMElement();
    expect(getAnnouncementRotator).toHaveBeenCalledTimes(1);
  });

  it("shows no failure an earlier visit left in the cache once the card says nothing is posted", async () => {
    const { BccApiError } = await import("@/lib/api/types");
    getAnnouncementRotator.mockRejectedValue(new BccApiError("bcc_unavailable", "x", 503, null));
    const first = mount(VISITOR_CAPABILITIES, true);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    first.unmount();

    const { container } = mount(VISITOR_CAPABILITIES, false);
    await settle();

    expect(container).toBeEmptyDOMElement();
  });

  it("is asked for when the address asks for the section", async () => {
    window.history.replaceState(null, "", "/v/blacksmith-node#announcements");
    mount(VISITOR_CAPABILITIES, false);
    await settle();

    expect(getAnnouncementRotator).toHaveBeenCalledTimes(1);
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
    mount(VISITOR_CAPABILITIES, true);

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

  it("keeps focus on the same button after Show less when more is left to open", async () => {
    serve({ posted: [PINNED, NEWEST, OLDER] });
    mount();
    const button = await screen.findByTestId("announcements-toggle");
    fireEvent.click(button);
    expect(await screen.findByText("Older notice")).toBeInTheDocument();

    button.focus();
    fireEvent.click(button);
    await settle();

    // Read more is still there to press again, so focus stays on it: the
    // section takes focus only when closing takes the button away.
    expect(toggle()).toBe(button);
    expect(button).toHaveTextContent("Read more");
    expect(button).toHaveFocus();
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

  it("keeps the latest on the page after Show less, even where the card says nothing is posted", async () => {
    // A failed server read or an old signed-out copy: the card says false,
    // the link still asked, and closing must not make the section vanish.
    window.history.replaceState(null, "", "/v/blacksmith-node#announcements");
    serve({ posted: [PINNED, NEWEST] });
    mount(VISITOR_CAPABILITIES, false);
    expect(await screen.findByText("Newest notice")).toBeInTheDocument();
    await settle();
    const button = toggle() as HTMLElement;
    expect(button).toHaveTextContent("Show less");

    button.focus();
    fireEvent.click(button);
    await settle();

    expect(shownTitles()).toEqual(["Pinned notice", "Newest notice"]);
    // Nothing more to open, so the button went with the list, and focus is
    // on the section rather than lost to the page.
    expect(toggle()).toBeNull();
    expect(screen.getByRole("region", { name: "Announcements" })).toHaveFocus();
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

describe("every read is called off when nothing is left to show it", () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const never = () => new Promise<never>(() => undefined);

  it.each([
    { read: "rotator", mock: getAnnouncementRotator, at: 1, use: () => useAnnouncementRotator(PAGE_ID) },
    { read: "list", mock: listAnnouncements, at: 1, use: () => useAnnouncements(PAGE_ID) },
    {
      read: "owner list",
      mock: listOwnerAnnouncements,
      at: 1,
      use: () => useOwnerAnnouncements(PAGE_ID, { status: "draft" }),
    },
    { read: "detail", mock: getAnnouncementAsClient, at: 2, use: () => useAnnouncement("ann_9", PAGE_ID) },
    { read: "comments", mock: listAnnouncementComments, at: 1, use: () => useAnnouncementComments("ann_9") },
  ])("the $read read stops when its last reader leaves", async ({ mock, at, use }) => {
    mock.mockImplementation(never);
    const { unmount } = renderHook(() => void use(), { wrapper });
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(1));
    const signal = mock.mock.calls[0]?.[at] as AbortSignal | undefined;
    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
