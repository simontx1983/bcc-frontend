/**
 * The three confirms that were the browser's `window.confirm` now ask in the
 * app's own ConfirmDialog:
 *
 *   - VOUCHED, pressed again  (AttestationActionCluster, a card's Vouch pill,
 *     the author card: all three through RevokeVouchDialog)
 *   - REMOVE YOUR REVIEW      (ReviewCallout)
 *   - Request review → on a finding (FindingsSection)
 *
 * What is pinned for each: the trigger only opens the dialog and sends
 * nothing; window.confirm is never called; Cancel and Escape send nothing;
 * Confirm sends exactly once, even on a double click; a failed send keeps the
 * dialog open with the mapped reason and the retry label (and the inline line
 * under the button is not shown a second time behind it).
 *
 * Only the API functions are faked. Fixtures only.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { removeComments } from "@/app/source-comments.testing";
import { BccApiError, type RankFinding, type ViewerAttestation } from "@/lib/api/types";

/** A call to the browser's own prompts: `window.confirm(`, a bare `confirm(`, or alert / prompt. */
const NATIVE_PROMPT = /\b(?:window\s*\.\s*)?(?:confirm|alert|prompt)\s*\(|\bwindow\s*\.\s*(?:confirm|alert|prompt)\b/;

const api = vi.hoisted(() => ({
  castAttestation: vi.fn(),
  revokeAttestation: vi.fn(),
  removeReview: vi.fn(),
  requestFindingAppeal: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/attestations-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  castAttestation: api.castAttestation,
  revokeAttestation: api.revokeAttestation,
}));
vi.mock("@/lib/api/posts-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  removeReview: api.removeReview,
}));
vi.mock("@/lib/api/ranks-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  requestFindingAppeal: api.requestFindingAppeal,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/v/example",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: unknown } & Record<string, unknown>) => (
    <a href={String(href)} {...rest}>
      {children as never}
    </a>
  ),
}));
// The review composer has its own suite; here it only has to not render.
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));

// The default 1s wait for an async failure to reach the dialog is too tight
// when CI (or a full local run) has every core busy.
configure({ asyncUtilTimeout: 4000 });

import { ActionBar } from "@/components/cards/CardActionBar";
import { AuthorVouchButton } from "@/components/identity/AuthorVouchButton";
import { AttestationActionCluster } from "@/components/profile/AttestationActionCluster";
import { FindingsSection, REQUEST_REVIEW_COPY } from "@/components/profile/FindingsSection";
import { ReviewCallout } from "@/components/review/ReviewCallout";
import { REMOVE_REVIEW_COPY } from "@/lib/copy/remove-review";
import { REVOKE_VOUCH_COPY } from "@/lib/copy/trust-layer";

beforeAll(() => {
  // The Dialog reads reduced motion.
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

let client: QueryClient;
let native: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  native = vi.spyOn(window, "confirm");
});
afterEach(() => {
  // Whatever happened, the browser's own prompt was never used.
  expect(native).not.toHaveBeenCalled();
  native.mockRestore();
  cleanup();
  vi.clearAllMocks();
});

const wrap = (ui: ReactElement) => <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const dialog = (title: string) => screen.getByRole("dialog", { name: title });
const noDialog = () => expect(screen.queryByRole("dialog")).toBeNull();
const serverDown = () => new BccApiError("bcc_unavailable", "raw server prose", 503, null);

// ─────────────────────────────────────────────────────────────────────────
// VOUCHED, pressed again
// ─────────────────────────────────────────────────────────────────────────

const mine = { vouch: { id: 31 }, stand_behind: null } as unknown as ViewerAttestation;
const may = { allowed: true, unlock_hint: null };
const NAME = "Example Validator";
const authorButton = (size: "byline" | "card", vouch: ViewerAttestation = mine, canVouch: object = may) => (
  <AuthorVouchButton targetUserId={7} displayName={NAME} viewerAttestation={vouch} canVouch={canVouch as never} size={size} />
);
const pill = (card_kind: string, vouch: ViewerAttestation = mine) => (
  <ActionBar
    isPulled={false}
    card={
      {
        id: 7, name: NAME, card_kind, handle: "example", is_claimed: true, links: { self: "/v/example" },
        permissions: { can_watch: may, can_vouch: may }, viewer_attestation: vouch, viewer_is_watching: false, viewer_watch: null,
      } as never
    }
  />
);

