/**
 * A suspended member may read, not write. The server refuses every write with
 * the same answer, so every form must say the same sentence, and never "Try
 * again" or something about ranks, locked fields or another wallet.
 *
 * Three parts: the shared helper, the text functions that decide something
 * before it, and a scan of the source, so that a new form can't leave it out.
 */
import { readdirSync, readFileSync } from "node:fs";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Client from "@/lib/api/client";
import type { Card, GroupDetailResponse } from "@/lib/api/types";

const request = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://bcc.test" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "7", handle: "alice" } }, status: "authenticated" }),
  getSession: async () => null,
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof Client>()),
  bccFetchAsClient: request,
}));
vi.mock("@/lib/api/bcc-trust-client", () => ({ bccTrustFetch: request }));

const { ActionBar } = await import("@/components/cards/CardActionBar");
const { Crest } = await import("@/components/cards/Crest");
const { humanizeError: composerError } = await import("@/components/composer/useComposerSubmit");
const { reactionFailureCopy } = await import("@/components/feed/ReactionFailureNotice");
const { humanizeMembershipDecisionError } = await import("@/components/groups/GroupMembershipAdmin");
const { humanizeJoinRequestError, humanizeMembershipError } = await import("@/components/groups/GroupMembershipStrip");
const { GroupTransferOwnership } = await import("@/components/groups/GroupTransferOwnership");
const { humanizeError: hallError } = await import("@/components/halls/HallMembershipControls");
const { TrustQuestShareAction } = await import("@/components/profile/TrustQuestShareAction");
const { humanizeConfirmError } = await import("@/components/settings/profile/AccountConfirm");
const { humanizeBioError } = await import("@/components/settings/profile/BioEditor");
const { humanizeRecoveryError } = await import("@/components/settings/RecoveryEmail");
const { humanizeUnlinkError } = await import("@/components/settings/WalletsSection");
const { teamWriteErrorCopy } = await import("@/components/validator-team/team-copy");
const { humanizeValidatorJoinError } = await import("@/hooks/useValidatorGroups");
const { watchErrorCopy } = await import("@/hooks/useWatch");
const { humanizeCode } = await import("@/lib/api/errors");
const { BccApiError } = await import("@/lib/api/types");
const { humanizeLinkError } = await import("@/lib/wallet/linkFlow");

const SENTENCE = "Your account is suspended, so you can't do this.";

const refusal = (data?: Record<string, unknown>) =>
  new BccApiError("bcc_forbidden", "For the log.", 403, {
    error: { code: "bcc_forbidden", message: "For the log.", status: 403, ...(data !== undefined ? { data } : {}) },
  } as never);
/** What the server answers to every write of a suspended member. */
const suspended = () => refusal({ reason_code: "account_suspended" });
/** The same refusal while the member hasn't answered the one question (auth/TermsQuestion). */
const unanswered = () => refusal({ reason_code: "terms_pending" });
const ANSWER_FIRST = "Answer the question at the bottom of the page first. Then you can do this.";

describe("the shared helper", () => {
  const MAP = { bcc_forbidden: "That field is locked." };

  it("a suspension comes before the form's own words", () => {
    expect(humanizeCode(suspended(), MAP, "Try again.")).toBe(SENTENCE);
    expect(humanizeCode(suspended(), {}, "Try again.")).toBe(SENTENCE);
  });

  it("so does the open question", () => {
    expect(humanizeCode(unanswered(), MAP, "Try again.")).toBe(ANSWER_FIRST);
  });

  it.each([[undefined], [{ reason_code: "not_claimer" }], [{ reason: "below_neutral" }]])(
    "any other forbidden answer (%j) keeps the form's words",
    (data) => {
      expect(humanizeCode(refusal(data), MAP, "Try again.")).toBe("That field is locked.");
    },
  );
});

