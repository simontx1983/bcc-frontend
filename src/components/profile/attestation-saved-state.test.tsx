/**
 * VOUCH and BACK on a server-rendered page, with the real hooks and picker
 * and a small server that remembers what was saved. The page's props only
 * change when the page is refreshed, as in the app.
 *
 *   - after a vouch, a backing or their removal the button shows what the
 *     server has, and stays busy until the refreshed page is there;
 *   - taking a vouch back asks first, also from the keyboard, and the focus
 *     comes back to the button;
 *   - making room for a backing: a failed release says so, and a release
 *     that worked is never reported as failed, never sent twice, and never
 *     leaves the window stuck.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type ApiErrorBody, type AttestationCastRequest, type ViewerAttestation } from "@/lib/api/types";

const server = vi.hoisted(() => ({ cast: vi.fn(), revoke: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("@/lib/api/attestations-endpoints", () => ({ castAttestation: server.cast, revokeAttestation: server.revoke }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { AttestationActionCluster } from "@/components/profile/AttestationActionCluster";
import { keepFocusPlace } from "@/lib/dom/keep-focus-place";

type Kind = AttestationCastRequest["kind"];
const LIMIT = 2;
const refusal = (code: string, status: number, data: Record<string, unknown> = {}) => {
  const message = "raw server prose";
  return new BccApiError(code, message, status, {
    error: { code, message, status, data },
    _meta: {} as ApiErrorBody["_meta"],
  });
};
const down = () => refusal("bcc_unavailable", 503);

let mine: Partial<Record<Kind, number>>;
let backings: { id: number; label: string }[];
/** Errors to answer with, first come first served; null lets one through. */
let castErrors: (BccApiError | null)[];
let revokeErrors: (BccApiError | null)[];
let nextId: number;

const holders = () =>
  backings.map(({ id, label }) => ({
    id,
    kind: "stand_behind",
    target_kind: "user_profile",
    target_id: id,
    target_label: label,
    target_link: `/u/${id}`,
    created_at: "2026-08-01T10:00:00Z",
    context_note: null,
  }));
const full = () =>
  refusal("bcc_attestation_bandwidth_exhausted", 409, {
    slot_holders: holders(),
    slots_total: LIMIT,
    slots_used: LIMIT,
  });

beforeEach(() => {
  mine = {};
  backings = [];
  castErrors = [];
  revokeErrors = [];
  nextId = 100;
  server.cast.mockImplementation(async ({ kind }: AttestationCastRequest) => {
    const error = castErrors.shift();
    if (error) throw error;
    if (kind === "stand_behind" && backings.length >= LIMIT) throw full();
    const id = nextId++;
    mine[kind] = id;
    if (kind === "stand_behind") backings.push({ id, label: "This member" });
    return { status: "created", id, kind };
  });
  server.revoke.mockImplementation(async (id: number) => {
    const error = revokeErrors.shift();
    if (error) throw error;
    backings = backings.filter((b) => b.id !== id);
    for (const kind of ["vouch", "stand_behind"] as const) if (mine[kind] === id) delete mine[kind];
    return { id };
  });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const saved = () =>
  ({
    vouch: mine.vouch === undefined ? null : { id: mine.vouch },
    stand_behind: mine.stand_behind === undefined ? null : { id: mine.stand_behind },
  }) as unknown as ViewerAttestation;
const allow = { allowed: true, unlock_hint: null };

/** Finishes a refresh that `slow` holds back. */
let arrive: () => Promise<void>;

function Page({ slow, may }: { slow: boolean; may: { allowed: boolean; unlock_hint: string | null } }) {
  const [state, setState] = useState(saved);
  router.refresh.mockImplementation(() => {
    if (!slow) return setState(saved());
    return new Promise<void>((resolve) => {
      arrive = () =>
        act(async () => {
          setState(saved());
          resolve();
        });
    });
  });
  return (
    <AttestationActionCluster
      targetKind="user_profile"
      targetId={7}
      targetName="Bo"
      canVouch={may}
      canStandBehind={may}
      viewerAttestation={state}
    />
  );
}
const show = ({ slow = false, may = allow as Parameters<typeof Page>[0]["may"] } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page slow={slow} may={may} />
    </QueryClientProvider>,
  );
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));
/** Pressed, and the question before a vouch goes answered with yes. */
const takeBack = (cast: string) => {
  press(cast);
  if (cast === "VOUCHED") press("Remove vouch");
};