describe.each([
  {
    where: "a page's row of buttons",
    vouch: () => (
      <AttestationActionCluster
        targetKind="validator_card" targetId={7} targetName={NAME} canVouch={{ allowed: true, unlock_hint: null }}
        viewerAttestation={mine}
      />
    ),
    trigger: "VOUCHED", whose: "its", refreshes: 1,
  },
  { where: "a validator's card", vouch: () => pill("validator"), trigger: `Withdraw your vouch for ${NAME}`, whose: "its", refreshes: 0 },
  { where: "a member's card", vouch: () => pill("member"), trigger: `Withdraw your vouch for ${NAME}`, whose: "their", refreshes: 0 },
  { where: "the author card", vouch: () => authorButton("card"), trigger: `Remove your vouch for ${NAME}`, whose: "their", refreshes: 0 },
  { where: "a byline", vouch: () => authorButton("byline"), trigger: `Remove your vouch for ${NAME}`, whose: "their", refreshes: 0 },
] as const)("removing a vouch confirms in the app's dialog: $where", ({ vouch, trigger, whose, refreshes }) => {
  const open = () => fireEvent.click(button(trigger));
  const body = REVOKE_VOUCH_COPY.body(NAME, whose);

  it("opens the dialog and sends nothing yet", () => {
    render(wrap(vouch()));
    open();
    expect(dialog(REVOKE_VOUCH_COPY.title)).toHaveTextContent(body);
    expect(api.revokeAttestation).not.toHaveBeenCalled();
  });

  it("Keep vouch and Escape close it and send nothing", async () => {
    render(wrap(vouch()));
    open();
    fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.cancel }));
    await waitFor(noDialog);
    open();
    fireEvent.keyDown(dialog(REVOKE_VOUCH_COPY.title), { key: "Escape" });
    await waitFor(noDialog);
    expect(api.revokeAttestation).not.toHaveBeenCalled();
  });

  it("Remove vouch sends once (even on a double click), closes and refreshes", async () => {
    api.revokeAttestation.mockResolvedValue({ ok: true });
    render(wrap(vouch()));
    open();
    const confirm = within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.confirm });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(noDialog);
    // A page is read again; a card and the author card show it by themselves.
    expect(refresh).toHaveBeenCalledTimes(refreshes);
    expect(api.revokeAttestation).toHaveBeenCalledTimes(1);
    expect(api.revokeAttestation).toHaveBeenCalledWith(31);
  });

  it("a failure shows inside the dialog, which stays open with the retry label; nothing repeats behind it", async () => {
    api.revokeAttestation.mockRejectedValue(serverDown());
    render(wrap(vouch()));
    open();
    fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.confirm }));
    const inDialog = dialog(REVOKE_VOUCH_COPY.title);
    const alert = await within(inDialog).findByText(/./, { selector: "[role='alert'], p" });
    expect(alert).toBeInTheDocument();
    expect(within(inDialog).getByRole("button", { name: REVOKE_VOUCH_COPY.retry })).toBeInTheDocument();
    expect(screen.queryByText("raw server prose")).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
    // The line that normally sits under the button is not drawn a second time.
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("after a failure, Keep vouch closes it and the inline line is the one place the reason shows", async () => {
    api.revokeAttestation.mockRejectedValue(serverDown());
    render(wrap(vouch()));
    open();
    fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.confirm }));
    await within(dialog(REVOKE_VOUCH_COPY.title)).findByRole("button", { name: REVOKE_VOUCH_COPY.retry });
    // The old reason is gone while it tries again.
    let fail = () => {};
    api.revokeAttestation.mockReturnValue(new Promise((_ok, no) => (fail = () => no(serverDown()))));
    fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.retry }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    await act(async () => fail());
    await within(dialog(REVOKE_VOUCH_COPY.title)).findByRole("button", { name: REVOKE_VOUCH_COPY.retry });
    fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.cancel }));
    await waitFor(noDialog);
    // Cancel clears the error: nothing is left over from the abandoned attempt.
    expect(screen.queryByRole("alert")).toBeNull();
    open();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.confirm })).toBeEnabled();
  });

  it("while it is being removed the dialog can't be left, so the outcome is always told", async () => {
    let fail = () => {};
    api.revokeAttestation.mockReturnValue(new Promise((_ok, no) => (fail = () => no(serverDown()))));
    render(wrap(vouch()));
    open();
    fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.confirm }));
    await waitFor(() =>
      expect(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.cancel })).toBeDisabled(),
    );
    fireEvent.keyDown(dialog(REVOKE_VOUCH_COPY.title), { key: "Escape" });
    await act(async () => fail());
    expect(await within(dialog(REVOKE_VOUCH_COPY.title)).findByRole("alert")).toBeInTheDocument();
  });
});

