/**
 * The saved draft of a new article: when it is saved, and what leaves it
 * alone. `blog-draft-scope.test.tsx` covers WHOSE draft it is.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "u4242" } }, status: "authenticated" }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const api = vi.hoisted(() => ({
  createBlog: vi.fn(async () => ({ id: 1 })),
  updateBlog: vi.fn(async () => ({ id: 9 })),
}));
vi.mock("@/lib/api/posts-endpoints", () => api);

vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({ data: [], isLoading: false, error: null }),
}));

import { BlogComposer } from "@/components/blog/BlogComposer";
import { __resetSessionBoundaryForTests, purgeViewerState } from "@/lib/auth/session-boundary";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";

// The key and the plain text under it are what the site has always stored.
const KEY = "bcc.blog.draft::4242";
const stored = () => window.localStorage.getItem(KEY);

const PUBLISHED = {
  title: "Published",
  excerpt: "x".repeat(120),
  content: "the published text",
  category: "news",
} as const;

function open(props: React.ComponentProps<typeof BlogComposer> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <BlogComposer {...props} />
    </QueryClientProvider>,
  );
}

const bodyField = () => screen.getByPlaceholderText(/write your article/i);
const write = (text: string) => fireEvent.change(bodyField(), { target: { value: text } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  __resetSessionIdentityForTests();
  __resetSessionBoundaryForTests();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "visibilityState");
  __resetSessionBoundaryForTests();
  vi.useRealTimers();
});

describe("editing an article", () => {
  it("leaves the draft of a new article alone: opened, changed, saved and closed", async () => {
    window.localStorage.setItem(KEY, "my unpublished draft");
    const view = open({ editingPostId: 9, initialValues: PUBLISHED });
    expect(bodyField()).toHaveValue("the published text");
    await wait(6000);
    expect(stored()).toBe("my unpublished draft");

    write("the published text, corrected");
    await wait(6000);
    window.dispatchEvent(new Event("pagehide"));
    expect(stored()).toBe("my unpublished draft");

    fireEvent.click(screen.getByRole("button", { name: "UPDATE ARTICLE" }));
    await wait(0);
    expect(api.updateBlog).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(stored()).toBe("my unpublished draft");

    open();
    expect(bodyField()).toHaveValue("my unpublished draft");
  });

  it("doesn't say that the text is auto-saved", async () => {
    open({ editingPostId: 9, initialValues: PUBLISHED });
    write("the published text, corrected");
    await wait(6000);
    expect(screen.queryByText(/auto-save/i)).toBeNull();
  });
});

describe("a new article", () => {
  it("is saved while the writer keeps typing", async () => {
    open();
    let text = "";
    for (let second = 1; second <= 60; second++) {
      text += "a";
      write(text);
      await wait(1000);
      // Never more than one interval behind.
      if (second > 5) expect(text.length - (stored() ?? "").length).toBeLessThanOrEqual(5);
    }
  });

  it.each([
    ["the page is hidden", () => act(() => setVisibility("hidden"))],
    ["the page is closed", () => act(() => void window.dispatchEvent(new Event("pagehide")))],
    ["the member goes to another page of the site", () => cleanup()],
  ])("is saved at once when %s", (_when, leave) => {
    open();
    write("written a moment ago");
    expect(stored()).toBeNull();
    leave();
    expect(stored()).toBe("written a moment ago");
  });

  it("comes back after a reload", async () => {
    const view = open();
    write("half an article");
    await wait(6000);
    view.unmount();
    open();
    expect(bodyField()).toHaveValue("half an article");
  });

  it("is never emptied while it is being put back", () => {
    window.localStorage.setItem(KEY, "my unpublished draft");
    const written = vi.spyOn(Storage.prototype, "setItem");
    // StrictMode runs the effects, their cleanup and the effects again, before
    // the restored text has been rendered: the narrowest moment there is.
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <BlogComposer />
        </QueryClientProvider>
      </StrictMode>,
    );
    expect(written.mock.calls.filter(([key]) => key === KEY)).toEqual([]);
    written.mockRestore();
    expect(bodyField()).toHaveValue("my unpublished draft");
    expect(stored()).toBe("my unpublished draft");
  });

  it("says when it was saved, and goes on counting", async () => {
    open();
    expect(screen.getByText("Auto-save runs every 5s")).toBeInTheDocument();
    write("half an article");
    await wait(5000);
    expect(screen.getByText("Auto-saved 0s ago")).toBeInTheDocument();
    await wait(10_000);
    expect(screen.getByText("Auto-saved 10s ago")).toBeInTheDocument();
  });

  it("isn't overwritten by a second tab that only has the form open", async () => {
    window.localStorage.setItem(KEY, "older text");
    const secondTab = open();
    expect(bodyField()).toHaveValue("older text");
    window.localStorage.setItem(KEY, "newer text from the first tab");
    await wait(30_000);
    secondTab.unmount();
    expect(stored()).toBe("newer text from the first tab");
  });

  it("leaves no draft behind once it is published, also when published at once", async () => {
    window.localStorage.setItem(KEY, "older text");
    const onSubmitSuccess = vi.fn();
    // A new article with its fields filled in; only an edit has a post id.
    const view = open({ initialValues: PUBLISHED, onSubmitSuccess });
    write("written and published at once");
    fireEvent.click(screen.getByRole("button", { name: "PUBLISH ARTICLE" }));
    await wait(0);
    expect(onSubmitSuccess).toHaveBeenCalledTimes(1);
    expect(stored()).toBeNull();
    await wait(6000);
    view.unmount();
    expect(stored()).toBeNull();
  });

  it("keeps the draft when publishing fails", async () => {
    api.createBlog.mockRejectedValueOnce(new Error("offline"));
    const view = open({ initialValues: PUBLISHED });
    write("not published yet");
    fireEvent.click(screen.getByRole("button", { name: "PUBLISH ARTICLE" }));
    await wait(0);
    view.unmount();
    expect(stored()).toBe("not published yet");
  });

  it("isn't put back after a sign-out cleared it", () => {
    const view = open();
    write("private text");
    // The order of a sign-out that started in another tab: the drafts go
    // first, the editor is taken off the page right after.
    act(() => {
      purgeViewerState();
      window.localStorage.clear();
    });
    view.unmount();
    expect(stored()).toBeNull();
  });
});