describe("the buttons show what the server has", () => {
  it.each([
    ["VOUCH", "VOUCHED"],
    ["BACK", "BACKING"],
  ])("%s becomes %s, and pressing it again takes it back", async (idle, cast) => {
    show();
    press(idle);
    await waitFor(() => expect(button(cast)).toBeEnabled());
    takeBack(cast);
    await waitFor(() => expect(button(idle)).toBeEnabled());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.cast).toHaveBeenCalledTimes(1);
    expect(server.revoke).toHaveBeenCalledTimes(1);
  });

  it("stays busy until the refreshed page is there; the other button stays usable", async () => {
    show({ slow: true });
    press("VOUCH");
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(button("VOUCHING…")).toBeDisabled();
    expect(button("BACK")).toBeEnabled();
    await arrive();
    expect(button("VOUCHED")).toBeEnabled();

    takeBack("VOUCHED");
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));
    expect(button("REVOKING…")).toBeDisabled();
    await arrive();
    expect(button("VOUCH")).toBeEnabled();
  });

  it("a backing taken back is busy until then too", async () => {
    mine = { stand_behind: 42 };
    show({ slow: true });
    press("BACKING");
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(button("REVOKING…")).toBeDisabled();
    expect(button("VOUCH")).toBeEnabled();
    await arrive();
    expect(button("BACK")).toBeEnabled();
  });

  it("a failed vouch says so and refreshes nothing", async () => {
    castErrors = [down()];
    show();
    press("VOUCH");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't update your vouch. Try again.");
    expect(router.refresh).not.toHaveBeenCalled();
  });
});

