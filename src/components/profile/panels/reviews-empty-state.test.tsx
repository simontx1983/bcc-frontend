/**
 * The empty Reviews tabs: they name the subject, and say something
 * different on the viewer's own profile.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as ReactQueryModule from "@tanstack/react-query";

const empty = vi.hoisted(() => ({ isPending: false, isError: false, error: null }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQueryModule>()),
  useQueryClient: () => ({ removeQueries: () => {} }),
}));
vi.mock("@/hooks/useCardTabs", () => ({
  CARD_REVIEWS_QUERY_KEY_ROOT: ["entities", "reviews"],
  useCardReviews: () => ({
    ...empty,
    data: { pages: [{ items: [], pagination: { page: 1, per_page: 10, total: 0, total_pages: 1 } }] },
    hasNextPage: false,
  }),
}));
vi.mock("@/hooks/useUserActivity", () => ({
  useUserReviews: () => ({
    ...empty,
    data: { items: [], hidden: false, pagination: { page: 1, per_page: 20, total: 0, total_pages: 0 } },
  }),
}));

import { CardReviewsPanel } from "@/components/entity/panels/CardReviewsPanel";
import { ReviewsPanel } from "@/components/profile/panels/ReviewsPanel";

afterEach(cleanup);

describe("Reviews received, empty", () => {
  it("names the subject and invites the first review", () => {
    render(<CardReviewsPanel kind="validator_card" cardId={1} cardName="Ada" />);

    expect(screen.getByRole("heading", { level: 4 }).textContent).toBe("No reviews of Ada yet");
    expect(screen.getByText("Be the first to write one.")).toBeTruthy();
  });

  it("speaks to the member on their own profile", () => {
    render(<CardReviewsPanel kind="user_profile" cardId={1} cardName="Ada" isSelf />);

    expect(screen.getByRole("heading", { level: 4 }).textContent).toBe("No reviews of you yet");
    expect(screen.getByText("When someone reviews you, it shows up here.")).toBeTruthy();
    expect(screen.queryByText("Be the first to write one.")).toBeNull();
  });
});

describe("Reviews written, empty", () => {
  it("speaks about the member to a visitor", () => {
    const { container } = render(<ReviewsPanel handle="ada" />);

    expect(container.textContent).toContain("No reviews written yet");
    expect(container.textContent).toContain("Their reviews will show up here.");
  });

  it("speaks to the member on their own profile", () => {
    const { container } = render(<ReviewsPanel handle="ada" isSelf />);

    expect(container.textContent).toContain("No reviews written yet");
    expect(container.textContent).toContain("Your reviews will show up here.");
  });
});
