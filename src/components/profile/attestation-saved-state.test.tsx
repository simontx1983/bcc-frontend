/**
 * VOUCH and BACK on a server-rendered page, with the real hooks and picker
 * and a small server that remembers what was saved. The page's props only
 * change when the page is refreshed, as in the app.
 *
 *   - after a vouch, a backing or their removal the button shows what the
 *     server has, and stays busy until the refreshed page is there;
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

function Page({ slow }: { slow: boolean }) {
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
      canVouch={allow}
      canStandBehind={allow}
      viewerAttestation={state}
    />
  );
}
const show = ({ slow = false } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page slow={slow} />
    </QueryClientProvider>,
  );
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));

describe("the buttons show what the server has", () => {
  it.each([
    ["VOUCH", "VOUCHED"],
    ["BACK", "BACKING"],
  ])("%s becomes %s, and pressing it again takes it back", async (idle, cast) => {
    show();
    press(idle);
    await waitFor(() => expect(button(cast)).toBeEnabled());
    press(cast);
    await waitFor(() => expect(button(idle)).toBeEnabled());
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

    press("VOUCHED");
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));
    expect(button("REVOKING…")).toBeDisabled();
    await arrive();
    expect(button("VOUCH")).toBeEnabled();
  });

  it("a failed vouch says so and refreshes nothing", async () => {
    castErrors = [down()];
    show();
    press("VOUCH");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't update your vouch. Try again.");
    expect(router.refresh).not.toHaveBeenCalled();
  });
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
