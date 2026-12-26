/** Under the page picture only the newest action's failure is shown. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ uploadPageAvatar: vi.fn(), deletePageAvatar: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/page-avatar-endpoints", () => api);
vi.mock("@/lib/images/prepare-image", () => ({ prepareImage: (file: File) => Promise.resolve(file) }));

import { Crest } from "@/components/cards/Crest";
import { BccApiError, type Card } from "@/lib/api/types";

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
  await waitFor(() => expect(alertText()).toBe("REMOVE FAILED"));
  pick();
  await waitFor(() => expect(alertText()).toBe(SUSPENDED));
});

it("a removal takes an earlier upload failure away", async () => {
  api.uploadPageAvatar.mockRejectedValue(outage());
  api.deletePageAvatar.mockReturnValue(new Promise(() => {}));
  pick();
  await waitFor(() => expect(alertText()).toBe("UPLOAD FAILED"));
  remove();
  await waitFor(() => expect(alertText()).toBeNull());
});