const none = { vouch: null, stand_behind: null } as unknown as ViewerAttestation;
const yes = () =>
  fireEvent.click(within(dialog(REVOKE_VOUCH_COPY.title)).getByRole("button", { name: REVOKE_VOUCH_COPY.confirm }));

// Neither of them is read again by itself after a vouch.
describe.each([
  { where: "a card", ui: (vouch: ViewerAttestation) => pill("member", vouch), on: `Withdraw your vouch for ${NAME}` },
  { where: "the author card", ui: (vouch: ViewerAttestation) => authorButton("card", vouch), on: `Remove your vouch for ${NAME}` },
])("$where shows at once what was saved", ({ ui, on }) => {
  const off = `Vouch for ${NAME}`;

  it("a vouch just given can be taken back, and given again", async () => {
    api.castAttestation.mockResolvedValue({ status: "created", id: 88, kind: "vouch" });
    api.revokeAttestation.mockResolvedValue({ id: 88 });
    render(wrap(ui(none)));
    fireEvent.click(button(off));
    fireEvent.click(await screen.findByRole("button", { name: on }));
    yes();
    await waitFor(() => expect(button(off)).toBeEnabled());
    expect(api.revokeAttestation).toHaveBeenCalledExactlyOnceWith(88);
    fireEvent.click(button(off));
    await screen.findByRole("button", { name: on });
    expect(api.castAttestation).toHaveBeenCalledTimes(2);
  });
});

