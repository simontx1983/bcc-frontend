/**
 * The validator page's two streams, driven through the real EntityProfile:
 * everyday posts on the Activity tab, official notices in the header, above
 * the counts.
 *
 * Only the wire is faked. The real Composer, FeedItemCard, EntityTabs,
 * AnnouncementsSection and AnnouncementComposer run, so "the post sends
 * target_page_id" means the body the API client was handed, not a prop.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as AnnouncementEndpoints from "@/lib/api/announcement-endpoints";
import type * as ApiClient from "@/lib/api/client";
import type { Card, FeedItem, FeedResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const auth = vi.hoisted(() => ({ signedIn: true }));
vi.mock("next-auth/react", () => {
  const session = { user: { id: "9001", handle: "fixture-a" } };
  return {
    useSession: () =>
      auth.signedIn
        ? { data: session, status: "authenticated" }
        : { data: null, status: "unauthenticated" },
    getSession: async () => (auth.signedIn ? session : null),
    signOut: vi.fn(async () => undefined),
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/v/fixture-validator",
  useSearchParams: () => new URLSearchParams(),
}));

// The header, the side column and the Backing tab are not under test and
// fetch on their own (Site Structure A §12: the header and side blocks
// replaced the hero this file used to stub).
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: () => null }));
vi.mock("@/components/profile/AttestationActionCluster", () => ({ AttestationActionCluster: () => null }));
vi.mock("@/components/messages/MessageValidatorButton", () => ({ MessageValidatorButton: () => null }));
vi.mock("@/components/profile/ReputationSummaryPanel", () => ({ ReputationSummaryPanel: () => null }));
vi.mock("@/components/endorse/EndorseButton", () => ({ EndorseButton: () => null }));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: () => null }));
vi.mock("@/components/review/ReviewCallout", () => ({ ReviewCallout: () => null }));
vi.mock("@/components/claim/ClaimCallout", () => ({ ClaimCallout: () => null }));
vi.mock("@/components/profile/AttestationRoster", () => ({
  AttestationRoster: () => null,
}));

const bccFetchAsClient = vi.fn();
vi.mock("@/lib/api/client", async (orig) => {
  const actual = await orig<typeof ApiClient>();
  return {
    ...actual,
    bccFetchAsClient: (...a: unknown[]) => bccFetchAsClient(...a),
  };
});

const getAnnouncementRotator = vi.fn();
const createAnnouncement = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", async (orig) => {
  const actual = await orig<typeof AnnouncementEndpoints>();
  return {
    ...actual,
    getAnnouncementRotator: (...a: unknown[]) => getAnnouncementRotator(...a),
    createAnnouncement: (...a: unknown[]) => createAnnouncement(...a),
  };
});

const { EntityProfile } = await import("@/components/entity/EntityProfile");
const { BccApiError } = await import("@/lib/api/types");
const {
  OWNER_CAPABILITIES,
  VISITOR_CAPABILITIES,
  PUBLISHED_ANNOUNCEMENT,
  PUBLISHED_ANNOUNCEMENT_DETAIL,
  announcementListResponse,
} = await import("@/lib/announcements/fixtures");

const PAGE_ID = 35;
const LABEL = "Operator of Fixture Validator";
const NOT_CLAIMED_COPY = "Once the operator claims";

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: PAGE_ID,
    card_kind: "validator",
    name: "Fixture Validator",
    handle: "fixture-validator",
    is_claimed: true,
    links: { self: "/v/fixture-validator" },
    permissions: {},
    stats: [],
    chains: null,
    claim_target: null,
    onchain_signals: null,
    // The server always sends `flags` (contract §3.2); the header reads it.
    flags: [],
    bio: "",
    crest: { initials: "FV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
    ...overrides,
  } as unknown as Card;
}

function makePost(id: string, overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    id,
    post_kind: "status",
    external_id: 100,
    posted_at: "2026-11-05T00:00:00Z",
    scope_tags: [],
    author: {
      user_id: 7,
      handle: "anvil",
      reputation_tier: "neutral",
      reputation_tier_label: "Neutral",
    },
    body: { text: `body of ${id}` },
    reactions: {
      kind_grammar: "social",
      counts: {},
      viewer_reaction: null,
      viewer_has_stoked: false,
      stoke_count: 0,
    },
    permissions: {},
    links: { self: `/post/${id}`, author: "/u/anvil" },
    page_context: {
      id: PAGE_ID,
      name: "Fixture Validator",
      handle: "fixture-validator",
      url: "/v/fixture-validator",
      label: LABEL,
    },
    ...overrides,
  } as FeedItem;
}

function feedResponse(items: FeedItem[], nextCursor: string | null = null): FeedResponse {
  return { items, pagination: { next_cursor: nextCursor, has_more: nextCursor !== null } };
}

/** What `GET /pages/35/feed` answers with, given the requested path. */
let feedAnswer: (path: string) => Promise<FeedResponse>;
let postAnswer: (body: unknown) => Promise<unknown>;