describe("taking a vouch back", () => {
  const question = () => screen.getByRole("dialog", { name: "Remove your vouch?" });
  beforeEach(() => {
    mine = { vouch: 41, stand_behind: 42 };
  });

  it("asks about the member by name, and sends nothing yet", () => {
    show();
    press("VOUCHED");
    expect(question()).toHaveTextContent("Your vouch for Bo will be removed and will stop counting toward their trust.");
    expect(server.revoke).not.toHaveBeenCalled();
    expect(button("VOUCHED")).toBeEnabled();
  });

  it.each([
    ["Keep vouch", () => press("Keep vouch")],
    ["Escape", () => fireEvent.keyDown(document.activeElement!, { key: "Escape" })],
  ])("%s keeps the vouch, and the focus is back on the button", async (_how, leave) => {
    show();
    button("VOUCHED").focus();
    press("VOUCHED");
    expect(question()).toContainElement(document.activeElement as HTMLElement);
    leave();
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(button("VOUCHED")).toHaveFocus());
    expect(server.revoke).not.toHaveBeenCalled();
    // It asks again the next time.
    press("VOUCHED");
    expect(question()).toBeInTheDocument();
  });

  it("yes: the same button says VOUCH again, and has the focus", async () => {
    const stop = keepFocusPlace();
    show({ slow: true });
    const vouched = button("VOUCHED");
    vouched.focus();
    fireEvent.keyDown(vouched, { key: "Enter" });
    takeBack("VOUCHED");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(button("REVOKING…")).toBeDisabled();
    await arrive();
    expect(server.revoke).toHaveBeenCalledExactlyOnceWith(41);
    expect(button("VOUCH")).toBe(vouched);
    await waitFor(() => expect(vouched).toHaveFocus());
    stop();
  });

  it("a failed Back meanwhile is said under the row, not in the question", async () => {
    revokeErrors = [down()];
    show();
    press("BACKING");
    press("VOUCHED");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't update your backing. Try again.");
    expect(question()).not.toContainElement(alert);
    expect(button("Remove vouch")).toBeEnabled();
  });

  it("already taken back elsewhere while it asks: yes only closes it", async () => {
    show();
    press("BACKING");
    press("VOUCHED");
    delete mine.vouch;
    await waitFor(() => expect(button("VOUCH")).toBeEnabled());
    press("Remove vouch");
    expect(screen.queryByRole("dialog")).toBeNull();
    // Only the backing's removal was sent, and a new vouch doesn't open the question.
    expect(server.revoke).toHaveBeenCalledExactlyOnceWith(42);
    press("VOUCH");
    await waitFor(() => expect(button("VOUCHED")).toBeEnabled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the page has no vouch any more before the answer is here: the question waits, then closes", async () => {
    show();
    press("VOUCHED");
    let answer!: (error?: Error) => void;
    server.revoke.mockImplementation(
      () => new Promise((resolve, reject) => (answer = (error) => (error ? reject(error) : resolve({ id: 41 })))),
    );
    const readAgain = () => act(async () => router.refresh());
    delete mine.vouch;

    press("Remove vouch");
    await waitFor(() => expect(button("Working…")).toBeDisabled());
    await readAgain();
    expect(button("Working…")).toBeDisabled();
    // A failure still belongs to the question, and trying again has nothing left to do.
    await act(async () => answer(down()));
    expect(within(question()).getByRole("alert")).toHaveTextContent("Couldn't update your vouch. Try again.");
    press("Try again");
    expect(screen.queryByRole("dialog")).toBeNull();

    mine.vouch = 41;
    await readAgain();
    press("VOUCHED");
    delete mine.vouch;
    press("Remove vouch");
    await waitFor(() => expect(server.revoke).toHaveBeenCalledTimes(2));
    await readAgain();
    await act(async () => answer());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("the button isn't busy again for a vouch the page has already lost", async () => {
    show({ slow: true });
    press("VOUCHED");
    let answer!: () => void;
    server.revoke.mockImplementation(() => new Promise((resolve) => (answer = () => resolve({ id: 41 }))));
    press("Remove vouch");
    await waitFor(() => expect(server.revoke).toHaveBeenCalledTimes(1));
    delete mine.vouch;
    void router.refresh();
    await arrive();
    await act(async () => answer());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.refresh).toHaveBeenCalledTimes(2);
    expect(button("VOUCH")).toBeEnabled();
    await arrive();
  });

  it("another vouch stands there meanwhile: yes only closes the question", async () => {
    show();
    press("VOUCHED");
    mine.vouch = 77;
    await act(async () => router.refresh());
    press("Remove vouch");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.revoke).not.toHaveBeenCalled();
    expect(button("VOUCHED")).toBeEnabled();
  });

  it.each(["Reach Neutral standing to vouch.", null])(
    "stays possible for a member who may no longer vouch (%s)",
    async (unlock_hint) => {
      show({ may: { allowed: false, unlock_hint } });
      expect(button("BACKING")).toBeEnabled();
      if (unlock_hint !== null) expect(screen.queryByText(unlock_hint)).toBeNull();
      takeBack("VOUCHED");
      await waitFor(() => expect(screen.queryByRole("button", { name: /VOUCHED|REVOKING/ })).toBeNull());
      expect(server.revoke).toHaveBeenCalledExactlyOnceWith(41);
      // Giving a new one is locked, or not offered at all.
      if (unlock_hint === null) expect(screen.queryByRole("button", { name: "VOUCH" })).toBeNull();
      else expect(button("VOUCH")).toBeDisabled();
    },
  );
});

