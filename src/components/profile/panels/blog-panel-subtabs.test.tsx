/**
 * BlogPanel's sub-tab moves (View, Create, Edit, back to View after a
 * publish) change only the query string, so they go through the native
 * History API, not `router.push`, which re-ran the whole profile server
 * render on every click. Each move is a PUSH, so Back still returns to the
 * previous sub-tab.
 *
 * Next's app router patches `history.pushState` so `useSearchParams`
 * follows it (next/dist/client/components/app-router.js); the mock below
 * does the same through a window event, and follows `popstate` for Back.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
}));

/** Fired by the test's pushState wrapper, as Next's patch would. */
const URL_EVENT = "bcc-test:url";

vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (onChange: () => void) => {
    window.addEventListener("popstate", onChange);
    window.addEventListener(URL_EVENT, onChange);
    return () => {
      window.removeEventListener("popstate", onChange);
      window.removeEventListener(URL_EVENT, onChange);
    };
  };
  return {
    useRouter: () => nav,
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  };
});

vi.mock("@/components/blog/UserBlogList", () => ({
  UserBlogList: ({ onEdit }: { onEdit?: (item: unknown) => void }) => (
    <div>
      <p>Post list</p>
      {onEdit !== undefined && (
        <button type="button" onClick={() => onEdit({ body: { wp_post_id: 7 } })}>
          Edit post 7
        </button>
      )}
    </div>
  ),
}));

vi.mock("@/components/blog/BlogComposer", () => ({
  BlogComposer: ({ onSubmitSuccess }: { onSubmitSuccess?: () => void }) => (
    <button type="button" onClick={() => onSubmitSuccess?.()}>
      Publish
    </button>
  ),
}));

vi.mock("@/hooks/useBlogPost", () => ({
  useBlogPost: () => ({ data: undefined, isLoading: true, error: null }),
}));

const { BlogPanel } = await import("@/components/profile/panels/BlogPanel");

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

let client: QueryClient;
let pushSpy: MockInstance<History["pushState"]>;

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  window.history.replaceState(null, "", "/u/alice?tab=blog");
  const realPush = History.prototype.pushState;
  pushSpy = vi.spyOn(window.history, "pushState").mockImplementation(function (
    this: History,
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ) {
    realPush.call(window.history, data, unused, url);
    window.dispatchEvent(new Event(URL_EVENT));
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  pushSpy.mockRestore();
});

function renderPanel(viewer: { isOwner: boolean }) {
  return render(
    <QueryClientProvider client={client}>
      <BlogPanel
        handle="alice"
        isOwner={viewer.isOwner}
        isSignedIn={viewer.isOwner}
        viewerHandle={viewer.isOwner ? "alice" : null}
      />
    </QueryClientProvider>,
  );
}

function expectNoRouterNavigation() {
  expect(nav.push).not.toHaveBeenCalled();
  expect(nav.replace).not.toHaveBeenCalled();
  expect(nav.refresh).not.toHaveBeenCalled();
}

describe("BlogPanel sub-tabs move with the History API", () => {
  it("switches to Create and back to View with one push each, and no router navigation", () => {
    renderPanel({ isOwner: false });
    expect(screen.getByText("Post list")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "CREATE" }));
    expect(window.location.search).toBe("?tab=blog&blogsub=create");
    expect(screen.getByText("Sign in to write long-form posts on your own blog page.")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "VIEW" }));
    expect(window.location.search).toBe("?tab=blog");
    expect(screen.getByText("Post list")).toBeTruthy();

    expect(pushSpy).toHaveBeenCalledTimes(2);
    expectNoRouterNavigation();
  });

  it("adds a history entry, so Back returns to the previous sub-tab", async () => {
    renderPanel({ isOwner: false });
    const before = window.history.length;

    fireEvent.click(screen.getByRole("tab", { name: "CREATE" }));
    expect(window.history.length).toBe(before + 1);

    window.history.back();
    await waitFor(() => expect(window.location.search).toBe("?tab=blog"));
    await screen.findByText("Post list");
  });

  it("adds no history entry when the sub-tab already showing is pressed again", () => {
    renderPanel({ isOwner: false });
    const before = window.history.length;

    fireEvent.click(screen.getByRole("tab", { name: "VIEW" }));
    expect(pushSpy).not.toHaveBeenCalled();
    expect(window.history.length).toBe(before);

    // The real push runs once; history.length is not compared here, since an
    // earlier test that went Back leaves jsdom mid-stack, where a push
    // replaces the forward entry instead of growing the list.
    fireEvent.click(screen.getByRole("tab", { name: "CREATE" }));
    fireEvent.click(screen.getByRole("tab", { name: "CREATE" }));
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe("?tab=blog&blogsub=create");
    expectNoRouterNavigation();
  });

  it("moves to a blank form when CREATE is pressed while editing a post", () => {
    window.history.replaceState(null, "", "/u/alice?tab=blog&blogsub=create&edit=7");
    renderPanel({ isOwner: true });
    expect(screen.getByText("LOADING POST…")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "CREATE" }));
    expect(window.location.search).toBe("?tab=blog&blogsub=create");
    expect(screen.getByRole("button", { name: "Publish" })).toBeTruthy();
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expectNoRouterNavigation();
  });

  it("opens the edit form for a row with a push", () => {
    renderPanel({ isOwner: true });

    fireEvent.click(screen.getByRole("button", { name: "Edit post 7" }));
    expect(window.location.search).toBe("?tab=blog&blogsub=create&edit=7");
    expect(screen.getByText("LOADING POST…")).toBeTruthy();
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expectNoRouterNavigation();
  });

  it("returns to View after a publish without a router navigation of its own", () => {
    window.history.replaceState(null, "", "/u/alice?tab=blog&blogsub=create");
    renderPanel({ isOwner: true });

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(window.location.search).toBe("?tab=blog");
    expect(screen.getByText("Post list")).toBeTruthy();
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expectNoRouterNavigation();
  });
});
