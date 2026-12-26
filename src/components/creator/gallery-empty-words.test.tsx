/** The two sentences a visitor reads in a creator's empty gallery. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const stale = vi.hoisted(() => ({ now: false }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/hooks/useCreatorGallery", () => ({
  creatorGalleryQueryKey: () => ["creator-gallery"],
  useCreatorGallery: () => ({
    isPending: false, isLoading: false, isError: false, isLoadingError: false, isRefetchError: false,
    isFetchNextPageError: false, isFetchingNextPage: false, hasNextPage: false, error: null,
    data: {
      pages: [{
        items: [], is_stale: stale.now, last_refreshed_at: null,
        pagination: { page: 1, per_page: 24, total: 0, total_pages: 0, has_more: false },
      }],
    },
  }),
}));

import { CreatorGallery } from "./CreatorGallery";

afterEach(cleanup);

it.each([
  [false, "Welder hasn’t dropped anything yet. When they do, the work shows up here."],
  [true, "We’re indexing Welder’s collections now. Check back in a minute or two."],
])("still loading: %s", (isStale, sentence) => {
  stale.now = isStale;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreatorGallery slug="welder" creatorName="Welder" />
    </QueryClientProvider>,
  );
  expect(screen.getByText(sentence)).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/&\w+;/);
});
