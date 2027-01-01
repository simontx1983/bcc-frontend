/**
 * A signed-in visitor's further actions on a member's page: what stands in the
 * menu beside the name, each by its own server gate, and that what an action
 * has to say stands outside the menu, which closes on the press.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type MemberProfile } from "@/lib/api/types";

const h = vi.hoisted(() => ({
  removeReview: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams(),
  posted: null as null | (() => void),
  caution: undefined as unknown,
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: h.refresh, push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/u/mara",
  useSearchParams: () => h.params,
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@/lib/api/posts-endpoints", () => ({ removeReview: h.removeReview }));
vi.mock("@/hooks/useBlocks", () => ({
  useBlockUser: () => ({ mutate: vi.fn(), isPending: false }),
  useUnblockUser: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/composer/Composer", () => ({
  Composer: (p: { reviewTargetUserId?: number; cautionPermission?: unknown; onReviewPosted: () => void; onClose: () => void }) => {
    h.posted = p.onReviewPosted;
    h.caution = p.cautionPermission;
    return (
      <div role="dialog" aria-label={`Review of member ${p.reviewTargetUserId}`}>
        <button type="button" onClick={p.onClose}>Close</button>
      </div>
    );
  },
}));
vi.mock("@/components/profile/ReportMemberModal", () => ({
  ReportMemberModal: (p: { reportedUserId: number }) => <div role="dialog" aria-label={`Report member ${p.reportedUserId}`} />,
}));

import { MemberMoreActions, MemberMoreLines, MemberMoreMenu } from "./MemberMoreActions";

const allow = { allowed: true, unlock_hint: null };
const lock = (unlock_hint: string | null) => ({ allowed: false, unlock_hint });

function profile({
  permissions = {},
  review = allow,
  caution,
  reviewed = false,
  blocking = false,
}: { permissions?: Record<string, unknown>; review?: unknown; caution?: unknown; reviewed?: boolean; blocking?: boolean } = {}): MemberProfile {
  return {
    user_id: 42,
    handle: "mara",
    viewer_blocking: blocking,
    permissions: { can_message: allow, can_report: allow, can_block: allow, ...permissions },
    card: { id: 42, handle: "mara", review_target_id: 9042, viewer_has_reviewed: reviewed, permissions: { can_review: review, can_review_caution: caution } },
  } as unknown as MemberProfile;
}

const tree = (p: MemberProfile) => (
  <MemberMoreActions profile={p} name="Mara Quinn">
    <h1>Mara Quinn</h1>
    <MemberMoreMenu />
    <div data-testid="row">
      <MemberMoreLines />
    </div>
  </MemberMoreActions>
);
const show = (p: MemberProfile) => {
  const view = render(tree(p));
  openMenu();
  return view;
};
const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "More actions" }));
const item = (name: string | RegExp) => screen.getByRole("menuitem", { name });
const labels = () => screen.getAllByRole("menuitem").map((i) => i.querySelector("span")?.textContent);
const row = () => within(screen.getByTestId("row"));

beforeEach(() => {
  h.removeReview.mockReset().mockResolvedValue({ ok: true });
  h.refresh.mockReset();
  h.params = new URLSearchParams();
  h.posted = null;
  h.caution = undefined;
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe("what is in the menu", () => {
  it("Message, a review, Share, a line, Report, Block", () => {
    show(profile());
    expect(labels()).toEqual(["MESSAGE", "WRITE A REVIEW", "SHARE", "REPORT", "BLOCK"]);
    expect(screen.getByRole("separator").previousElementSibling).toBe(item("Share Mara Quinn's profile"));
    expect(item("Message Mara Quinn")).toHaveAttribute("href", "/messages/new?to_handle=mara");
    expect(item("REPORT")).toHaveAccessibleDescription("Moderation flag. Not disagreement.");
    expect(item("Block @mara")).toBeInTheDocument();
  });

  it("each locked one stands there with the server's reason", () => {
    show(profile({
      permissions: { can_message: lock("Turn your messages on first."), can_report: lock("Reach Neutral standing to report.") },
      review: lock("Become an Apprentice to write reviews."),
    }));
    for (const [name, why] of [
      ["Message Mara Quinn", "Turn your messages on first."],
      ["WRITE A REVIEW", "Become an Apprentice to write reviews."],
      ["REPORT", "Reach Neutral standing to report."],
    ] as const) {
      expect(item(name)).toHaveAttribute("aria-disabled", "true");
      expect(item(name)).toHaveAccessibleDescription(why);
    }
    fireEvent.click(item("REPORT"));
    fireEvent.click(item("WRITE A REVIEW"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("refused without a reason: not offered at all", () => {
    show(profile({ permissions: { can_message: lock(null), can_report: lock(null), can_block: lock(null) } }));
    expect(labels()).toEqual(["WRITE A REVIEW", "SHARE"]);
  });

  it("a reason code the viewer can do nothing about hides Message, hint or not", () => {
    show(profile({ permissions: { can_message: { ...lock("No."), reason_code: "unavailable" } } }));
    expect(labels()).not.toContain("MESSAGE");
    cleanup();
    show(profile({ permissions: { can_message: { ...lock("Your messages are off."), reason_code: "sender_chat_disabled" } } }));
    expect(labels()).toContain("MESSAGE");
  });

  it("an older server that doesn't send can_report: no REPORT", () => {
    show(profile({ permissions: { can_report: undefined } }));
    expect(labels()).not.toContain("REPORT");
  });
});

describe("what an action says outlives the menu", () => {
  it("REPORT opens its window for this member", async () => {
    show(profile());
    fireEvent.click(item("REPORT"));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(await row().findByRole("dialog", { name: "Report member 42" })).toBeInTheDocument();
  });

  it("a posted review says so under the buttons, also once the page has the removal", () => {
    const view = show(profile());
    fireEvent.click(item("WRITE A REVIEW"));
    expect(row().getByRole("dialog", { name: "Review of member 42" })).toBeInTheDocument();
    const line = row().getAllByRole("status")[0]!;
    expect(line).toBeEmptyDOMElement();
    h.posted?.();
    fireEvent.click(row().getByRole("button", { name: "Close" }));
    expect(h.refresh).toHaveBeenCalled();
    view.rerender(tree(profile({ reviewed: true })));
    expect(line).toBeInTheDocument();
    expect(line).toHaveTextContent("Your review is posted.");
    openMenu();
    expect(labels()).toContain("REMOVE YOUR REVIEW");
  });

  it("a refused removal stays in its question", async () => {
    h.removeReview.mockRejectedValue(new BccApiError("bcc_rate_limited", "RAW", 429, null));
    show(profile({ reviewed: true, review: lock("Not now.") }));
    // Removing one's own review is never locked by the gate for writing one.
    fireEvent.click(item("REMOVE YOUR REVIEW"));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove review" }));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveTextContent("Too many attempts — wait a moment and retry."));
    expect(h.removeReview).toHaveBeenCalledWith(9042);
  });

  it("a disputed review: the window says what deleting it does, and sends that", async () => {
    const mine = profile({ reviewed: true });
    mine.card.viewer_review_disputed = true;
    show(mine);
    fireEvent.click(item("REMOVE YOUR REVIEW"));
    expect(screen.getByRole("dialog")).toHaveTextContent("If you delete it, the dispute ends");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove review" }));
    await waitFor(() => expect(h.removeReview).toHaveBeenCalledExactlyOnceWith(9042, { endDispute: true }));
  });

  it("a review that can't be changed while it is disputed: why", () => {
    show(profile({ review: { ...lock("Not now."), reason_code: "review_disputed" } }));
    expect(item("WRITE A REVIEW")).toHaveAccessibleDescription(
      "This review is disputed, so it can't be changed until the dispute ends.",
    );
  });

  it("someone you blocked: the line stands without opening the menu", () => {
    render(tree(profile({ blocking: true })));
    expect(row().getByText("Blocked @mara.")).toBeInTheDocument();
    openMenu();
    expect(labels()).toContain("UNBLOCK");
  });

  it("a link to the review form opens it", () => {
    h.params = new URLSearchParams("compose=review");
    render(tree(profile()));
    expect(row().getByRole("dialog", { name: "Review of member 42" })).toBeInTheDocument();
  });

  it("the review form gets the card's own answer about Caution", () => {
    h.params = new URLSearchParams("compose=review");
    const caution = { allowed: false, unlock_hint: null, reason_code: "points_required", points: 1.2, minimum: 3 };
    render(tree(profile({ caution })));
    expect(h.caution).toBe(caution);
  });
});