function feedCalls(): string[] {
  return bccFetchAsClient.mock.calls
    .map((call) => String(call[0]))
    .filter((path) => path.startsWith(`pages/${PAGE_ID}/feed`));
}

let client: QueryClient;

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
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.scrollTo = () => {};
});

beforeEach(() => {
  auth.signedIn = true;
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  feedAnswer = async () => feedResponse([]);
  postAnswer = async () => ({ id: "feed_1" });
  bccFetchAsClient.mockReset();
  bccFetchAsClient.mockImplementation(
    (path: string, options: { method?: string; body?: unknown }) => {
      if (path === "posts" && options.method === "POST") return postAnswer(options.body);
      if (path.startsWith(`pages/${PAGE_ID}/feed`)) return feedAnswer(path);
      return Promise.reject(new Error(`unexpected request: ${path}`));
    },
  );
  getAnnouncementRotator.mockReset();
  getAnnouncementRotator.mockResolvedValue(announcementListResponse([]));
  createAnnouncement.mockReset();
  createAnnouncement.mockResolvedValue(PUBLISHED_ANNOUNCEMENT_DETAIL);
});

afterEach(() => {
  cleanup();
  client.clear();
});

function mount(card: Card) {
  return render(
    <QueryClientProvider client={client}>
      <EntityProfile
        card={card}
        kindLabel="Validator"
        streamEmptyState={{ title: "No posts yet", body: "Nothing has been posted here yet." }}
        viewerAuthed
      />
    </QueryClientProvider>,
  );
}

function openActivity() {
  fireEvent.click(screen.getByRole("tab", { name: "Activity" }));
}

const composer = () => screen.queryByRole("region", { name: "Compose a status post" });

/** The detail layout's wrapper (the page's <main> is AppShell's). */
const detailPage = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>("[data-detail-page]");
  if (el === null) throw new Error("detail layout not rendered");
  return el;
};