describe("making room for a new backing", () => {
  const picker = () => screen.getByRole("dialog", { name: "Backing" });
  const row = (label: string) => within(within(picker()).getByText(label).closest("li")!);
  const close = () => screen.getByRole("button", { name: "Close" });
  const RELEASED = "Released, but your new backing wasn't saved.";

  async function openPicker() {
    backings = [
      { id: 1, label: "Ada" },
      { id: 2, label: "Bo" },
    ];
    show();
    press("BACK");
    await screen.findByRole("dialog", { name: "Backing" });
  }
  const release = (label: string) => fireEvent.click(row(label).getByRole("button", { name: "RELEASE" }));

  it("releases one, saves the new one, closes, and the page shows it", async () => {
    await openPicker();
    release("Ada");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(button("BACKING")).toBeEnabled());
    expect(backings.map((b) => b.label)).toEqual(["Bo", "This member"]);
  });

  it("a failed release says so in its row, and every row can be used again", async () => {
    await openPicker();
    revokeErrors = [down()];
    release("Ada");
    expect(await row("Ada").findByRole("alert")).toHaveTextContent("Couldn’t release that one. Try again.");
    expect(row("Bo").queryByRole("alert")).toBeNull();
    expect(close()).toBeEnabled();
    expect(row("Ada").getByRole("button", { name: "RELEASE" })).toBeEnabled();
    release("Bo");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(backings.map((b) => b.label)).toEqual(["Ada", "This member"]);
  });

  it("released, but the new backing failed: says both, holds the other rows, and TRY AGAIN sends only the backing", async () => {
    await openPicker();
    castErrors = [down(), down()];
    release("Ada");
    expect(await row("Ada").findByRole("alert")).toHaveTextContent(`${RELEASED} Try again.`);
    expect(row("Bo").getByRole("button", { name: "RELEASE" })).toBeDisabled();
    expect(close()).toBeEnabled();

    // Twice, as an impatient member does.
    const again = () => {
      const button = row("Ada").getByRole("button", { name: "TRY AGAIN" });
      fireEvent.click(button);
      fireEvent.click(button);
    };
    again();
    await waitFor(() => expect(castErrors).toHaveLength(0));
    expect(await row("Ada").findByRole("alert")).toHaveTextContent(`${RELEASED} Try again.`);
    again();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(server.revoke).toHaveBeenCalledTimes(1);
    // Busy until the refreshed page is there.
    await waitFor(() => expect(button("BACKING")).toBeEnabled());
  });

  it("gives the server's reason when trying again won't help", async () => {
    await openPicker();
    castErrors = [refusal("bcc_attestation_ineligible", 403, { unlock_hint: "Verify a wallet first." })];
    release("Ada");
    expect(await row("Ada").findByRole("alert")).toHaveTextContent(`${RELEASED} Verify a wallet first.`);
  });

  it("the window can be closed after that, and a new try starts clean", async () => {
    await openPicker();
    castErrors = [down()];
    release("Ada");
    await row("Ada").findByRole("alert");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    press("BACK");
    await waitFor(() => expect(button("BACKING")).toBeEnabled());
  });

  it("the pressed button keeps the focus while it works, and a double click sends one release", async () => {
    await openPicker();
    let answer = () => {};
    server.revoke.mockImplementationOnce(() => new Promise((_ok, fail) => (answer = () => fail(down()))));
    const pressed = row("Ada").getByRole("button", { name: "RELEASE" });
    pressed.focus();
    fireEvent.click(pressed);
    fireEvent.click(pressed);
    await waitFor(() => expect(pressed).toHaveTextContent("RELEASING…"));
    // A switched-off button loses the focus in a browser (not in jsdom).
    expect(pressed).toBeEnabled();
    expect(pressed).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(pressed);
    await act(async () => answer());
    expect(server.revoke).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(pressed);
  });

  it("the free place was taken meanwhile: shows the new list and why", async () => {
    await openPicker();
    // Another tab backs somebody between the two requests.
    const revoke = server.revoke.getMockImplementation()!;
    server.revoke.mockImplementationOnce(async (id: number) => {
      const answer = await revoke(id);
      backings.push({ id: 3, label: "Cy" });
      return answer;
    });
    release("Ada");
    expect(await within(picker()).findByRole("alert")).toHaveTextContent(
      "Still at the limit. Pick a different commitment to release.",
    );
    expect(within(picker()).queryByText("Ada")).toBeNull();
    release("Cy");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(button("BACKING")).toBeEnabled());
  });

  it("the free place was taken before TRY AGAIN: the new list can be used", async () => {
    await openPicker();
    castErrors = [down()];
    release("Ada");
    await row("Ada").findByRole("alert");
    backings.push({ id: 3, label: "Cy" });
    fireEvent.click(row("Ada").getByRole("button", { name: "TRY AGAIN" }));
    expect(await within(picker()).findByText("Cy")).toBeInTheDocument();
    release("Bo");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(backings.map((b) => b.label)).toEqual(["Cy", "This member"]);
  });
});
