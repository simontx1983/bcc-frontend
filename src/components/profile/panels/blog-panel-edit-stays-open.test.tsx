/**
 * An article that is open for editing stays open. After a dropped connection
 * the article is read again; when that read fails, the form and everything
 * changed in it stay on the page. The error page is for an article that
 * could not be opened at all.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const read = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("tab=blog&edit=7") }));
vi.mock("@/lib/api/blog-endpoints", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getBlogPost: read,
}));
vi.mock("@/components/blog/UserBlogList", () => ({ UserBlogList: () => null }));
vi.mock("@/components/blog/BlogComposer", () => ({
  BlogComposer: ({ initialValues }: { initialValues?: { content?: string } }) => (
    <textarea aria-label="Body" defaultValue={initialValues?.content} />
  ),
}));

import { BlogPanel } from "@/components/profile/panels/BlogPanel";
import { BLOG_POST_QUERY_KEY_ROOT } from "@/hooks/useBlogPost";
import { BccApiError } from "@/lib/api/types";

let client: QueryClient;
beforeEach(() => {
  read.mockReset();
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

function open(): void {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <BlogPanel handle="mara" isOwner isSignedIn viewerHandle="mara" />
    </QueryClientProvider>,
  );
}

const queryKey = [...BLOG_POST_QUERY_KEY_ROOT, 7];

it.each([
  ["no connection", new Error("Failed to fetch")],
  ["the server is away", new BccApiError("bcc_unavailable", "x", 503, null)],
  ["deleted in another tab", new BccApiError("bcc_not_found", "x", 404, null)],
])("keeps the form and its text when a later read fails: %s", async (_why, failure) => {
  read.mockResolvedValue({ wp_post_id: 7, title: "T", full_text: "Old text" });
  open();
  const body = await screen.findByRole("textbox", { name: "Body" });
  fireEvent.change(body, { target: { value: "Half an hour of work" } });

  read.mockRejectedValue(failure);
  await act(() => client.refetchQueries({ queryKey }));

  await waitFor(() => expect(client.getQueryState(queryKey)?.status).toBe("error"));
  expect(screen.getByRole("textbox", { name: "Body" })).toBe(body);
  expect(body).toHaveValue("Half an hour of work");
  expect(screen.queryByText(/OPEN ARTICLE/)).toBeNull();
});

it("says so when the article could not be opened at all", async () => {
  read.mockRejectedValue(new BccApiError("bcc_not_found", "x", 404, null));
  open();
  expect(await screen.findByText(/OPEN ARTICLE/)).toBeInTheDocument();
  expect(screen.getByText("That article no longer exists — it may have been deleted.")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).toBeNull();
});