describe("the text functions that decide something themselves", () => {
  it.each<[string, (err: unknown) => string | null]>([
    ["a post", composerError],
    ["a stoke", (e) => reactionFailureCopy(e, "stoke", false)],
    ["taking back a helpful mark", (e) => reactionFailureCopy(e, "helpful", true)],
    ["joining a group", (e) => humanizeMembershipError(e, "join", "group")],
    ["joining a Hall from its card", (e) => humanizeMembershipError(e, "join", "Hall")],
    ["leaving a group", (e) => humanizeMembershipError(e, "leave", "group")],
    ["asking to join", (e) => humanizeJoinRequestError(e, "request")],
    ["answering an invitation", (e) => humanizeJoinRequestError(e, "answer")],
    ["approving a request", (e) => humanizeMembershipDecisionError(e, "approve")],
    ["inviting a member", (e) => humanizeMembershipDecisionError(e, "invite")],
    ["joining a Hall", (e) => hallError(e, "join")],
    ["leaving a Hall", (e) => hallError(e, "leave")],
    ["choosing a primary Hall", (e) => hallError(e, "primary")],
    ["joining a validator's group", humanizeValidatorJoinError],
    ["a team invitation", teamWriteErrorCopy],
    ["watching", (e) => watchErrorCopy(e, "watch")],
    ["no longer watching", (e) => watchErrorCopy(e, "unwatch")],
    ["linking a wallet", humanizeLinkError],
    ["unlinking a wallet", humanizeUnlinkError],
    ["the bio", (e) => humanizeBioError(e as Error)],
    ["an email change, with a password", (e) => humanizeConfirmError(e, "password")],
    ["an email change, with a wallet", (e) => humanizeConfirmError(e, "wallet")],
    ["a recovery email", humanizeRecoveryError],
  ])("%s", (_what, text) => {
    expect(text(suspended())).toBe(SENTENCE);
    expect(text(unanswered())).toBe(ANSWER_FIRST);
  });

  it("the ranked feed, which names a reason of its own", () => {
    expect(composerError(refusal({ reason: "suspended" }))).toBe(SENTENCE);
  });
});

