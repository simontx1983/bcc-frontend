/** Under the page picture only the newest action's failure is shown, and it says why. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ uploadPageAvatar: vi.fn(), deletePageAvatar: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/page-avatar-endpoints", () => api);
vi.mock("@/lib/images/prepare-image", async (original) => ({
  ...(await original<typeof Prepare>()),
  prepareImage: (file: File) => Promise.resolve(file),
}));

import { Crest } from "@/components/cards/Crest";
import { BccApiError, type Card } from "@/lib/api/types";
import type * as Prepare from "@/lib/images/prepare-image";
import { UnusableImageError } from "@/lib/images/prepare-image";

const CARD = {
  id: 77,
  name: "Anvil Validator",
  card_kind: "validator",
  crest: {
    initials: "AV",
    monogram_color: "#777777",
    background_kind: "tier",
    background_value: "trusted",
    image_url: "https://img.example/anvil.png",
    image_fallback_url: null,
  },
} as unknown as Card;

const outage = () => new BccApiError("bcc_unavailable", "raw", 503, null);
const suspended = () =>
  new BccApiError("bcc_forbidden", "raw", 403, {
    error: { code: "bcc_forbidden", message: "raw", status: 403, data: { reason_code: "account_suspended" } },
  } as never);
const SUSPENDED = "Your account is suspended, so you can't do this.";

const alertText = () => screen.queryByRole("alert")?.textContent ?? null;
function pick() {
  fireEvent.change(screen.getByLabelText("Upload new avatar"), {
    target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
  });
}
function remove() {
  fireEvent.click(screen.getByRole("button", { name: "Remove page image" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm: remove page image" }));
}

beforeEach(() => {
  api.uploadPageAvatar.mockReset();
  api.deletePageAvatar.mockReset();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <Crest card={CARD} canEditAvatar size={64} />
    </QueryClientProvider>,
  );
});
afterEach(cleanup);

it("a failed upload after a failed removal", async () => {
  api.deletePageAvatar.mockRejectedValue(outage());
  api.uploadPageAvatar.mockRejectedValue(suspended());
  remove();
  await waitFor(() => expect(alertText()).toBe("Couldn't remove the picture. Try again."));
  pick();
  await waitFor(() => expect(alertText()).toBe(SUSPENDED));
});

it("a removal takes an earlier upload failure away", async () => {
  api.uploadPageAvatar.mockRejectedValue(outage());
  api.deletePageAvatar.mockReturnValue(new Promise(() => {}));
  pick();
  await waitFor(() => expect(alertText()).toBe("Upload failed. Try again or pick a different file."));
  remove();
  await waitFor(() => expect(alertText()).toBeNull());
});

const refused = (code: string, status: number, data?: Record<string, unknown>) =>
  new BccApiError(code, "raw", status, {
    error: { code, message: "raw", status, ...(data === undefined ? {} : { data }) },
    _meta: { version: "1", fetched_at: "2026-12-29T00:00:00Z" },
  });
const MB = 1024 * 1024;

it.each([
  ["not a usable picture", new UnusableImageError("unreadable", MB, 8 * MB), "Picture must be JPEG, PNG, or WebP."],
  ["too large", new UnusableImageError("too_large", 9.4 * MB, 8 * MB), "Picture must be 8 MB or smaller (yours is 9.4 MB)."],
  ["too many uploads", refused("bcc_rate_limited", 429, { retry_after_seconds: 600 }), "Your picture wasn't uploaded. Try again in 10 minutes."],
  ["too many, no wait sent", refused("bcc_rate_limited", 429), "Your picture wasn't uploaded. Try again in a few minutes."],
  ["signed out", refused("bcc_unauthorized", 401), "Sign in first."],
  ["no longer runs the page", refused("bcc_forbidden", 403), "You can't change this page's picture."],
  ["the server can't use the file", refused("bcc_invalid_request", 400), "We couldn't accept that. Check the file and try again."],
  ["no answer", new TypeError("Failed to fetch"), "Upload failed. Try again or pick a different file."],
])("an upload that fails: %s", async (_name, error, words) => {
  api.uploadPageAvatar.mockRejectedValue(error);
  pick();
  await waitFor(() => expect(alertText()).toBe(words));
});

it.each([
  ["signed out", refused("bcc_unauthorized", 401), "Sign in first."],
  ["no longer runs the page", refused("bcc_forbidden", 403), "You can't change this page's picture."],
])("a removal that fails: %s", async (_name, error, words) => {
  api.deletePageAvatar.mockRejectedValue(error);
  remove();
  await waitFor(() => expect(alertText()).toBe(words));
});

it("the UPDATE strip shows without a mouse", () => {
  expect(screen.getByText("UPDATE")).toHaveClass("opacity-0", "[@media(hover:none)]:opacity-100");
});
