/** A locked "Publish article" says what is missing, on screen and to a screen reader. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "u4242" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const api = vi.hoisted(() => ({ createBlog: vi.fn(), updateBlog: vi.fn() }));
vi.mock("@/lib/api/posts-endpoints", () => api);
vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({ data: [], isLoading: false, error: null }),
}));
let waiting: (pending: boolean) => void = () => {};
vi.mock("@/components/blog/BodyEditor", () => ({
  BodyEditor: (p: { value: string; onChange: (v: string) => void; onPicturePendingChange: (v: boolean) => void }) => {
    waiting = p.onPicturePendingChange;
    return <textarea aria-label="Text" value={p.value} onChange={(e) => p.onChange(e.target.value)} />;
  },
}));

import { BlogComposer } from "@/components/blog/BlogComposer";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";

const open = (props: React.ComponentProps<typeof BlogComposer> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BlogComposer {...props} />
    </QueryClientProvider>,
  );
const FULL = { title: "A title", excerpt: "x".repeat(120), content: "The text.", category: "news" } as const;
const button = (name = "PUBLISH ARTICLE") => screen.getByRole("button", { name });
const EXCERPT = "an excerpt of 80 to 500 characters";

beforeEach(() => {
  window.localStorage.clear();
  __resetSessionIdentityForTests();
  api.createBlog.mockReset().mockResolvedValue({ id: 1 });
  api.updateBlog.mockReset().mockResolvedValue({ id: 9 });
});
afterEach(cleanup);

it("names everything an empty article needs, in the order of the form", () => {
  open();
  expect(button()).toHaveAttribute("aria-disabled", "true");
  expect(button()).toHaveAccessibleDescription(`Still missing: a category, a title, ${EXCERPT}, the text.`);
  // A keyboard has to reach the button to have its reason read out.
  expect(button()).not.toBeDisabled();
});

it("drops each part as it is filled in, and says nothing when the button works", () => {
  const { container } = open({ initialValues: { ...FULL, title: " " } });
  expect(button()).toHaveAccessibleDescription("Still missing: a title.");
  fireEvent.change(container.querySelector('input[type="text"]')!, { target: { value: "A title" } });
  expect(button()).toHaveAttribute("aria-disabled", "false");
  expect(button()).not.toHaveAttribute("aria-describedby");
  expect(screen.queryByText(/Still missing/)).toBeNull();
});

it("says so when only the category is missing, and a tap sends nothing", () => {
  open({ initialValues: { title: FULL.title, excerpt: FULL.excerpt, content: FULL.content } });
  expect(button()).toHaveAccessibleDescription("Still missing: a category.");
  fireEvent.click(button());
  expect(api.createBlog).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio", { name: "NEWS" }));
  expect(screen.queryByText(/Still missing/)).toBeNull();
});

it.each([["short", 79], ["long", 501]])("asks for an excerpt of the right length when it is too %s", (_name, length) => {
  open({ initialValues: { ...FULL, excerpt: "x".repeat(length) } });
  expect(button()).toHaveAccessibleDescription(`Still missing: ${EXCERPT}.`);
});

it.each([80, 500])("takes an excerpt of %i characters", (length) => {
  open({ initialValues: { ...FULL, excerpt: "x".repeat(length) } });
  expect(button()).toHaveAttribute("aria-disabled", "false");
});

it("also names a picture that is still waiting", () => {
  open({ initialValues: { ...FULL, title: "" } });
  act(() => waiting(true));
  expect(button()).toHaveAccessibleDescription(
    "Still missing: a title. A picture is waiting above the text. Add it to the article or cancel it first.",
  );
});

it("sends once, and gives no reason while it is sending", async () => {
  let answer!: (v: { id: number }) => void;
  api.updateBlog.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  open({ editingPostId: 9, initialValues: FULL });
  fireEvent.click(button("UPDATE ARTICLE"));
  const sending = button("PUBLISHING…");
  expect(sending).toHaveAttribute("aria-disabled", "true");
  expect(sending).not.toHaveAccessibleDescription();
  fireEvent.click(sending);
  await act(async () => answer({ id: 9 }));
  expect(api.updateBlog).toHaveBeenCalledTimes(1);
});