describe("on the screen", () => {
  beforeEach(() => {
    window.matchMedia = ((media: string) => ({
      matches: false,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    cleanup();
    request.mockReset();
    vi.unstubAllGlobals();
  });

  const show = (ui: ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

  const allowed = { allowed: true, unlock_hint: null };
  const pillCard = (over: Record<string, unknown>) =>
    ({
      id: 7,
      name: "Atlas",
      card_kind: "validator",
      permissions: { can_watch: allowed, can_vouch: allowed },
      viewer_attestation: null,
      viewer_is_watching: false,
      viewer_watch: null,
      links: { self: "/v/atlas" },
      ...over,
    }) as unknown as Card;

  it.each([
    ["a vouch for a page", {}, "Vouch for Atlas"],
    ["a vouch for a member", { card_kind: "member" }, "Vouch for Atlas"],
  ])("%s from a card", async (_what, over, button) => {
    request.mockRejectedValue(suspended());
    show(<ActionBar card={pillCard(over)} isPulled={false} />);
    press(button);
    expect(await screen.findByText(SENTENCE)).toBeInTheDocument();
  });

  // Taking a vouch back asks first, wherever it starts. The question sends it
  // and is where the answer belongs.
  const askToTakeBack = async () => {
    show(<ActionBar card={pillCard({ viewer_attestation: { vouch: { id: 3 } } })} isPulled={false} />);
    press(/vouch.*Atlas/i);
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove vouch" }));
    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toBeInTheDocument();
    return within(screen.getByRole("dialog"));
  };

  it("taking back a vouch: the question says the sentence and doesn't ask to try again", async () => {
    request.mockRejectedValue(suspended());
    const question = await askToTakeBack();
    expect(question.getByRole("alert")).toHaveTextContent(SENTENCE);
    expect(question.getByRole("button", { name: "Remove vouch" })).toBeEnabled();
    expect(question.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it.each([
    ["signed out", 401, "Sign in to vouch."],
    ["signed in, but not allowed", 403, "Couldn't update your vouch. Try again."],
  ])("taking back a vouch, refused by WordPress itself, %s", async (_what, status, sentence) => {
    request.mockRejectedValue(new BccApiError("rest_forbidden", "For the log.", status, null));
    expect((await askToTakeBack()).getByRole("alert")).toHaveTextContent(sentence);
  });

  // These routes let WordPress turn a signed-out caller away.
  it.each([
    ["signed out", 401, "Sign in first."],
    ["signed in, but not allowed", 403, "Try again."],
  ])("refused by WordPress itself, %s: vouching and the post on X", async (_what, status, sentence) => {
    request.mockRejectedValue(new BccApiError("rest_forbidden", "For the log.", status, null));
    vi.stubGlobal("open", vi.fn());
    for (const [ui, buttons] of [
      [<ActionBar key="a" card={pillCard({})} isPulled={false} />, ["Vouch for Atlas"]],
      [<ActionBar key="b" card={pillCard({ card_kind: "member" })} isPulled={false} />, ["Vouch for Atlas"]],
      [<TrustQuestShareAction key="c" handle="alice" xVerified />, [/Share on X/, /verify/]],
    ] as const) {
      show(ui);
      for (const button of buttons) press(button);
      expect(await screen.findByText(new RegExp(sentence))).toBeInTheDocument();
      cleanup();
    }
  });

  it("the picture of a page: the sentence, not only that it failed", async () => {
    request.mockRejectedValue(suspended());
    show(
      <Crest
        canEditAvatar
        size={64}
        card={pillCard({ crest: { initials: "AT", image_url: "https://img.test/a.png", image_fallback_url: null } })}
      />,
    );
    press("Remove page image");
    press("Confirm: remove page image");
    expect(await screen.findByRole("alert")).toHaveTextContent(SENTENCE);
    expect(screen.queryByText(/Couldn't remove/)).toBeNull();
  });

  it("the picture of a page: any other failure says it wasn't removed", async () => {
    request.mockRejectedValue(new BccApiError("bcc_unavailable", "x", 503, null));
    show(
      <Crest
        canEditAvatar
        size={64}
        card={pillCard({ crest: { initials: "AT", image_url: "https://img.test/a.png", image_fallback_url: null } })}
      />,
    );
    press("Remove page image");
    press("Confirm: remove page image");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't remove the picture. Try again.");
  });

  it("handing over a community", async () => {
    request.mockImplementation((_path: string, init?: { method?: string }) =>
      init?.method === "POST"
        ? Promise.reject(suspended())
        : Promise.resolve({
            items: [{ id: 2, handle: "ada", display_name: "Ada", role: "member" }],
            pagination: { offset: 0, limit: 24, total: 1, has_more: false },
          }),
    );
    show(<GroupTransferOwnership group={{ id: 52, name: "Night Shift", type: "user" } as unknown as GroupDetailResponse} />);
    fireEvent.change(await screen.findByRole("combobox"), { target: { value: "2" } });
    press("TRANSFER…");
    const buttons = screen.getAllByRole("button", { name: /transfer/i });
    fireEvent.click(buttons[buttons.length - 1]!);
    expect(await screen.findByRole("alert")).toHaveTextContent(SENTENCE);
  });

  it("checking a post on X", async () => {
    request.mockRejectedValue(suspended());
    vi.stubGlobal("open", vi.fn());
    show(<TrustQuestShareAction handle="alice" xVerified />);
    press(/Share on X/);
    press(/verify/);
    expect(await screen.findByText(SENTENCE)).toBeInTheDocument();
  });
});

// ─── The source ──────────────────────────────────────────────────────

const FILES = readdirSync("src", { recursive: true })
  .map((file) => `src/${String(file).replaceAll("\\", "/")}`)
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|\.testing\.|\.d\.ts$/.test(file));
const SOURCE = new Map(FILES.map((file) => [file, readFileSync(file, "utf8")]));
const isScreen = (file: string) => /^src\/(app|components)\//.test(file);

/** The exported functions of these files that send a write. */
function writers(files: RegExp, sends: RegExp): string[] {
  return [...SOURCE].flatMap(([file, text]) =>
    files.test(file)
      ? text
          .split(/^(?=export (?:async )?function )/m)
          .filter((part) => sends.test(part))
          .flatMap((part) => part.match(/^export (?:async )?function (\w+)/)?.[1] ?? [])
      : [],
  );
}

const WRITERS = [
  ...writers(/^src\/hooks\//, /useMutation[<(]/),
  ...writers(/^src\/lib\/api\/[\w-]+-endpoints\.ts$/, /method: "(?:POST|PATCH|PUT|DELETE)"/),
];

const SIGNED_OUT = "nobody is signed in there";
const STAFF = "a staff screen with its own words";
const OPEN = "the server keeps this open for a suspended member";
const SILENT = "nothing is shown when it fails";
const SHARED = "its text comes from a function tested above, or from its parent";

/** Screens that write but don't call `humanizeCode` themselves, and why that is right. */
const WITHOUT_THE_HELPER: Readonly<Record<string, string>> = {
  "src/app/(auth)/forgot-password/ForgotPasswordPageClient.tsx": SIGNED_OUT,
  "src/app/(auth)/login/LoginPageClient.tsx": SIGNED_OUT,
  "src/app/(auth)/login/two-factor/page.tsx": SIGNED_OUT,
  "src/app/(auth)/reset-password/page.tsx": SIGNED_OUT,
  "src/app/(auth)/signup/SignupPageClient.tsx": SIGNED_OUT,
  "src/app/(auth)/signup/complete-profile/page.tsx": SIGNED_OUT,
  "src/app/(auth)/verify-email/page.tsx": SIGNED_OUT,
  "src/components/auth/WalletAuthButton.tsx": SIGNED_OUT,
  "src/components/admin/UndoToast.tsx": STAFF,
  "src/components/admin/halls/AddHallForm.tsx": STAFF,
  "src/components/admin/halls/AppointOwnerDialog.tsx": STAFF,
  "src/components/admin/halls/EditHallPanel.tsx": STAFF,
  "src/components/admin/validators/StepUpDialog.tsx": STAFF,
  "src/components/profile/useBlockMember.tsx": OPEN,
  "src/components/settings/SessionsRevokeSection.tsx": OPEN,
  "src/components/celebration/CelebrationGate.tsx": SILENT,
  "src/components/feed/HighlightStrip.tsx": SILENT,
  "src/components/notifications/PushReadBridge.tsx": SILENT,
  "src/components/system/FingerprintReporter.tsx": SILENT,
  "src/components/tour/TourProvider.tsx": SILENT,
  "src/components/composer/useMoveToArticle.tsx": "a photo that wasn't sent is mentioned in the article form, which then says why it can't be saved",
  "src/components/auth/WalletOwnershipPrompt.tsx": SHARED,
  "src/components/communities/CommunityJoinCard.tsx": SHARED,
  "src/components/composer/Composer.tsx": SHARED,
  "src/components/feed/HelpfulButton.tsx": SHARED,
  "src/components/feed/ReactionRail.tsx": SHARED,
  "src/components/groups/HolderLeaveConfirm.tsx": SHARED,
  "src/components/groups/useGatedJoin.ts": SHARED,
  "src/components/groups/useNftListJoin.ts": SHARED,
  "src/components/layout/RightSidebar.tsx": SHARED,
  "src/components/operator/OperatorFormParts.tsx": SHARED,
  "src/components/validator-team/MyTeamInvites.tsx": SHARED,
  "src/components/validator-team/TeamSelfSection.tsx": SHARED,
  "src/components/announcements/AnnouncementPageOwnerControls.tsx": "its sentences come from lib/announcements/write-copy.ts, which asks the shared helper",
  "src/components/oauth/ConnectReturn.tsx": "asks isAccountSuspended, tested in connect-return.test.tsx",
};

/** Places that look a code up in their own list, and why that is right. */
const OWN_LOOKUP: Readonly<Record<string, string>> = {
  "src/lib/api/errors.ts": "the helper itself",
  "src/app/(auth)/verify-email/page.tsx": SIGNED_OUT,
  "src/components/auth/WalletAuthButton.tsx": SIGNED_OUT,
  "src/components/settings/SessionsRevokeSection.tsx": OPEN,
  "src/components/settings/profile/AccountSection.tsx": "asks whether a password failure is certain; it shows nothing",
};

/** Places that decide on `bcc_forbidden` by themselves. Each gives the sentence in a test, or shows nothing. */
const OWN_FORBIDDEN: Readonly<Record<string, string>> = {
  "src/components/admin/halls/owner-copy.ts": "asks whether the member who was picked can't receive the community; the rest is the staff answer",
  "src/app/(main)/(app)/communities/new/page.tsx": "start-a-community.test.tsx",
  "src/components/claim/ClaimFlow.tsx": "claim-flow-hold-timeout.test.tsx",
  "src/components/composer/review-error-copy.ts": "review-error-copy.test.ts",
  "src/components/composer/useComposerSubmit.ts": "tested above",
  "src/components/entity/panels/DelegatorGroupPanel.tsx": "only closes the form for good; the text is the helper's",
  "src/components/feed/CommentDrawer.tsx": "a read, which a suspended member may do",
  "src/components/feed/ReactionFailureNotice.tsx": "tested above",
  "src/components/groups/GroupMembershipAdmin.tsx": "group-membership-admin.test.tsx",
  "src/components/groups/GroupTransferOwnership.tsx": "tested above",
  "src/components/halls/HallMembershipControls.tsx": "tested above",
  "src/components/settings/RecoveryEmail.tsx": "tested above",
  "src/components/settings/profile/AccountConfirm.tsx": "tested above",
};

const filesWith = (test: (text: string, file: string) => boolean) =>
  [...SOURCE].filter(([file, text]) => test(text, file)).map(([file]) => file).sort();

describe("a new form can't leave it out", () => {
  it("finds the writes at all", () => {
    expect(WRITERS).toEqual(expect.arrayContaining(["useCreatePostMutation", "useVerifyXShare", "claimPage", "createReviewReply"]));
    expect(WRITERS.length).toBeGreaterThan(200);
  });

  it("every screen that writes takes its text from the shared helper, or is on the list", () => {
    const sends = new RegExp(`\\b(?:${WRITERS.join("|")})\\(|useMutation[<(]`);
    expect(
      filesWith((text, file) => isScreen(file) && sends.test(text) && !text.includes("humanizeCode(")),
    ).toEqual(Object.keys(WITHOUT_THE_HELPER).sort());
  });

  it("no screen looks a code up by itself", () => {
    expect(filesWith((text) => /\w+\[\s*[\w.]*\.code\s*\]/.test(text))).toEqual(Object.keys(OWN_LOOKUP).sort());
  });

  it("no screen shows a fixed line without looking at the failure", () => {
    expect(filesWith((text) => /onError: \(\) =>\s*set\w+\(["'`]/.test(text))).toEqual([]);
  });

  it("every screen that decides on a forbidden answer itself is on the list", () => {
    expect(
      filesWith((text, file) => isScreen(file) && /[!=]== "bcc_forbidden"|, "bcc_forbidden"\)/.test(text)),
    ).toEqual(Object.keys(OWN_FORBIDDEN).sort());
  });
});
