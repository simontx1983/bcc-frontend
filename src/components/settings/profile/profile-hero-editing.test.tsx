/**
 * Moving the cover photo and changing the display name: Save keeps it,
 * Cancel gives it up, and both can be reached. Real hooks, faked requests.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type MemberProfile } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

const { patchCoverPosition, patchProfile, refresh, uploadAvatar } = vi.hoisted(() => ({
  patchCoverPosition: vi.fn(), patchProfile: vi.fn(), refresh: vi.fn(), uploadAvatar: vi.fn(),
}));
vi.mock("@/lib/api/profile-endpoints", async (orig) => ({ ...(await orig<object>()), patchCoverPosition, patchProfile, uploadAvatar }));

import { ProfileHero } from "./ProfileHero";

const PROFILE = {
  id: 7, user_id: 7, handle: "welder", display_name: "Old Name", bio: "",
  avatar_url: "", cover_photo_url: "/images/c.png", cover_photo_position: { x: 50, y: 50 },
} as unknown as MemberProfile;

beforeEach(() => {
  refresh.mockReset();
  patchProfile.mockReset().mockImplementation(async (body: object) => ({ ...PROFILE, ...body }));
  patchCoverPosition.mockReset().mockImplementation(async (position: object) => ({ cover_photo_position: position }));
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><ProfileHero profile={PROFILE} /></QueryClientProvider>);
});
afterEach(cleanup);

const photos = () => screen.getByRole("button", { name: /Edit photos/ });
const vertical = () => screen.getByRole("slider", { name: /Vertical/ });
const picture = () => document.querySelector('[data-bcc-hero="cover"] img') as HTMLImageElement;
const button = (name: string) => screen.getByRole("button", { name });
function openPosition() {
  fireEvent.click(photos());
  fireEvent.click(screen.getByRole("menuitem", { name: "Reposition cover photo" }));
}
function moveTo(y: number) {
  openPosition();
  fireEvent.change(vertical(), { target: { value: String(y) } });
  expect(picture().style.objectPosition).toBe(`50% ${y}%`);
}

describe("moving the cover photo", () => {
  it("Save position saves, closes and keeps the picture where it was put", async () => {
    moveTo(80);
    fireEvent.click(button("Save position"));
    await waitFor(() => expect(screen.queryByText("CROP POSITION")).toBeNull());
    expect(patchCoverPosition.mock.calls[0]![0]).toEqual({ x: 50, y: 80 });
    expect(picture().style.objectPosition).toBe("50% 80%");
    // The page moves the focus in an effect, which can run after the box is gone.
    await waitFor(() => expect(photos()).toHaveFocus());
  });

  it("Cancel closes without saving and puts the picture back", () => {
    moveTo(80);
    fireEvent.click(button("Cancel"));
    expect(screen.queryByText("CROP POSITION")).toBeNull();
    expect(picture().style.objectPosition).toBe("50% 50%");
    expect(patchCoverPosition).not.toHaveBeenCalled();
    expect(photos()).toHaveFocus();
    // Opened again, it starts from the saved position.
    openPosition();
    expect(vertical()).toHaveValue("50");
  });

  it("a failed save stays open with the member's position; Cancel takes its message away too", async () => {
    patchCoverPosition.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null as never));
    moveTo(80);
    fireEvent.click(button("Save position"));
    expect(await screen.findByText(/Couldn't update your cover photo/)).toBeInTheDocument();
    expect(vertical()).toHaveValue("80");
    expect(picture().style.objectPosition).toBe("50% 80%");
    fireEvent.click(button("Cancel"));
    expect(screen.queryByText(/Couldn't update your cover photo/)).toBeNull();
  });

  it("can't be cancelled while it is being saved", async () => {
    let finish: () => void = () => {};
    patchCoverPosition.mockReturnValue(new Promise((resolve) => (finish = () => resolve({ cover_photo_position: { x: 50, y: 80 } }))));
    moveTo(80);
    fireEvent.click(button("Save position"));
    await waitFor(() => expect(button("Cancel")).toBeDisabled());
    await act(async () => finish());
    await waitFor(() => expect(screen.queryByText("CROP POSITION")).toBeNull());
  });

  it("somebody typing their name when the save finishes keeps their place", async () => {
    let finish: () => void = () => {};
    patchCoverPosition.mockReturnValue(new Promise((resolve) => (finish = () => resolve({ cover_photo_position: { x: 50, y: 80 } }))));
    moveTo(80);
    fireEvent.click(button("Save position"));
    fireEvent.click(button("Edit display name"));
    const field = screen.getByRole("textbox", { name: "Display name" });
    field.focus();
    await act(async () => finish());
    await waitFor(() => expect(screen.queryByText("CROP POSITION")).toBeNull());
    expect(field).toHaveFocus();
  });

  it("Cancel leaves a message about the profile photo alone", async () => {
    uploadAvatar.mockRejectedValue(new BccApiError("bcc_upload_failed", "raw", 500, null as never));
    moveTo(80);
    // The first of the two file fields is the profile photo's.
    const field = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(field, { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });
    expect(await screen.findByText(/Couldn't update your profile photo/)).toBeInTheDocument();
    await waitFor(() => expect(button("Cancel")).toBeEnabled());
    fireEvent.click(button("Cancel"));
    expect(screen.queryByText("CROP POSITION")).toBeNull();
    expect(screen.getByText(/Couldn't update your profile photo/)).toBeInTheDocument();
  });
});

describe("changing the display name", () => {
  const saveName = (name: string) => {
    fireEvent.click(button("Edit display name"));
    fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: name } });
    fireEvent.click(button("Save"));
  };

  it("shows the new name and reads the page again", async () => {
    saveName("New Name");
    expect(await screen.findByText("New Name")).toBeInTheDocument();
    expect(patchProfile).toHaveBeenCalledExactlyOnceWith({ display_name: "New Name" });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("a word that is kept for staff: the field says which, and what was typed stays", async () => {
    patchProfile.mockRejectedValue(new BccApiError("bcc_display_name_reserved", "raw", 422, null as never));
    saveName("BCC Support");
    const sentence = 'Display names can\'t use the words "admin" or "support".';
    expect(await screen.findByText(sentence)).toBeInTheDocument();
    const field = screen.getByRole("textbox", { name: "Display name" });
    expect(field).toHaveValue("BCC Support");
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(sentence);
    fireEvent.change(field, { target: { value: "BCC Helper" } });
    expect(screen.queryByText(sentence)).toBeNull();
  });

  it("another refusal with the same status keeps its sentence", async () => {
    patchProfile.mockRejectedValue(new BccApiError("bcc_invalid_request", "raw", 422, null as never));
    saveName("New Name");
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Display name" })).toBeInvalid());
    expect(screen.queryByText(/admin/)).toBeNull();
  });

  it("a failed save reads nothing again", async () => {
    patchProfile.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null as never));
    saveName("New Name");
    await waitFor(() => expect(button("Save")).toBeEnabled());
    expect(patchProfile).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
  });
});

// jsdom has no layout, so this pins what lets the row fold; the widths were
// checked in a browser.
it("the name's buttons can go below the field, together, and the field fits the panel", () => {
  // A long name breaks, and EDIT can go below it.
  expect(screen.getByText("Old Name")).toHaveClass("[overflow-wrap:anywhere]");
  expect(button("Edit display name").parentElement).toHaveClass("flex-wrap");
  fireEvent.click(button("Edit display name"));
  const field = screen.getByRole("textbox", { name: "Display name" });
  expect(field).toHaveClass("max-w-full");
  expect(field.closest("form")).toHaveClass("flex-wrap");
  expect(button("Save").parentElement).toBe(button("Cancel").parentElement);
  expect(button("Save").parentElement).not.toBe(field.closest("form"));
});
