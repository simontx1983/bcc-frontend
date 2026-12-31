/**
 * Enter in a one-line field of the article form never publishes the article.
 *
 * The required fields are filled in by the time somebody searches a chain or
 * adds a source, so the browser's own "Enter sends the form" published it,
 * without the chain and the source.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "u4242" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const CHAINS = [
  { slug: "akash", name: "Akash", color: null },
  { slug: "bitcoin", name: "Bitcoin", color: "#F7931A" },
];
vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({ data: { items: CHAINS }, isPending: false, isError: false }),
}));

import { BlogComposer } from "@/components/blog/BlogComposer";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";

const FULL = {
  title: "A title",
  excerpt: "x".repeat(120),
  content: "The text.",
  category: "news",
  sources: ["https://example.com/one", ""],
  disclosure: { tickers: [], note: "Mine" },
} as const;

function open() {
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <BlogComposer editingPostId={9} initialValues={{ ...FULL, sources: [...FULL.sources], disclosure: { tickers: [], note: "Mine" } }} />
    </QueryClientProvider>,
  );
  // Whatever is folded away belongs to the form as well.
  for (const fold of container.querySelectorAll('button[aria-expanded="false"]')) fireEvent.click(fold);
  return container.querySelector("form")!;
}
/** False when the page stops the browser from sending the form. */
const enter = (el: Element) => fireEvent.keyDown(el, { key: "Enter" });
const chainSearch = () => screen.getByPlaceholderText(/^Search a chain/);

beforeEach(() => {
  window.localStorage.clear();
  __resetSessionIdentityForTests();
});
afterEach(cleanup);

it("holds for every one-line field, and leaves new lines in the long ones alone", () => {
  const form = open();
  const lines = [...form.querySelectorAll('input:not([type="file"])')];
  // The title, the chain search, the tags, the tickers and two sources.
  expect(lines).toHaveLength(6);
  for (const line of lines) expect(enter(line), line.outerHTML).toBe(false);
  const long = [...form.querySelectorAll("textarea")];
  expect(long.length).toBeGreaterThan(1);
  for (const box of long) expect(enter(box)).toBe(true);
});

it("Enter in the chain search picks nothing and keeps the word; a tap on the chain picks it", () => {
  open();
  fireEvent.change(chainSearch(), { target: { value: "bit" } });
  enter(chainSearch());
  expect(chainSearch()).toHaveValue("bit");
  expect(screen.queryByRole("button", { name: "Remove Bitcoin" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Bitcoin/ }));
  expect(screen.getByRole("button", { name: "Remove Bitcoin" })).toBeInTheDocument();
});

it("a key that isn't Enter still types", () => {
  open();
  expect(fireEvent.keyDown(chainSearch(), { key: "b" })).toBe(true);
});
