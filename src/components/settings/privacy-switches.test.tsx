/**
 * Every privacy switch saves, fails and goes back on its own, and the screen
 * ends on what the server has. The real form and hooks run against a small
 * server that stores the flags; a test decides when each save is answered.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type MyPrivacyPatch, type MyPrivacySettings } from "@/lib/api/types";

const api = vi.hoisted(() => ({ getMyPrivacy: vi.fn(), updateMyPrivacy: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/privacy-endpoints", () => api);
vi.mock("@/lib/api/profile-prefs-endpoints", () => ({ getProfilePrefs: vi.fn(), patchProfilePrefs: vi.fn() }));

import { PrivacySettingsForm } from "@/components/settings/PrivacySettingsForm";

type Outcome = "stored" | "refused" | "stored, answer lost" | "answered, not stored";

let stored: MyPrivacySettings;
let saves: { patch: MyPrivacyPatch; answer: (outcome: Outcome) => Promise<void> }[];
let client: QueryClient;

beforeEach(() => {
  stored = {
    watching_hidden: false, reviews_hidden: false, disputes_hidden: false, delegations_hidden: false,
    follower_count_hidden: false, real_name_hidden: false, email_hidden: false, discovery_optout: false,
  };
  saves = [];
  api.getMyPrivacy.mockReset().mockImplementation(() => Promise.resolve({ ...stored }));
  api.updateMyPrivacy.mockReset().mockImplementation(
    (patch: MyPrivacyPatch) =>
      new Promise((resolve, reject) => {
        saves.push({
          patch,
          answer: (outcome) =>
            act(async () => {
              if (outcome.startsWith("stored")) stored = { ...stored, ...patch };
              if (outcome === "stored" || outcome === "answered, not stored") resolve({ ...stored });
              else reject(new BccApiError("bcc_unavailable", "x", 503, null));
              await Promise.resolve();
            }),
        });
      }),
  );
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const open = async () => {
  render(
    <QueryClientProvider client={client}>
      <PrivacySettingsForm />
    </QueryClientProvider>,
  );
  await screen.findByRole("switch", { name: "Hide my reviews" });
};
const theSwitch = (name: string) => screen.getByRole("switch", { name });
const row = (name: string) => within(theSwitch(name).closest("li") as HTMLElement);
const flip = async (name: string, nthSave?: number) => {
  fireEvent.click(theSwitch(name));
  if (nthSave !== undefined) await waitFor(() => expect(saves).toHaveLength(nthSave));
};
const REVIEWS = "Hide my reviews";
const DISPUTES = "Hide my disputes";
const pause = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const failed = (name: string) => row(name).queryByRole("alert");

describe("two quick changes", () => {
  it("the first fails: it says so and goes back, the second stays on", async () => {
    await open();
    await flip(REVIEWS, 1);
    await flip(DISPUTES);
    expect(theSwitch(REVIEWS)).toBeChecked();
    expect(theSwitch(DISPUTES)).toBeChecked();

    await saves[0]!.answer("refused");
    await waitFor(() => expect(failed(REVIEWS)).toHaveTextContent("COULDN'T SAVE"));
    expect(theSwitch(REVIEWS)).not.toBeChecked();
    expect(theSwitch(DISPUTES)).toBeChecked();
    expect(failed(DISPUTES)).toBeNull();

    await waitFor(() => expect(saves).toHaveLength(2));
    await saves[1]!.answer("stored");
    expect(await row(DISPUTES).findByText("SAVED")).toBeInTheDocument();
    expect(theSwitch(DISPUTES)).toBeChecked();
    expect(theSwitch(REVIEWS)).not.toBeChecked();
    // The failure is still there to be read.
    expect(failed(REVIEWS)).not.toBeNull();
  });

  it("are written one after the other, so the answers can't cross", async () => {
    await open();
    await flip(REVIEWS, 1);
    await flip(DISPUTES);
    await pause(20);
    expect(saves).toHaveLength(1);

    await saves[0]!.answer("stored");
    await waitFor(() => expect(saves).toHaveLength(2));
    // The first answer still lists the second switch as off.
    expect(theSwitch(DISPUTES)).toBeChecked();
    await saves[1]!.answer("stored");
    await row(DISPUTES).findByText("SAVED");
    expect(theSwitch(REVIEWS)).toBeChecked();
    expect(theSwitch(DISPUTES)).toBeChecked();
  });

  it("the second fails after the first was stored: only the second goes back", async () => {
    await open();
    await flip(REVIEWS, 1);
    await flip(DISPUTES);
    await saves[0]!.answer("stored");
    await waitFor(() => expect(saves).toHaveLength(2));
    await saves[1]!.answer("refused");
    await waitFor(() => expect(failed(DISPUTES)).not.toBeNull());
    expect(theSwitch(DISPUTES)).not.toBeChecked();
    expect(theSwitch(REVIEWS)).toBeChecked();
    expect(failed(REVIEWS)).toBeNull();
  });
});

describe("the screen ends on what the server has", () => {
  it("an old read that arrives late doesn't put back the old value", async () => {
    await open();
    let release: (settings: MyPrivacySettings) => void = () => {};
    const old = { ...stored };
    await flip(REVIEWS, 1);
    api.getMyPrivacy.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    // What Edit About does when it saves the same flags.
    act(() => void client.invalidateQueries({ queryKey: ["me", "privacy"] }));
    await saves[0]!.answer("stored");
    await row(REVIEWS).findByText("SAVED");
    release(old);
    await pause(20);
    expect(theSwitch(REVIEWS)).toBeChecked();
  });

  it("a save that landed although its answer was lost is shown as on, without an error", async () => {
    await open();
    await flip(REVIEWS, 1);
    await saves[0]!.answer("stored, answer lost");
    await waitFor(() => expect(theSwitch(REVIEWS)).toBeChecked());
    await waitFor(() => expect(failed(REVIEWS)).toBeNull());
    expect(api.getMyPrivacy).toHaveBeenCalledTimes(2);
  });

  it("an answer without the change counts as not saved", async () => {
    await open();
    await flip(REVIEWS, 1);
    await saves[0]!.answer("answered, not stored");
    await waitFor(() => expect(failed(REVIEWS)).not.toBeNull());
    expect(row(REVIEWS).queryByText("SAVED")).toBeNull();
    expect(theSwitch(REVIEWS)).not.toBeChecked();
  });

  it("one read for the page, and none after a save that worked", async () => {
    await open();
    await flip(REVIEWS, 1);
    await saves[0]!.answer("stored");
    await row(REVIEWS).findByText("SAVED");
    expect(api.getMyPrivacy).toHaveBeenCalledTimes(1);
    expect(saves.map((s) => s.patch)).toEqual([{ reviews_hidden: true }]);
  });
});

describe("what the row says", () => {
  it("SAVED goes away, a failure stays until the switch is tried again", async () => {
    await open();
    await flip(REVIEWS, 1);
    await saves[0]!.answer("stored");
    await row(REVIEWS).findByText("SAVED");
    await flip(DISPUTES, 2);
    await saves[1]!.answer("refused");
    await waitFor(() => expect(failed(DISPUTES)).not.toBeNull());
    await waitFor(() => expect(row(REVIEWS).queryByText("SAVED")).toBeNull(), { timeout: 4000 });
    await pause(2300);
    expect(failed(DISPUTES)).not.toBeNull();

    await flip(DISPUTES, 3);
    expect(failed(DISPUTES)).toBeNull();
    expect(row(DISPUTES).getByText("SAVING…")).toBeInTheDocument();
    await saves[2]!.answer("stored");
    await row(DISPUTES).findByText("SAVED");
  }, 12_000);

  it("a switch can't be pressed again while it saves; the others can", async () => {
    await open();
    await flip(REVIEWS, 1);
    expect(theSwitch(REVIEWS)).toBeDisabled();
    expect(theSwitch(DISPUTES)).toBeEnabled();
  });
});
