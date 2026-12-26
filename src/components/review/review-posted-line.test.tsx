/**
 * Writing a review: the button says what is still missing, and after posting
 * the page says that it worked. The window used to close without a word.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ createReview: vi.fn(), removeReview: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/v/example",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh }),
}));
vi.mock("@/hooks/useGiphyIntegration", () => ({
  useGiphyIntegration: () => ({ data: { enabled: false }, isLoading: false, error: null }),
}));
vi.mock("@/hooks/useMentionSearch", () => ({
  useMentionSearch: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@/lib/api/posts-endpoints", async (orig) => ({ ...(await orig<object>()), ...api }));

import { ReviewCallout } from "@/components/review/ReviewCallout";
import { BccApiError } from "@/lib/api/types";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  api.createReview.mockReset().mockResolvedValue({ ok: true });
  refresh.mockReset();
});
afterEach(cleanup);

const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
const callout = (hasReviewed: boolean) => (
  <QueryClientProvider client={client}>
    <ReviewCallout
      target={{ kind: "entity", pageId: 7 }}
      pageName="Example Validator"
      canReview
      unlockHint={null}
      hasReviewed={hasReviewed}
      viewerAuthed
    />
  </QueryClientProvider>
);
const press = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const dialog = () => screen.queryByRole("dialog", { name: "Write a review of Example Validator" });
const form = () => within(dialog() as HTMLElement);
const post = () => form().getByRole("button", { name: "POST REVIEW" });
const write = (value: string) =>
  fireEvent.change((dialog() as HTMLElement).querySelector("textarea") as HTMLElement, { target: { value } });
const place = () => screen.getByRole("status");
const POSTED = "Your review is posted.";

function sendReview() {
  press(/WRITE A REVIEW/);
  fireEvent.click(form().getByRole("button", { name: /TRUST/ }));
  write("Solid uptime all quarter.");
  fireEvent.click(post());
}

describe("the review form's button", () => {
  const HINT = "Pick one of the choices above and write your reasoning.";

  it("says what is missing until there is a choice and a text", () => {
    render(callout(false));
    press(/WRITE A REVIEW/);
    expect(post()).toBeDisabled();
    expect(post()).toHaveAccessibleDescription(HINT);
    fireEvent.click(form().getByRole("button", { name: /TRUST/ }));
    expect(form().getByText(HINT)).toBeInTheDocument();
    write("   ");
    expect(form().getByText(HINT)).toBeInTheDocument();
    write("Solid uptime all quarter.");
    expect(form().queryByText(HINT)).toBeNull();
    expect(post()).toBeEnabled();
    expect(post()).not.toHaveAccessibleDescription();
  });

  it("control: a text without a choice isn't enough either", () => {
    render(callout(false));
    press(/WRITE A REVIEW/);
    write("Solid uptime all quarter.");
    expect(post()).toHaveAccessibleDescription(HINT);
  });
});

describe("after posting", () => {
  it("the page says so, in a place a screen reader follows, and keeps it when the button turns", async () => {
    const { rerender } = render(callout(false));
    const before = place();
    expect(before).toHaveTextContent("");
    sendReview();
    await waitFor(() => expect(dialog()).toBeNull());
    expect(before).toHaveTextContent(POSTED);
    expect(refresh).toHaveBeenCalledTimes(1);

    // The refreshed page knows about the review.
    rerender(callout(true));
    expect(screen.getByRole("button", { name: /REMOVE YOUR REVIEW/ })).toBeInTheDocument();
    expect(place()).toBe(before);
    expect(place()).toHaveTextContent(POSTED);
    press(/REMOVE YOUR REVIEW/);
    expect(screen.queryByText(POSTED)).toBeNull();
  });

  it("the next review starts without it", async () => {
    render(callout(false));
    sendReview();
    await waitFor(() => expect(place()).toHaveTextContent(POSTED));
    press(/WRITE A REVIEW/);
    expect(screen.queryByText(POSTED)).toBeNull();
  });

  it("a refused review says nothing of the kind, nor does closing the window", async () => {
    api.createReview.mockRejectedValue(new BccApiError("bcc_unavailable", "x", 503, null));
    render(callout(false));
    sendReview();
    expect(await form().findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(POSTED)).toBeNull();
    write("");
    fireEvent.click(form().getByRole("button", { name: /TRUST/ }));
    fireEvent.click(form().getByRole("button", { name: "Close" }));
    screen.queryByRole("button", { name: "DISCARD" })?.click();
    await waitFor(() => expect(dialog()).toBeNull());
    expect(screen.queryByText(POSTED)).toBeNull();
  });
});
