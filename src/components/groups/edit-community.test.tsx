/**
 * Staff edit a member's community (contract §4.7.3). The real hooks and
 * requests run; only the network call is a stand-in, so these pin what is
 * sent and what staff read for each answer.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type CommunitySettings, type CommunitySettingsUpdateResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const net = vi.hoisted(() => ({ send: vi.fn(), refresh: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: net.send }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: net.refresh, push: net.push }) }));

const { EditCommunityDialog } = await import("@/components/groups/EditCommunityDialog");

const STORED: CommunitySettings = {
  id: 52,
  slug: "night-shift",
  name: "Night Shift",
  description: "<p>For people who run nodes at night.</p>",
  privacy: "open",
  privacy_options: [
    { value: "closed", allowed: true, reason_code: null },
    { value: "secret", allowed: true, reason_code: null },
  ],
  cover_url: "https://cdn.example.test/cover.jpg",
  links: { self: "/communities/night-shift" },
};
const answer = (over: Partial<CommunitySettingsUpdateResponse> = {}): CommunitySettingsUpdateResponse => ({
  group_id: 52,
  changed: [],
  settings: STORED,
  now_hidden: false,
  open_requests_left: 0,
  audit_degraded: false,
  ...over,
});
const failure = (code: string, status: number, data: Record<string, unknown> = {}) =>
  new BccApiError(code, "server words", status, { error: { code, message: "server words", status, data } } as never);

let stored: CommunitySettings;
let write: () => Promise<unknown>;
let readFails: BccApiError | null;
const onClose = vi.fn();

const writes = () => net.send.mock.calls.filter(([, options]) => options.method !== "GET");

beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  stored = STORED;
  readFails = null;
  write = async () => answer();
  net.send.mockImplementation(async (_path: string, { method }: { method: string }) => {
    if (method !== "GET") return write();
    if (readFails !== null) throw readFails;
    return stored;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditCommunityDialog groupId={52} onClose={onClose} />
    </QueryClientProvider>,
  );
  await screen.findByLabelText("Name");
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("name and description", () => {
  it("shows the whole stored text, and can't be saved unchanged", async () => {
    await open();
    expect(net.send.mock.calls[0]?.[0]).toBe("me/groups/52/settings");
    expect(screen.getByLabelText("Description")).toHaveValue(STORED.description);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("sends only the field that changed", async () => {
    await open();
    type("Name", "  Night Crew ");
    stored = { ...STORED, name: "Night Crew" };
    write = async () => answer({ changed: ["name"], settings: stored });
    press("Save");
    expect(await screen.findByText(/^Saved\./)).toBeInTheDocument();
    expect(writes()).toEqual([["me/groups/52/settings", { method: "PATCH", body: { name: "Night Crew" } }]]);
    expect(screen.getByLabelText("Name")).toHaveValue("Night Crew");
    expect(net.refresh).toHaveBeenCalledTimes(1);
  });

  it("asks for a longer name without sending", async () => {
    await open();
    type("Name", "ab");
    press("Save");
    expect(screen.getByText("Community name must be at least 3 characters.")).toBeInTheDocument();
    expect(writes()).toEqual([]);
  });

  it("says that the staff log has no entry", async () => {
    await open();
    type("Description", "");
    write = async () => answer({ changed: ["description"], settings: { ...STORED, description: "" }, audit_degraded: true });
    press("Save");
    expect(await screen.findByText(/The staff log has no entry/)).toBeInTheDocument();
    expect(writes()[0]?.[1].body).toEqual({ description: "" });
  });

  it("keeps the text and says that nothing was saved", async () => {
    await open();
    type("Name", "Night Crew");
    write = async () => Promise.reject(failure("bcc_unavailable", 503));
    press("Save");
    expect(await screen.findByText(/Nothing was saved; try again/)).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Night Crew");
  });

  it("after an unconfirmed save it reads again: what is stored counts", async () => {
    await open();
    type("Name", "Night Crew");
    write = async () => {
      stored = { ...STORED, name: "Night Crew" };
      throw failure("bcc_unavailable", 503, { reason: "unconfirmed", changed: [] });
    };
    press("Save");
    expect(await screen.findByText(/^Saved\./)).toBeInTheDocument();
  });

  it("after an unconfirmed save that isn't stored it keeps the text", async () => {
    await open();
    type("Name", "Night Crew");
    write = async () => Promise.reject(new TypeError("Failed to fetch"));
    press("Save");
    expect(await screen.findByText(/couldn't confirm that everything was saved/)).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Night Crew");
  });

  it("ends the form when the community went secret while the text was saved", async () => {
    await open();
    type("Name", "Night Crew");
    write = async () => answer({ changed: ["name"], settings: null, now_hidden: true });
    press("Save");
    expect(await screen.findByText(/^Saved\. Staff can't open this community any more/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("asks before it throws a changed text away", async () => {
    await open();
    type("Name", "Night Crew");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(await screen.findByRole("dialog", { name: "Discard your changes?" })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("who can get in", () => {
  it("asks first, then sends the privacy alone, also beside an unsaved text", async () => {
    await open();
    type("Name", "Night Crew");
    press("Make people ask to join");
    expect(writes()).toEqual([]);
    write = async () =>
      answer({ changed: ["privacy"], settings: { ...STORED, privacy: "closed", privacy_options: [STORED.privacy_options[1]!] } });
    press("CHANGE IT");
    expect(await screen.findByText(/Now: Request to join\./)).toBeInTheDocument();
    expect(writes()[0]?.[1].body).toEqual({ privacy: "closed" });
    expect(screen.getByLabelText("Name")).toHaveValue("Night Crew");
  });

  it("ends the form once the community is invite-only, and counts who asked meanwhile", async () => {
    await open();
    type("Name", "Night Crew");
    press("Make it invite-only");
    expect(screen.getByText(/isn't saved and will be lost/)).toBeInTheDocument();
    write = async () => answer({ changed: ["privacy"], settings: null, now_hidden: true, open_requests_left: 2 });
    press("MAKE INVITE-ONLY");
    expect(await screen.findByText("This community is invite-only now. Staff can't open it any more.")).toBeInTheDocument();
    expect(screen.getByText(/2 people asked to join meanwhile/)).toBeInTheDocument();
    expect(screen.getByText(/can see the old version for a few minutes/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Name")).toBeNull();
    press("Go to communities");
    expect(net.push).toHaveBeenCalledWith("/communities");
  });

  it("an unconfirmed change to invite-only, then 'not found': most likely secret now", async () => {
    await open();
    press("Make it invite-only");
    write = async () => {
      readFails = failure("bcc_not_found", 404);
      throw failure("bcc_unavailable", 503, { reason: "unconfirmed", changed: [] });
    };
    press("MAKE INVITE-ONLY");
    expect(await screen.findByText(/Most likely it's secret now/)).toBeInTheDocument();
    expect(await screen.findByText(/can see the old version for a few minutes/)).toBeInTheDocument();
  });

  it("an unconfirmed change that didn't happen says that it's as open as before", async () => {
    await open();
    press("Make people ask to join");
    write = async () => Promise.reject(failure("bcc_unavailable", 503, { reason: "unconfirmed", changed: [] }));
    press("CHANGE IT");
    expect(await screen.findByText(/still as open as before/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "TRY AGAIN" })).toBeEnabled();
  });

  it("says why a setting is locked", async () => {
    stored = { ...STORED, privacy: "closed", privacy_options: [{ value: "secret", allowed: false, reason_code: "open_requests" }] };
    await open();
    expect(screen.getByRole("button", { name: "Make it invite-only" })).toBeDisabled();
    expect(screen.getByText(/waiting for an answer to their request/)).toBeInTheDocument();
  });

  it("a community with a trust minimum says so once, without buttons", async () => {
    stored = {
      ...STORED,
      privacy_options: [
        { value: "closed", allowed: false, reason_code: "trust_minimum" },
        { value: "secret", allowed: false, reason_code: "trust_minimum" },
      ],
    };
    await open();
    expect(screen.getByText("This community has a trust minimum, so it has to stay open.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Make/ })).toBeNull();
  });
});

describe("the picture", () => {
  it("without a picture there is nothing to press, and it only says that none was found", async () => {
    stored = { ...STORED, cover_url: null };
    await open();
    expect(screen.getByText("No picture found here.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove picture" })).toBeNull();
  });

  it("says that the photo post stays, then deletes it", async () => {
    await open();
    press("Remove picture");
    expect(screen.getByText(/That post stays/)).toBeInTheDocument();
    write = async () => ({ group_id: 52, removed: true, audit_degraded: false });
    press("REMOVE PICTURE");
    expect(await screen.findByText("The picture is removed.")).toBeInTheDocument();
    expect(writes()).toEqual([["me/groups/52/cover", { method: "DELETE" }]]);
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("reading the community", () => {
  it("offers to try again", async () => {
    readFails = failure("bcc_unavailable", 503);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <EditCommunityDialog groupId={52} onClose={onClose} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Couldn't load this community.")).toBeInTheDocument();
    readFails = null;
    press("Retry");
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Night Shift"));
  });
});
