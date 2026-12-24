/**
 * WRITE A REVIEW: a member who may not give a Caution review sees that
 * choice locked with the reason. The other choices stay as they are, and a
 * page that sends no answer behaves as before.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type PointsPermissionEntry } from "@/lib/api/types";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/v/atlas",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const createReview = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/posts-endpoints", async (orig) => ({ ...(await orig<Record<string, unknown>>()), createReview }));

const { ReviewCallout } = await import("@/components/review/ReviewCallout");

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
  createReview.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

const refused = (reason_code: string | null, numbers: Partial<PointsPermissionEntry> = {}): PointsPermissionEntry => ({
  allowed: false, unlock_hint: "RAW SERVER TEXT", reason_code, points: null, minimum: null, ...numbers,
});

/** Opened the way a member opens it: from the button on the page. */
function open(cautionPermission?: PointsPermissionEntry | null) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReviewCallout
        target={{ kind: "entity", pageId: 35 }}
        pageName="Fixture Validator"
        canReview
        unlockHint={null}
        cautionPermission={cautionPermission}
        hasReviewed={false}
        viewerAuthed
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "WRITE A REVIEW" }));
}

const caution = () => screen.getByRole("button", { name: /CAUTION/ });
const trust = () => screen.getByRole("button", { name: /TRUST/ });
const write = () =>
  fireEvent.change(screen.getByRole("textbox", { name: "YOUR REASONING" }), { target: { value: "Missed blocks." } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "POST REVIEW" }));

const POINTS = "Caution needs 4 points earned on BCC. You have 1.2. Reviews, vouches and backing from other members count. Wallet points don't.";

describe("Caution is locked", () => {
  it.each([
    [refused("points_required", { points: 1.2, minimum: 4 }), POINTS],
    [
      refused("points_required", { points: 1.2, minimum: 4, vouch_min_days: 7 }),
      `${POINTS} A vouch or backing counts once the member who gives it has been here for 7 days.`,
    ],
    [refused("tier_required"), "Caution needs Trusted or Elite standing."],
    [refused("verification_required"), "Caution needs a linked wallet or GitHub."],
    [refused("downvote_after_dispute"), "You can't downvote this page again. BCC staff decided your earlier downvote was unfair."],
    [refused("a_reason_from_later"), "You can't choose Caution here."],
    [refused(null), "You can't choose Caution here."],
  ])("%j says why, and can't be chosen", (permission, reason) => {
    open(permission);
    expect(caution()).toBeDisabled();
    expect(caution()).toHaveAccessibleDescription(reason);
    fireEvent.click(caution());
    write();
    expect(caution()).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "POST REVIEW" })).toBeDisabled();
    expect(document.body).not.toHaveTextContent("RAW SERVER TEXT");
  });

  it("the other choices still work, and don't carry the reason", async () => {
    open(refused("points_required", { points: 1.2, minimum: 4 }));
    expect(trust()).toBeEnabled();
    expect(trust()).not.toHaveAccessibleDescription();
    fireEvent.click(trust());
    write();
    send();
    await waitFor(() => expect(createReview).toHaveBeenCalledWith({ target_page_id: 35, grade: "trust", content: "Missed blocks." }));
  });
});

describe("Caution is open", () => {
  it.each([[undefined], [null], [{ ...refused(null), allowed: true, points: 5, minimum: 4 }]])(
    "%j: no line, and it can be sent", async (permission) => {
      open(permission);
      expect(caution()).toBeEnabled();
      expect(caution()).not.toHaveAccessibleDescription();
      fireEvent.click(caution());
      write();
      send();
      await waitFor(() => expect(createReview).toHaveBeenCalledWith(expect.objectContaining({ grade: "caution" })));
    },
  );

  it("the server couldn't check: it says so, and the click still asks", async () => {
    open(refused("unavailable"));
    expect(caution()).toBeEnabled();
    expect(caution()).toHaveAccessibleDescription("We couldn't check whether you can choose Caution. You can still try.");
    fireEvent.click(caution());
    write();
    send();
    await waitFor(() => expect(createReview).toHaveBeenCalledTimes(1));
  });

  it("refused after the click: the same words, and the text stays", async () => {
    createReview.mockRejectedValue(
      new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, {
        error: { code: "bcc_forbidden", message: "x", status: 403, data: { reason: "points_required", points: 1.2, minimum: 4 } },
      } as never),
    );
    open();
    fireEvent.click(caution());
    write();
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent(POINTS);
    expect(screen.getByRole("textbox", { name: "YOUR REASONING" })).toHaveValue("Missed blocks.");
  });
});