describe("the page composer", () => {
  it("is mounted when the server says can_post", async () => {
    mount(makeCard({ page_stream: { can_post: true } }));
    openActivity();
    expect(composer()).toBeInTheDocument();
    await screen.findByText("No posts yet");
  });

  it("is absent when the server says no, and the feed still reads", async () => {
    feedAnswer = async () => feedResponse([makePost("feed_1")]);
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("body of feed_1");
    expect(composer()).not.toBeInTheDocument();
  });

  it("offers text only: no photo, GIF or attachment stubs", async () => {
    mount(makeCard({ page_stream: { can_post: true } }));
    openActivity();
    const region = within(composer() as HTMLElement);
    expect(region.queryByRole("button", { name: /photo/i })).toBeNull();
    expect(region.queryByRole("button", { name: /gif/i })).toBeNull();
    expect(region.queryByRole("button", { name: /poll/i })).toBeNull();
    expect(region.queryByRole("button", { name: /location/i })).toBeNull();
    expect((composer() as HTMLElement).querySelector('input[type="file"]')).toBeNull();
    await screen.findByText("No posts yet");
  });

  it("sends target_page_id and refreshes the feed", async () => {
    let served: FeedItem[] = [];
    feedAnswer = async () => feedResponse(served);
    mount(makeCard({ page_stream: { can_post: true } }));
    openActivity();
    await screen.findByText("No posts yet");

    const region = within(composer() as HTMLElement);
    fireEvent.click(region.getByRole("button", { name: /post to this page/i }));
    fireEvent.change(region.getByRole("combobox"), {
      target: { value: "Maintenance window at 14:00 UTC" },
    });
    served = [makePost("feed_new", { body: { text: "Maintenance window at 14:00 UTC" } })];
    fireEvent.click(region.getByRole("button", { name: /^post$/i }));

    await waitFor(() => {
      const write = bccFetchAsClient.mock.calls.find((call) => call[0] === "posts");
      expect(write?.[1].body).toEqual({
        kind: "status",
        content: "Maintenance window at 14:00 UTC",
        target_page_id: PAGE_ID,
      });
    });
    // Arrived through the invalidation, with no reload.
    await screen.findByText("Maintenance window at 14:00 UTC");
  });

  it("says why when the viewer no longer operates the validator, and keeps the draft", async () => {
    postAnswer = async () => {
      throw new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, {
        error: {
          code: "bcc_forbidden",
          message: "RAW SERVER TEXT",
          status: 403,
          data: { reason_code: "not_claimer" },
        },
        _meta: { version: "v1" },
      });
    };
    mount(makeCard({ page_stream: { can_post: true } }));
    openActivity();
    await screen.findByText("No posts yet");

    const region = within(composer() as HTMLElement);
    fireEvent.click(region.getByRole("button", { name: /post to this page/i }));
    fireEvent.change(region.getByRole("combobox"), { target: { value: "Still mine?" } });
    fireEvent.click(region.getByRole("button", { name: /^post$/i }));

    expect(await region.findByRole("alert")).toHaveTextContent(
      "You're not the verified operator of this validator any more.",
    );
    expect(region.getByRole("combobox")).toHaveValue("Still mine?");
  });
});

