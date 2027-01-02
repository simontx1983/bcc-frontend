/**
 * Claiming on hold: the staff panel, the list above the directory, and the
 * extra field in the link form. Real components, hooks and QueryClient;
 * only the endpoint module, next/navigation and lib/env are stand-ins.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type { AdminClaimHold, AdminClaimHoldState, AdminUserRef } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/admin/validators/40",
  useSearchParams: () => new URLSearchParams(),
}));

const api = vi.hoisted(() => ({
  getPage: vi.fn(),
  search: vi.fn(),
  start: vi.fn(),
  link: vi.fn(),
  state: vi.fn(),
  list: vi.fn(),
  hold: vi.fn(),
  end: vi.fn(),
}));
vi.mock("@/lib/api/admin-validator-endpoints", () => ({
  getAdminValidatorPageRelationships: (...a: unknown[]) => api.getPage(...a),
  getAdminValidatorPageHistory: async () => ({ items: [], pagination: { next_cursor: null, has_more: false } }),
  searchAdminUsers: (...a: unknown[]) => api.search(...a),
  startValidatorStepUp: (...a: unknown[]) => api.start(...a),
  linkValidatorOwner: (...a: unknown[]) => api.link(...a),
  getAdminClaimHold: (...a: unknown[]) => api.state(...a),
  getAdminClaimHolds: (...a: unknown[]) => api.list(...a),
  holdClaiming: (...a: unknown[]) => api.hold(...a),
  endClaimHold: (...a: unknown[]) => api.end(...a),
}));

import { HOLD_COPY } from "@/components/admin/validators/claim-hold-copy";
import { ClaimHoldList } from "@/components/admin/validators/ClaimHoldList";
import { LINK_COPY } from "@/components/admin/validators/LinkOwnerForm";
import { CONFLICT_COPY } from "@/components/admin/validators/StepUpDialog";
import { ValidatorPageAdmin } from "@/components/admin/validators/ValidatorPageAdmin";

const PAGE_ID = 40;
const HUB = { slug: "cosmos", name: "Cosmos Hub" };
const ADDRESS = "cosmosvaloper1madeup";
const SOURCE = "https://blog.network.example/notice";
const ANA: AdminUserRef = { user_id: 3, handle: "ana", display_name: "Ana", avatar_url: null };
const LIN: AdminUserRef = { user_id: 12, handle: "lin", display_name: "Lin Shu", avatar_url: null };

const HOLD: AdminClaimHold = {
  id: 6,
  page: { page_id: PAGE_ID, title: "Northgate", chain: HUB },
  set_by: ANA,
  set_at: "2026-12-29T15:20:00Z",
  source: SOURCE,
  source_host: "blog.network.example",
  named_address: ADDRESS,
  note: "",
  owner_yes: "",
  last_try: null,
};

function state(over: Partial<AdminClaimHoldState> = {}): AdminClaimHoldState {
  return {
    page_id: PAGE_ID,
    chain: HUB,
    operator_address: ADDRESS,
    can_hold: true,
    owner_key_chain: false,
    claimed_with_wallet: false,
    hold: null,
    same_key: [],
    hold_needs_yes: false,
    owner_key_needs_yes: false,
    link_needs_yes: false,
    owner_key_hold_elsewhere: false,
    ...over,
  };
}

function apiError(code: string, status: number, data?: Record<string, unknown>) {
  return new BccApiError(code, "raw server text", status, {
    error: { code, message: "raw server text", status, ...(data !== undefined ? { data } : {}) },
    _meta: { version: "v1" },
  });
}

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.getPage.mockResolvedValue({
    page: { page_id: PAGE_ID, title: "Northgate", slug: "northgate", chain: HUB },
    state: "unclaimed",
    owner: null,
    conflict_users: [],
    revoke_reasons: [],
  });
  api.start.mockResolvedValue({ step_up_id: "su-1", expires_in: 600, resend_after: 60 });
});
afterEach(cleanup);

function show(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

/** The page with `held` as the hold's state; resolves to the panel. */
async function panel(held: AdminClaimHoldState): Promise<HTMLElement> {
  api.state.mockResolvedValue(held);
  show(<ValidatorPageAdmin pageId={PAGE_ID} />);
  return screen.findByRole("region", { name: HOLD_COPY.eyebrow });
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

async function confirm() {
  fireEvent.change(await screen.findByLabelText("CURRENT PASSWORD"), { target: { value: "a-fresh-one-9" } });
  click("Continue");
  fireEvent.change(await screen.findByLabelText("CODE"), { target: { value: "481516" } });
  click("Confirm");
}

async function fillAndSubmit() {
  click(HOLD_COPY.start);
  type(HOLD_COPY.source, `  ${SOURCE} `);
  type(HOLD_COPY.address, ADDRESS);
  click(HOLD_COPY.submit);
}

describe("the panel", () => {
  it("shows nothing on a server without holds, and leaves the page as it was", async () => {
    api.state.mockRejectedValue(apiError("rest_no_route", 404));
    show(<ValidatorPageAdmin pageId={PAGE_ID} />);
    await screen.findByRole("heading", { name: "OWNERSHIP" });
    await waitFor(() => expect(api.state).toHaveBeenCalled());
    expect(screen.queryByText(HOLD_COPY.eyebrow)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByLabelText(HOLD_COPY.yes)).toBeNull();
  });

  it("a read that failed says so and offers a retry", async () => {
    api.state.mockRejectedValue(apiError("bcc_unavailable", 503));
    show(<ValidatorPageAdmin pageId={PAGE_ID} />);
    expect(await screen.findByText(/state of wallet claims/i, {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it("nothing to hold: no button", async () => {
    const box = await panel(state({ can_hold: false }));
    expect(within(box).getByText(HOLD_COPY.nothingToHold)).toBeInTheDocument();
    expect(within(box).queryByRole("button")).toBeNull();
    expect(within(box).queryByText(HOLD_COPY.details)).toBeNull();
  });

  it("puts claiming on hold: the code and the write carry the same trimmed fields", async () => {
    api.hold.mockResolvedValue({ mail_sent: true });
    await panel(state());
    await fillAndSubmit();
    await confirm();
    expect(await screen.findByText(HOLD_COPY.saved)).toBeInTheDocument();
    const fields = { source: SOURCE, named_address: ADDRESS, note: "", owner_yes: "" };
    expect(api.start).toHaveBeenCalledWith(PAGE_ID, {
      action: "hold_claiming",
      ...fields,
      current_password: "a-fresh-one-9",
    });
    expect(api.hold).toHaveBeenCalledWith(PAGE_ID, { ...fields, step_up_id: "su-1", code: "481516" });
    // Read again after the write, and the form is gone.
    await waitFor(() => expect(api.state).toHaveBeenCalledTimes(2));
    expect(screen.queryByLabelText(HOLD_COPY.source)).toBeNull();
  });

  it("says when no email went out", async () => {
    api.hold.mockResolvedValue({ mail_sent: false });
    await panel(state());
    await fillAndSubmit();
    await confirm();
    expect(await screen.findByText(HOLD_COPY.savedNoMail)).toBeInTheDocument();
  });

  it("the last window names the validator, its network and its address", async () => {
    await panel(state());
    await fillAndSubmit();
    expect(
      await screen.findByRole("dialog", { name: `Put claiming on hold: Northgate, Cosmos Hub, ${ADDRESS}` }),
    ).toBeInTheDocument();
  });

  it.each(["", "http://blog.network.example/notice", "blog.network.example"])(
    "source %j is refused before the password",
    async (source) => {
      await panel(state());
      click(HOLD_COPY.start);
      type(HOLD_COPY.source, source);
      type(HOLD_COPY.address, ADDRESS);
      click(HOLD_COPY.submit);
      expect(await screen.findByText(HOLD_COPY.sourceRequired)).toBeInTheDocument();
      expect(screen.getByLabelText(HOLD_COPY.source)).toHaveFocus();
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it("without an address it asks how staff know", async () => {
    await panel(state());
    click(HOLD_COPY.start);
    type(HOLD_COPY.source, SOURCE);
    click(HOLD_COPY.submit);
    expect(await screen.findByText(HOLD_COPY.noteRequired)).toBeInTheDocument();
    type(HOLD_COPY.note, "They named it by its number.");
    click(HOLD_COPY.submit);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("asks for the recorded yes only when the server says so", async () => {
    await panel(state({ hold_needs_yes: true }));
    await fillAndSubmit();
    expect(await screen.findByText(HOLD_COPY.yesRequired)).toBeInTheDocument();
    type(HOLD_COPY.yes, "In the chat, 30 Dec.");
    click(HOLD_COPY.submit);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("Solana: offers the recorded yes for an owner key and leaves the decision to the server", async () => {
    await panel(state({ owner_key_chain: true, owner_key_needs_yes: true }));
    click(HOLD_COPY.start);
    expect(screen.getByText(HOLD_COPY.ownerKeyYesHelp)).toBeInTheDocument();
    type(HOLD_COPY.source, SOURCE);
    type(HOLD_COPY.address, ADDRESS);
    click(HOLD_COPY.submit);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it.each([
    ["not_this_validator", HOLD_COPY.addressWrong],
    ["unreadable", HOLD_COPY.addressUnreadable],
  ])("an address the server refuses (%s) lands on its field with what to do next", async (reason, copy) => {
    api.start.mockRejectedValue(apiError("bcc_invalid_request", 422, { field: "named_address", reason }));
    await panel(state());
    await fillAndSubmit();
    fireEvent.change(await screen.findByLabelText("CURRENT PASSWORD"), { target: { value: "a-fresh-one-9" } });
    click("Continue");
    expect(await screen.findByText(copy)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(HOLD_COPY.address)).toHaveFocus());
    expect(screen.queryByRole("dialog")).toBeNull();
    // What was typed stays.
    expect(screen.getByLabelText(HOLD_COPY.source)).toHaveValue(`  ${SOURCE} `);
  });

  it("a second person needed: closes the window and says who can go on", async () => {
    api.hold.mockRejectedValue(apiError("bcc_conflict", 409, { reason: "second_person_needed" }));
    await panel(state());
    await fillAndSubmit();
    await confirm();
    expect(await screen.findByText(CONFLICT_COPY["second_person_needed"] as string)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lists the other pages of the key with who owns them", async () => {
    await panel(
      state({
        same_key: [
          { page_id: 41, title: "Gate Two", chain: { slug: "osmosis", name: "Osmosis" }, operator_address: "osmovaloper1madeup", owner: "none" },
          { page_id: 42, title: "Gate Three", chain: { slug: "juno", name: "Juno" }, operator_address: "junovaloper1madeup", owner: "wallet" },
        ],
      }),
    );
    click(HOLD_COPY.start);
    const second = screen.getByText("Gate Two (Osmosis)").closest("li") as HTMLElement;
    expect(within(second).getByText(HOLD_COPY.ownerState.none)).toBeInTheDocument();
    expect(within(second).queryByText(HOLD_COPY.claimedWithWallet)).toBeNull();
    const third = screen.getByText("Gate Three (Juno)").closest("li") as HTMLElement;
    expect(within(third).getByText(HOLD_COPY.claimedWithWallet)).toBeInTheDocument();
  });

  it("Solana: asks for the owner key's other validators instead of a list", async () => {
    await panel(state({ owner_key_chain: true }));
    click(HOLD_COPY.start);
    expect(screen.getByText(HOLD_COPY.ownerKeyKnown)).toBeInTheDocument();
    expect(screen.queryByText(HOLD_COPY.otherNetworks)).toBeNull();
    expect(screen.queryByText(HOLD_COPY.sameKeyNone)).toBeNull();
  });
});

describe("a page on hold", () => {
  it("shows who, when, why and the refused try; the source is text, never a link", async () => {
    const box = await panel(state({ hold: { ...HOLD, last_try: { at: "2026-12-30T18:05:00Z", user: LIN } } }));
    expect(within(box).getByText("Ana")).toBeInTheDocument();
    expect(within(box).getByText(SOURCE)).toBeInTheDocument();
    expect(box.querySelector(`a[href^="${SOURCE}"]`)).toBeNull();
    expect(within(box).getByText(HOLD_COPY.lastTry)).toBeInTheDocument();
    expect(within(box).getByText(HOLD_COPY.details)).toBeInTheDocument();
    expect(within(box).getByText("Lin Shu")).toBeInTheDocument();
    expect(within(box).queryByRole("button", { name: HOLD_COPY.start })).toBeNull();
  });

  it("shows the recorded yes, and no empty line without one", async () => {
    const box = await panel(state({ hold: { ...HOLD, owner_yes: "In the chat, 30 Dec." } }));
    expect(within(box).getByText("In the chat, 30 Dec.")).toBeInTheDocument();
    cleanup();
    expect(within(await panel(state({ hold: HOLD }))).queryByText("The platform owner's yes")).toBeNull();
  });

  it("names the page it was set on when that is another one", async () => {
    const box = await panel(state({ hold: { ...HOLD, page: { page_id: 41, title: "Gate Two", chain: HUB } } }));
    expect(within(box).getByText("Gate Two (Cosmos Hub)")).toBeInTheDocument();
  });

  it("ends only with a reason, bound to this hold", async () => {
    api.end.mockResolvedValue({ mail_sent: true });
    await panel(state({ hold: HOLD }));
    click(HOLD_COPY.end);
    expect(await screen.findByText(HOLD_COPY.endReasonRequired)).toBeInTheDocument();
    type(HOLD_COPY.endReason, " The wrong validator. ");
    click(HOLD_COPY.end);
    await confirm();
    expect(await screen.findByText(HOLD_COPY.ended)).toBeInTheDocument();
    expect(api.start).toHaveBeenCalledWith(PAGE_ID, {
      action: "end_claim_hold",
      hold_id: 6,
      reason: "The wrong validator.",
      current_password: "a-fresh-one-9",
    });
    expect(api.end).toHaveBeenCalledWith(PAGE_ID, {
      hold_id: 6,
      reason: "The wrong validator.",
      step_up_id: "su-1",
      code: "481516",
    });
  });
});

describe("the link form", () => {
  async function fillLink() {
    api.search.mockResolvedValue({ items: [LIN] });
    type("MEMBER", "lin");
    fireEvent.click(await screen.findByRole("option", { name: /@lin/ }));
    type("EVIDENCE TYPE", "website");
    type("EVIDENCE NOTE", "A code on their website.");
    type("EVIDENCE REFERENCE", "https://northgate.example/code");
  }

  it("on hold and set by the same person: the yes is needed and sent", async () => {
    api.link.mockResolvedValue({ link_id: 1, owner: null });
    await panel(state({ hold: HOLD, link_needs_yes: true }));
    expect(screen.getByText(HOLD_COPY.linkOnHold)).toBeInTheDocument();
    await fillLink();
    click("Link owner");
    expect(await screen.findByText(HOLD_COPY.yesRequired)).toBeInTheDocument();
    type(HOLD_COPY.yes, " In the chat, 30 Dec. ");
    click("Link owner");
    await confirm();
    await waitFor(() => expect(api.link).toHaveBeenCalled());
    expect(api.link.mock.calls[0]?.[1]).toMatchObject({ user_id: 12, owner_yes: "In the chat, 30 Dec." });
  });

  it("an owner key held by the same person elsewhere: the yes is needed, with its own note", async () => {
    await panel(state({ owner_key_chain: true, owner_key_hold_elsewhere: true, link_needs_yes: true }));
    expect(screen.getByText(HOLD_COPY.linkElsewhere)).toBeInTheDocument();
    expect(screen.getByText(HOLD_COPY.yesHelp)).toBeInTheDocument();
    await fillLink();
    click("Link owner");
    expect(await screen.findByText(HOLD_COPY.yesRequired)).toBeInTheDocument();
  });

  it.each([
    [false, HOLD_COPY.linkedNoMail],
    [true, LINK_COPY.linked],
    [undefined, LINK_COPY.linked],
  ])("linked, email sent %s: says so", async (mail_sent, copy) => {
    api.link.mockResolvedValue({ link_id: 1, owner: null, ...(mail_sent === undefined ? {} : { mail_sent }) });
    await panel(state());
    await fillLink();
    click("Link owner");
    await confirm();
    expect(await screen.findByText(copy)).toBeInTheDocument();
  });

  it("no hold: nothing extra is shown or sent", async () => {
    api.link.mockResolvedValue({ link_id: 1, owner: null });
    await panel(state());
    expect(screen.queryByText(HOLD_COPY.linkOnHold)).toBeNull();
    await fillLink();
    click("Link owner");
    await confirm();
    await waitFor(() => expect(api.link).toHaveBeenCalled());
    expect(api.link.mock.calls[0]?.[1]).not.toHaveProperty("owner_yes");
  });

  it("another Solana validator's owner key on hold: a note, no extra field", async () => {
    await panel(state({ owner_key_chain: true, owner_key_hold_elsewhere: true }));
    expect(screen.getByText(HOLD_COPY.linkElsewhere)).toBeInTheDocument();
    expect(screen.queryByLabelText(HOLD_COPY.yes)).toBeNull();
  });
});

describe("the list above the directory", () => {
  it("links each page on hold", async () => {
    api.list.mockResolvedValue({ items: [HOLD] });
    show(<ClaimHoldList />);
    expect(await screen.findByRole("link", { name: "Northgate (Cosmos Hub)" })).toHaveAttribute(
      "href",
      "/admin/validators/40",
    );
  });

  it.each<[string, () => void]>([
    ["no hold", () => api.list.mockResolvedValue({ items: [] })],
    ["a server without holds", () => api.list.mockRejectedValue(apiError("rest_no_route", 404))],
    ["not an administrator", () => api.list.mockRejectedValue(apiError("bcc_forbidden", 403))],
  ])("shows nothing: %s", async (_name, answer) => {
    answer();
    const { container } = show(<ClaimHoldList />);
    await waitFor(() => expect(api.list).toHaveBeenCalled());
    // Longer than the answer needs to reach the page.
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(container).toBeEmptyDOMElement();
  });

  it("a list that can't be read says so", async () => {
    api.list.mockRejectedValue(apiError("bcc_unavailable", 503));
    show(<ClaimHoldList />);
    // The read is tried once more, a second later, before it gives up.
    expect(await screen.findByText(/list of holds/i, {}, { timeout: 4000 })).toBeInTheDocument();
  });
});