describe("the author card's button", () => {
  it("follows the server again once its answer changes", async () => {
    api.revokeAttestation.mockResolvedValue({ id: 31 });
    const { rerender } = render(wrap(authorButton("card")));
    fireEvent.click(button(`Remove your vouch for ${NAME}`));
    yes();
    await screen.findByRole("button", { name: `Vouch for ${NAME}` });
    rerender(wrap(authorButton("card", none)));
    expect(button(`Vouch for ${NAME}`)).toBeEnabled();
    // Vouched again from another place on the page.
    rerender(wrap(authorButton("card", { ...mine, vouch: { id: 99 } } as never)));
    expect(button(`Remove your vouch for ${NAME}`)).toBeEnabled();
  });

  it("keeps the question while it is open, for a member who may no longer vouch", () => {
    const no = { allowed: false, unlock_hint: null };
    const { rerender } = render(wrap(authorButton("card", mine, no)));
    fireEvent.click(button(`Remove your vouch for ${NAME}`));
    rerender(wrap(authorButton("card", none, no)));
    expect(dialog(REVOKE_VOUCH_COPY.title)).toBeInTheDocument();
    yes();
    noDialog();
    expect(screen.queryByRole("button")).toBeNull();
    expect(api.revokeAttestation).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────
// REMOVE YOUR REVIEW
// ─────────────────────────────────────────────────────────────────────────

describe("REMOVE YOUR REVIEW confirms in the app's dialog", () => {
  const callout = (hasReviewed = true) => (
    <ReviewCallout
      target={{ kind: "entity", pageId: 7 }}
      pageName="Example Validator"
      canReview
      unlockHint={null}
      hasReviewed={hasReviewed}
      viewerAuthed
    />
  );
  const open = () => fireEvent.click(button("REMOVE YOUR REVIEW"));
  const body = REMOVE_REVIEW_COPY.body("Example Validator", "its");

  it("opens the dialog and sends nothing yet", () => {
    render(wrap(callout()));
    open();
    expect(dialog(REMOVE_REVIEW_COPY.title)).toHaveTextContent(body);
    expect(api.removeReview).not.toHaveBeenCalled();
  });

  it("says their trust for a person", () => {
    render(
      wrap(
        <ReviewCallout
          target={{ kind: "member", userId: 42, removePageId: 9042 }}
          pageName="Mara Quinn"
          canReview
          unlockHint={null}
          hasReviewed
          viewerAuthed
        />,
      ),
    );
    open();
    expect(dialog(REMOVE_REVIEW_COPY.title)).toHaveTextContent(
      "Your review of Mara Quinn will be deleted, including what you wrote, and will stop counting toward their trust. Comments on it and any reply from Mara Quinn go too.",
    );
  });

  it("Keep review and Escape close it and send nothing", async () => {
    render(wrap(callout()));
    open();
    fireEvent.click(within(dialog(REMOVE_REVIEW_COPY.title)).getByRole("button", { name: REMOVE_REVIEW_COPY.cancel }));
    await waitFor(noDialog);
    open();
    fireEvent.keyDown(dialog(REMOVE_REVIEW_COPY.title), { key: "Escape" });
    await waitFor(noDialog);
    expect(api.removeReview).not.toHaveBeenCalled();
  });

  it("Remove review sends once (even on a double click), closes and refreshes", async () => {
    api.removeReview.mockResolvedValue({ ok: true, page_id: 7 });
    render(wrap(callout()));
    open();
    const confirm = within(dialog(REMOVE_REVIEW_COPY.title)).getByRole("button", { name: REMOVE_REVIEW_COPY.confirm });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(api.removeReview).toHaveBeenCalledTimes(1);
    expect(api.removeReview).toHaveBeenCalledWith(7);
    await waitFor(noDialog);
  });

  it("a failure shows inside the dialog, which stays open with the retry label; nothing repeats behind it", async () => {
    api.removeReview.mockRejectedValue(serverDown());
    render(wrap(callout()));
    open();
    fireEvent.click(within(dialog(REMOVE_REVIEW_COPY.title)).getByRole("button", { name: REMOVE_REVIEW_COPY.confirm }));
    const inDialog = dialog(REMOVE_REVIEW_COPY.title);
    expect(await within(inDialog).findByRole("button", { name: REMOVE_REVIEW_COPY.retry })).toBeInTheDocument();
    expect(screen.queryByText("raw server prose")).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    // And the retry sends again.
    api.removeReview.mockResolvedValue({ ok: true, page_id: 7 });
    fireEvent.click(within(dialog(REMOVE_REVIEW_COPY.title)).getByRole("button", { name: REMOVE_REVIEW_COPY.retry }));
    await waitFor(() => expect(api.removeReview).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("is busy until the refreshed page is there, and a new review can be removed again", async () => {
    let arrive = () => {};
    refresh.mockImplementationOnce(() => new Promise<void>((resolve) => (arrive = resolve)));
    api.removeReview.mockResolvedValue({ ok: true, page_id: 7 });
    const { rerender } = render(wrap(callout()));
    open();
    fireEvent.click(within(dialog(REMOVE_REVIEW_COPY.title)).getByRole("button", { name: REMOVE_REVIEW_COPY.confirm }));
    await waitFor(noDialog);
    expect(button("REMOVING…")).toBeDisabled();

    await act(async () => arrive());
    rerender(wrap(callout(false)));
    expect(button("WRITE A REVIEW")).toBeEnabled();
    // The member writes a new one: same page, same component.
    rerender(wrap(callout(true)));
    expect(button("REMOVE YOUR REVIEW")).toBeEnabled();
    open();
    expect(dialog(REMOVE_REVIEW_COPY.title)).toBeInTheDocument();
  });
});

// ─────────────────────────────────────────────────────────────────────────
// Request review on a finding
// ─────────────────────────────────────────────────────────────────────────

describe("Request review on a finding confirms in the app's dialog", () => {
  const finding: RankFinding = {
    id: 11,
    type: "coordinated_voting",
    severity: "moderate",
    score_penalty: 3,
    ceiling_rank: null,
    ceiling_expires_at: null,
    penalty_expires_at: "2027-01-01 00:00:00",
    appeal_status: "",
    status: "active",
    created_at: "2026-12-01 00:00:00",
  };
  const section = () => <FindingsSection findings={[finding]} />;
  const open = () => fireEvent.click(button(/request review/i));

  it("opens the dialog and sends nothing yet", () => {
    render(wrap(section()));
    open();
    expect(dialog(REQUEST_REVIEW_COPY.title)).toHaveTextContent(REQUEST_REVIEW_COPY.body);
    expect(api.requestFindingAppeal).not.toHaveBeenCalled();
  });

  it("Not now and Escape close it and send nothing", async () => {
    render(wrap(section()));
    open();
    fireEvent.click(within(dialog(REQUEST_REVIEW_COPY.title)).getByRole("button", { name: REQUEST_REVIEW_COPY.cancel }));
    await waitFor(noDialog);
    open();
    fireEvent.keyDown(dialog(REQUEST_REVIEW_COPY.title), { key: "Escape" });
    await waitFor(noDialog);
    expect(api.requestFindingAppeal).not.toHaveBeenCalled();
  });

  it("Request review sends once (even on a double click), closes and shows the requested line", async () => {
    api.requestFindingAppeal.mockResolvedValue({ ok: true, finding_id: 11, appeal_status: "requested" });
    render(wrap(section()));
    open();
    const confirm = within(dialog(REQUEST_REVIEW_COPY.title)).getByRole("button", { name: REQUEST_REVIEW_COPY.confirm });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(api.requestFindingAppeal).toHaveBeenCalledTimes(1);
    expect(api.requestFindingAppeal).toHaveBeenCalledWith(11);
    await waitFor(noDialog);
    expect(screen.getByText("Review requested.")).toBeInTheDocument();
  });

  it("a failure shows inside the dialog, which stays open with the retry label; nothing repeats behind it", async () => {
    api.requestFindingAppeal.mockRejectedValue(serverDown());
    render(wrap(section()));
    open();
    fireEvent.click(within(dialog(REQUEST_REVIEW_COPY.title)).getByRole("button", { name: REQUEST_REVIEW_COPY.confirm }));
    const inDialog = dialog(REQUEST_REVIEW_COPY.title);
    expect(await within(inDialog).findByRole("button", { name: REQUEST_REVIEW_COPY.retry })).toBeInTheDocument();
    expect(screen.queryByText("raw server prose")).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("'already requested' closes the dialog and says so in the row", async () => {
    api.requestFindingAppeal.mockRejectedValue(new BccApiError("bcc_conflict", "raw", 409, null));
    render(wrap(section()));
    open();
    fireEvent.click(within(dialog(REQUEST_REVIEW_COPY.title)).getByRole("button", { name: REQUEST_REVIEW_COPY.confirm }));
    await waitFor(noDialog);
    expect(screen.getByRole("alert")).toHaveTextContent("A review was already requested.");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// The guard: no native prompt anywhere in the app's own code
// ─────────────────────────────────────────────────────────────────────────

describe("no browser confirm / alert / prompt under src (comments aside)", () => {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--", "src"], {
    cwd: process.cwd(),
    encoding: "utf-8",
  })
    .split("\n")
    .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.(test|testing)\.tsx?$/.test(f));

  it("scans the whole tree (a floor, so an empty listing cannot pass)", () => {
    expect(files.length).toBeGreaterThan(300);
  });

  it("finds a planted call (the scan can fail)", () => {
    const planted = removeComments('const ok = window.confirm("Remove it?");', "planted.tsx");
    expect(NATIVE_PROMPT.test(planted)).toBe(true);
    expect(NATIVE_PROMPT.test(removeComments('// window.confirm("x")\nconst a = 1;', "planted.tsx"))).toBe(false);
  });

  it("no source file calls one", () => {
    const hits = files.filter((f) => NATIVE_PROMPT.test(removeComments(readFileSync(resolve(process.cwd(), f), "utf-8"), f)));
    expect(hits).toEqual([]);
    // Reads and strips comments from every source file: slow on a loaded machine.
  }, 30_000);
});

/** The owner-approved wording, word for word (2026-12-15). */
describe("the dialogs' approved wording", () => {
  it("vouch", () => {
    expect(REVOKE_VOUCH_COPY.title).toBe("Remove your vouch?");
    expect(REVOKE_VOUCH_COPY.body("{page}", "its")).toBe(
      "Your vouch for {page} will be removed and will stop counting toward its trust.",
    );
    expect(REVOKE_VOUCH_COPY.body("{member}", "their")).toBe(
      "Your vouch for {member} will be removed and will stop counting toward their trust.",
    );
    expect([REVOKE_VOUCH_COPY.cancel, REVOKE_VOUCH_COPY.confirm, REVOKE_VOUCH_COPY.retry]).toEqual([
      "Keep vouch",
      "Remove vouch",
      "Try again",
    ]);
  });

  it("review", () => {
    expect(REMOVE_REVIEW_COPY.title).toBe("Remove your review?");
    expect(REMOVE_REVIEW_COPY.body("{page}", "its")).toBe(
      "Your review of {page} will be deleted, including what you wrote, and will stop counting toward its trust. Comments on it and any reply from the owner go too.",
    );
    expect(REMOVE_REVIEW_COPY.body("{member}", "their")).toBe(
      "Your review of {member} will be deleted, including what you wrote, and will stop counting toward their trust. Comments on it and any reply from {member} go too.",
    );
    expect([REMOVE_REVIEW_COPY.cancel, REMOVE_REVIEW_COPY.confirm, REMOVE_REVIEW_COPY.retry]).toEqual([
      "Keep review",
      "Remove review",
      "Try again",
    ]);
  });

  it("finding", () => {
    expect(REQUEST_REVIEW_COPY.title).toBe("Request a review?");
    expect(REQUEST_REVIEW_COPY.body).toBe("You can request one review per finding.");
    expect([REQUEST_REVIEW_COPY.cancel, REQUEST_REVIEW_COPY.confirm, REQUEST_REVIEW_COPY.retry]).toEqual([
      "Not now",
      "Request review",
      "Try again",
    ]);
  });
});