describe("the Activity feed", () => {
  it("renders posts with the server's label linked to the server's url", async () => {
    feedAnswer = async () => feedResponse([makePost("feed_1")]);
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("body of feed_1");
    expect(screen.getByRole("link", { name: LABEL })).toHaveAttribute(
      "href",
      "/v/fixture-validator",
    );
  });

  it("reads the same for a signed-out visitor, who gets no composer", async () => {
    auth.signedIn = false;
    feedAnswer = async () => feedResponse([makePost("feed_1")]);
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("body of feed_1");
    expect(screen.getByRole("link", { name: LABEL })).toBeInTheDocument();
    expect(composer()).not.toBeInTheDocument();
  });

  it("renders no label on a post whose page_context is null", async () => {
    feedAnswer = async () => feedResponse([makePost("feed_1", { page_context: null })]);
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("body of feed_1");
    expect(screen.queryByRole("link", { name: LABEL })).toBeNull();
  });

  it("says plainly that nothing's been posted on a quiet claimed page", async () => {
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("Nothing has been posted here yet.");
    expect(screen.queryByText(/STREAM LOCKED/)).toBeNull();
    expect(document.body.textContent).not.toContain(NOT_CLAIMED_COPY);
  });

  it("keeps LockedStreamPanel on an unclaimed page with no posts", async () => {
    mount(makeCard({ is_claimed: false, page_stream: { can_post: false } }));
    openActivity();
    expect(screen.getByText("STREAM LOCKED")).toBeInTheDocument();
    await waitFor(() => expect(feedCalls()).toHaveLength(1));
    expect(await screen.findByText("STREAM LOCKED")).toBeInTheDocument();
    expect(screen.queryByText("No posts yet")).toBeNull();
    expect(composer()).not.toBeInTheDocument();
    // ClaimCallout above the tabs is the single claim entry point: the
    // locked stream no longer points at it, in our jargon or otherwise
    // (blind review 2026-12-08).
    const panel = screen.getByRole("tabpanel");
    expect(panel.textContent).not.toMatch(/\bCTA\b|Operators:/);
    expect(within(panel).queryByRole("link", { name: /claim/i })).toBeNull();
    expect(within(panel).queryByRole("button", { name: /claim/i })).toBeNull();
  });

  it("keeps earlier posts, label included, on a page whose claim lapsed", async () => {
    feedAnswer = async () => feedResponse([makePost("feed_old")]);
    mount(makeCard({ is_claimed: false, page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("body of feed_old");
    expect(screen.getByRole("link", { name: LABEL })).toBeInTheDocument();
    expect(screen.queryByText("STREAM LOCKED")).toBeNull();
  });

  it("does not read the feed when the card has no page_stream block", async () => {
    mount(makeCard());
    openActivity();
    expect(screen.getByText("No posts yet")).toBeInTheDocument();
    expect(composer()).not.toBeInTheDocument();
    expect(feedCalls()).toHaveLength(0);
  });

  it("replaces the list with a retry only on a first-load failure", async () => {
    feedAnswer = async () => {
      throw new BccApiError("bcc_unavailable", "RAW SERVER TEXT", 503, null);
    };
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    expect(await screen.findByRole("alert")).toHaveTextContent(/temporarily unavailable/);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("No posts yet")).toBeNull();
    expect(document.body.textContent).not.toContain("RAW SERVER TEXT");
  });

  it("offers no retry on a permission denial", async () => {
    feedAnswer = async () => {
      throw new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, null);
    };
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("keeps the loaded posts when the next page fails, and withdraws LOAD MORE", async () => {
    feedAnswer = async (path) => {
      if (path.includes("cursor=c2")) {
        throw new BccApiError("bcc_unavailable", "RAW SERVER TEXT", 503, null);
      }
      return feedResponse([makePost("feed_1")], "c2");
    };
    mount(makeCard({ page_stream: { can_post: false } }));
    openActivity();
    await screen.findByText("body of feed_1");

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("body of feed_1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(screen.queryByText("End of the feed.")).toBeNull();
  });
});

describe("announcements in the header, above the counts", () => {
  const section = () => screen.queryByRole("region", { name: "Announcements" });
  const follows = (first: Element, later: Element) =>
    Boolean(first.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);

  it("comes after the name and the buttons, and before the counts and the tabs", async () => {
    getAnnouncementRotator.mockResolvedValue(
      announcementListResponse([PUBLISHED_ANNOUNCEMENT]),
    );
    mount(makeCard({ announcements: { capabilities: VISITOR_CAPABILITIES, has_any: true } }));
    await screen.findByText(PUBLISHED_ANNOUNCEMENT.title);

    const header = screen.getByRole("heading", { level: 1 }).closest("header") as HTMLElement;
    expect(header).toContainElement(section());
    expect(follows(header.querySelector("[data-header-actions]") as Element, section() as Element)).toBe(true);
    expect(follows(section() as Element, screen.getByRole("tablist"))).toBe(true);
    // Nothing above the rail any more: the strip at the top of the page went.
    expect(detailPage().firstElementChild).toHaveTextContent(/FLOOR/);
    expect(screen.getAllByText(PUBLISHED_ANNOUNCEMENT.title)).toHaveLength(1);
    expect(screen.queryByTestId("announcement-compose")).toBeNull();
  });

  it("offers the operator the button with nothing posted yet", async () => {
    mount(makeCard({ announcements: { capabilities: OWNER_CAPABILITIES } }));
    await waitFor(() => expect(getAnnouncementRotator).toHaveBeenCalled());
    expect(screen.getByTestId("announcement-compose")).toBeInTheDocument();
    expect(screen.queryByTestId("announcement-row")).toBeNull();
  });

  it("is not there without the capability block, and asks for nothing", () => {
    mount(makeCard());
    expect(section()).toBeNull();
    expect(getAnnouncementRotator).not.toHaveBeenCalled();
  });

  it("holds no skeleton, so a page with no notices does not jump", () => {
    getAnnouncementRotator.mockReturnValue(new Promise(() => {}));
    mount(makeCard({ announcements: { capabilities: VISITOR_CAPABILITIES } }));
    expect(section()).toBeNull();
  });

  function fillAndPublish() {
    const box = within(screen.getByTestId("announcement-composer"));
    fireEvent.change(box.getByLabelText("TITLE"), { target: { value: "Upgrade" } });
    fireEvent.change(box.getByLabelText("SUMMARY (REQUIRED)"), {
      target: { value: "Node upgrade tonight." },
    });
    fireEvent.change(box.getByLabelText("BODY (MARKDOWN)"), {
      target: { value: "Details of the upgrade." },
    });
    fireEvent.click(box.getByRole("button", { name: "PUBLISH" }));
  }

  it("opens the writing box in the page, publishes, closes and shows what was posted", async () => {
    mount(makeCard({ announcements: { capabilities: OWNER_CAPABILITIES } }));
    await waitFor(() => expect(getAnnouncementRotator).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByTestId("announcement-compose"));
    expect(screen.getByTestId("announcement-composer")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();

    getAnnouncementRotator.mockResolvedValue(
      announcementListResponse([PUBLISHED_ANNOUNCEMENT]),
    );
    fillAndPublish();

    await waitFor(() =>
      expect(createAnnouncement).toHaveBeenCalledWith(
        PAGE_ID,
        expect.objectContaining({
          title: "Upgrade",
          summary: "Node upgrade tonight.",
          body: "Details of the upgrade.",
          mode: "publish",
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByTestId("announcement-composer")).toBeNull());
    expect(await screen.findByText(PUBLISHED_ANNOUNCEMENT.title)).toBeInTheDocument();
  });

  it("keeps the box and the words on a refusal, and clears the refusal on reopen", async () => {
    createAnnouncement.mockRejectedValue(
      new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, null),
    );
    mount(makeCard({ announcements: { capabilities: OWNER_CAPABILITIES } }));
    fireEvent.click(screen.getByTestId("announcement-compose"));
    fillAndPublish();

    const box = within(screen.getByTestId("announcement-composer"));
    expect(await box.findByRole("alert")).toHaveTextContent(
      "You're not the verified operator of this validator any more.",
    );
    expect(box.getByLabelText("TITLE")).toHaveValue("Upgrade");

    fireEvent.click(box.getByRole("button", { name: "CANCEL" }));
    fireEvent.click(screen.getByTestId("announcement-compose"));
    await waitFor(() =>
      expect(within(screen.getByTestId("announcement-composer")).queryByRole("alert")).toBeNull(),
    );
  });

  it("has no Announcements tab", () => {
    mount(makeCard({ announcements: { capabilities: OWNER_CAPABILITIES } }));
    expect(screen.queryByRole("tab", { name: "Announcements" })).toBeNull();
  });
});

describe("the route shells' empty-state copy", () => {
  const read = (slug: string) =>
    readFileSync(
      join(process.cwd(), "src", "app", "(main)", "(app)", slug, "[slug]", "page.tsx"),
      "utf8",
    );

  it("never talks about claiming on the validator page, which is claimed when it shows", () => {
    expect(read("v")).not.toMatch(/claims this validator/i);
  });

  it("leaves the project and creator shells' copy as it was", () => {
    expect(read("p")).toContain("No releases yet");
    expect(read("c")).toContain("No drops yet");
  });
});
