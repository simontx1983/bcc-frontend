/**
 * The Vouch button in an author card shows what the server saved, also when
 * the card is closed and opened again. The card gets its first answer from the
 * byline, and a byline isn't read again after a vouch; the profile is.
 *
 * Only the API functions are faked. Fixtures only.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ user: vi.fn(), cast: vi.fn(), revoke: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUserAsClient: api.user }));
vi.mock("@/lib/api/attestations-endpoints", () => ({ castAttestation: api.cast, revokeAttestation: api.revoke }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/components/identity/MemberFollowButton", () => ({ MemberFollowButton: () => null }));

import { AuthorCard } from "@/components/identity/AuthorCard";
import { BccApiError, type ViewerAttestation } from "@/lib/api/types";

/** The viewer's vouch as the server has it. */
let saved: number | null;
const attestation = (id: number | null) =>
  ({ vouch: id === null ? null : { id }, stand_behind: null }) as unknown as ViewerAttestation;

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient();
  saved = null;
  api.user.mockImplementation(async () => ({
    handle: "bo", display_name: "Bo", avatar_url: "", bio: "hello", is_self: false,
    counts: { following: 1, followers: 2 }, viewer_attestation: attestation(saved),
  }));
  api.cast.mockImplementation(async () => ({ status: "created", id: (saved = 55), kind: "vouch" }));
  api.revoke.mockImplementation(async (id: number) => ((saved = null), { id }));
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** Opens the card with what the byline said when the page was read. */
const openCard = (byline: number | null | "a bare @mention") =>
  render(
    <QueryClientProvider client={client}>
      <AuthorCard
        handle="bo" displayName="Bo" rankLabel="" userId={7}
        {...(byline === "a bare @mention"
          ? {}
          : { viewerAttestation: attestation(byline), canVouch: { allowed: true, unlock_hint: null } as never })}
      />
    </QueryClientProvider>,
  ).unmount;
const profileRead = (times: number) => waitFor(() => expect(api.user).toHaveBeenCalledTimes(times));
const OFF = "Vouch for Bo";
const ON = "Remove your vouch for Bo";

it("a vouch given and taken back is still right after the card was closed", async () => {
  let close = openCard(null);
  await screen.findByText("hello");
  fireEvent.click(screen.getByRole("button", { name: OFF }));
  await screen.findByRole("button", { name: ON });
  // One more read of this profile, no other request.
  await profileRead(2);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  close();

  close = openCard(null);
  fireEvent.click(screen.getByRole("button", { name: ON }));
  fireEvent.click(screen.getByRole("button", { name: "Remove vouch" }));
  await screen.findByRole("button", { name: OFF });
  expect(api.revoke).toHaveBeenCalledExactlyOnceWith(55);
  await profileRead(3);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  close();

  openCard(55);
  expect(screen.getByRole("button", { name: OFF })).toBeEnabled();
  expect(api.user).toHaveBeenCalledTimes(3);
});

it("two cards of one author: given in the first, taken back in the second", async () => {
  openCard(null);
  await screen.findByText("hello");
  fireEvent.click(screen.getByRole("button", { name: OFF }));
  await profileRead(2);
  openCard(null);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  const [, second] = screen.getAllByRole("button", { name: ON });
  fireEvent.click(second as HTMLElement);
  fireEvent.click(screen.getByRole("button", { name: "Remove vouch" }));
  await waitFor(() => expect(screen.getAllByRole("button", { name: OFF })).toHaveLength(2));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole("button", { name: ON })).toBeNull();
});

it("shows the byline's vouch while the profile loads, and when it can't be read", async () => {
  api.user.mockRejectedValue(new Error("down"));
  openCard(31);
  expect(screen.getByRole("button", { name: ON })).toBeEnabled();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByRole("button", { name: ON })).toBeEnabled();
});

it("a card without a byline offers no vouch, whatever the profile says", async () => {
  saved = 31;
  openCard("a bare @mention");
  await screen.findByText("hello");
  expect(screen.queryByRole("button")).toBeNull();
});

it.each([
  ["bcc_attestation_ineligible", 403, { unlock_hint: "Verify a wallet first." }, "Verify a wallet first."],
  ["bcc_attestation_fraud_blocked", 403, {}, "Your account is temporarily restricted from vouching."],
  ["bcc_unavailable", 503, {}, "Couldn't update your vouch. Try again."],
])("a refused vouch says why (%s) and the button stays as it was", async (code, status, data, words) => {
  const message = "raw server prose";
  api.cast.mockRejectedValueOnce(new BccApiError(code, message, status, { error: { code, message, status, data }, _meta: {} } as never));
  openCard(null);
  await screen.findByText("hello");
  fireEvent.click(screen.getByRole("button", { name: OFF }));
  expect(await screen.findByText(words)).toHaveAttribute("role", "status");
  expect(screen.getByRole("button", { name: OFF })).toHaveAttribute("aria-pressed", "false");
});
