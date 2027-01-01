/**
 * A link to the member's own page while it is already open.
 *
 * The page stays mounted, so the tabs have to follow the address: "My
 * profile" in the menu is `/u/dana` without a tab and means Activity. A
 * half-filled form is never closed by it; the same question comes up as for
 * a click on a tab.
 *
 * `useSearchParams` here follows the real address, including
 * `history.replaceState`, as Next's does; `late` makes it come a moment
 * later than the click, as Next's also does.
 */

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const reg = vi.hoisted(() => ({
  use: null as null | ((o: { id: string; label: string; isDirty: boolean; isSaving: boolean }) => void),
  dirty: false,
  saving: false,
}));
const saved = vi.hoisted(() => ({ refresh: vi.fn(), again: null as null | (() => void) }));
const address = vi.hoisted(() => ({ listeners: new Set<() => void>(), shown: "", late: false }));

vi.mock("next/navigation", async () => {
  const { useMemo, useSyncExternalStore } = await import("react");
  const router = { refresh: saved.refresh };
  return {
    useRouter: () => router,
    // The same object until the address changes, as Next's is.
    useSearchParams: () => {
      const shown = useSyncExternalStore(
        (cb) => {
          address.listeners.add(cb);
          return () => address.listeners.delete(cb);
        },
        () => address.shown,
      );
      return useMemo(() => new URLSearchParams(shown), [shown]);
    },
  };
});
vi.mock("next/dynamic", () => ({
  default: () => {
    const P = ({ post, profilePostsOn }: { post?: number | null; profilePostsOn?: boolean }) => {
      reg.use?.({ id: "lazy-form", label: "Lazy form", isDirty: reg.dirty, isSaving: reg.saving });
      // Of the lazy panels only "Posts from others" is given a post. The one
      // it was opened with: another post has to be another panel.
      const [openedWith] = useState(post);
      return <div data-testid="lazy-panel">{openedWith !== undefined && <p data-testid="panel-posts">{String(openedWith)}</p>}{profilePostsOn !== undefined && <p data-testid="panel-posts-on">{String(profilePostsOn)}</p>}</div>;
    };
    P.displayName = "LazyPanel";
    return P;
  },
}));

function stub(id: string) {
  const S = () => <div data-testid={id} />;
  S.displayName = id;
  return S;
}
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({ CardReviewsPanel: stub("panel-reviews") }));
vi.mock("./panels/AboutPanel", () => ({ AboutPanel: stub("panel-about") }));
vi.mock("./panels/ActivityPanel", () => ({ ActivityPanel: stub("panel-activity") }));
vi.mock("./panels/BackingPanel", () => ({ BackingPanel: stub("panel-backing") }));
vi.mock("./panels/DisputesPanel", () => ({ DisputesPanel: stub("panel-disputes") }));
vi.mock("./panels/GroupsPanel", () => ({ GroupsPanel: stub("panel-groups") }));
vi.mock("./panels/PhotosPanel", () => ({ PhotosPanel: stub("panel-photos") }));
vi.mock("./panels/ReviewsPanel", () => ({ ReviewsPanel: stub("panel-written") }));
vi.mock("./panels/SetupPanel", () => ({ SetupPanel: stub("panel-setup") }));
vi.mock("./panels/WatchingPanel", () => ({ WatchingPanel: stub("panel-watching") }));
vi.mock("./panels/ProfileEditPanel", () => ({
  ProfileEditPanel: () => {
    reg.use?.({ id: "details-form", label: "Details", isDirty: reg.dirty, isSaving: reg.saving });
    saved.again = useProfilePageRefresh();
    return <div data-testid="panel-profile" />;
  },
}));

const { useDirtyRegistration } = await import("@/hooks/useDirtyRegistration");
reg.use = useDirtyRegistration;

const { useProfilePageRefresh } = await import("@/components/profile/profile-page-refresh");
const { ProfileTabs } = await import("@/components/profile/ProfileTabs");

const PROFILE = { handle: "dana", display_name: "Dana", user_id: 42, bio: "" } as never;

const page = (isOwner: boolean, profile = PROFILE) => (
  <ProfileTabs
    handle="dana" displayName="Dana" isOwner={isOwner} targetUserId={42}
    reputationScore={50} profile={profile} reliability={undefined}
    isSignedIn viewerHandle={isOwner ? "dana" : "someone-else"}
  />
);

const realReplace = window.history.replaceState.bind(window.history);
const realPush = window.history.pushState.bind(window.history);
const announce = () => {
  address.shown = window.location.search;
  address.listeners.forEach((cb) => cb());
};
const moved = () => { if (!address.late) announce(); };

/** Follow a link inside the site: the address changes, the page stays. */
const follow = (href: string) => act(() => { window.history.pushState(null, "", href); });

function open(href: string, isOwner = true, profile = PROFILE) {
  realReplace(null, "", href);
  announce();
  return render(page(isOwner, profile));
}

const groupTab = (label: string) =>
  within(screen.getByRole("tablist", { name: "Member sections" }))
    .getAllByRole("tab")
    .find((t) => (t.firstChild?.textContent ?? "").trim() === label)!;
const dialog = () => screen.queryByRole("dialog");
const press = (name: RegExp) =>
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
const tabInAddress = () => new URLSearchParams(window.location.search).get("tab");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = () => {};
  window.history.replaceState = (...a) => { realReplace(...a); moved(); };
  window.history.pushState = (...a) => { realPush(...a); moved(); };
});
afterAll(() => {
  window.history.replaceState = realReplace;
  window.history.pushState = realPush;
});
beforeEach(() => {
  reg.dirty = false;
  reg.saving = false;
  address.late = false;
  saved.refresh.mockClear();
});
afterEach(cleanup);

describe("a save in the Profile tab reads the page again", () => {
  const newProfile = { handle: "dana", display_name: "New", user_id: 42, bio: "" } as never;
  const save = () => act(() => saved.again?.());

  it("and a click on a tab before the answer asks for it once more", () => {
    open("/u/dana?tab=profile");
    save();
    expect(saved.refresh).toHaveBeenCalledTimes(1);
    fireEvent.click(groupTab("Network"));
    expect(saved.refresh).toHaveBeenCalledTimes(2);
  });

  it("and once the new profile is there, clicks ask for nothing", () => {
    const view = open("/u/dana?tab=profile");
    save();
    view.rerender(page(true, newProfile));
    fireEvent.click(groupTab("Network"));
    fireEvent.click(groupTab("About"));
    expect(saved.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("a link to the page that is already open", () => {
  it("without a tab opens Activity", () => {
    open("/u/dana?tab=profile");
    expect(screen.getByTestId("panel-profile")).toBeInTheDocument();
    follow("/u/dana");
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
    expect(screen.queryByTestId("panel-profile")).toBeNull();
    expect(dialog()).toBeNull();
  });

  it("without a tab leaves the address as the link wrote it", () => {
    open("/u/dana?tab=profile");
    follow("/u/dana");
    expect(window.location.search).toBe("");
  });

  it("with an unknown tab opens Activity, as a first visit does", () => {
    open("/u/dana?tab=watching");
    follow("/u/dana?tab=nonsense");
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
  });

  it("works again and again, also after clicks on the tabs", () => {
    open("/u/dana");
    for (let i = 0; i < 2; i++) {
      fireEvent.click(groupTab("Network"));
      expect(screen.getByTestId("panel-backing")).toBeInTheDocument();
      follow("/u/dana");
      expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
      follow("/u/dana?tab=profile");
      expect(screen.getByTestId("panel-profile")).toBeInTheDocument();
    }
  });

  it("is followed after a click on the tab that was already open", () => {
    open("/u/dana?tab=watching");
    fireEvent.click(
      screen.getAllByRole("tab").find((t) => t.id === "profile-leaf-tab-watching")!,
    );
    follow("/u/dana?tab=disputes");
    expect(screen.getByTestId("panel-disputes")).toBeInTheDocument();
  });

  it("a click is not undone while the address is still on its way", () => {
    address.late = true;
    open("/u/dana?tab=profile");
    fireEvent.click(groupTab("Network"));
    expect(screen.getByTestId("panel-backing")).toBeInTheDocument();
    act(announce);
    expect(screen.getByTestId("panel-backing")).toBeInTheDocument();
    expect(tabInAddress()).toBe("backing");
  });

  it("two quick clicks end on the second tab", () => {
    address.late = true;
    open("/u/dana");
    fireEvent.click(groupTab("Network"));
    fireEvent.click(groupTab("About"));
    act(announce);
    expect(screen.getByTestId("panel-about")).toBeInTheDocument();
    expect(tabInAddress()).toBe("about");
  });

  it("an older click that arrives late does not overwrite the newer one", () => {
    address.late = true;
    open("/u/dana");
    fireEvent.click(groupTab("Network"));
    // Next shows the first click's address after the second click was made.
    const arrive = (query: string) => act(() => {
      address.shown = query;
      address.listeners.forEach((cb) => cb());
    });
    fireEvent.click(groupTab("About"));
    arrive("?tab=backing");
    expect(tabInAddress()).toBe("about");
    arrive("?tab=about");
    expect(screen.getByTestId("panel-about")).toBeInTheDocument();
    expect(tabInAddress()).toBe("about");
  });

  it("a click always writes the address, also when it seems to be there already", () => {
    open("/u/dana?tab=watching");
    const write = vi.spyOn(window.history, "replaceState");
    fireEvent.click(
      screen.getAllByRole("tab").find((t) => t.id === "profile-leaf-tab-watching")!,
    );
    expect(write).toHaveBeenCalledTimes(1);
    write.mockRestore();
  });

  it("a click changes only the tab in the address and keeps the rest", () => {
    open("/u/dana?tab=blog&blogsub=create");
    fireEvent.click(groupTab("Network"));
    expect(window.location.search).toBe("?tab=backing&blogsub=create");
  });

  it("a visitor asking for an owner's tab stays on Activity", () => {
    open("/u/dana?tab=watching", false);
    follow("/u/dana?tab=account");
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
    expect(screen.queryByTestId("lazy-panel")).toBeNull();
    follow("/u/dana?tab=watching");
    expect(screen.getByTestId("panel-watching")).toBeInTheDocument();
  });
});

describe("posts from others", () => {
  const WITH_POSTS = { ...(PROFILE as object), shows_profile_posts: true } as never;
  const BELL = "/u/dana?tab=activity&profile_post=4812";
  const leaf = (name: string) => screen.queryAllByRole("tab").find((t) => t.id === `profile-leaf-tab-${name}`);
  const shownPost = () => screen.queryByTestId("panel-posts")?.textContent ?? null;

  it.each([["says nothing about it", PROFILE], ["says no", { ...(PROFILE as object), shows_profile_posts: false } as never]])(
    "aren't there while the server %s, not even by their address",
    (_what, profile) => {
      open("/u/dana?tab=posts-from-others", false, profile);
      expect(leaf("posts-from-others")).toBeUndefined();
      expect(shownPost()).toBeNull();
      expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
      follow(BELL);
      expect(shownPost()).toBeNull();
      expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
    },
  );

  it.each([true, false])("have their own tab beside Activity (owner: %s)", (isOwner) => {
    open("/u/dana", isOwner, WITH_POSTS);
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
    expect(leaf("posts-from-others")).toHaveTextContent(/^posts from others$/i);
    fireEvent.click(leaf("posts-from-others")!);
    expect(shownPost()).toBe("null");
    expect(window.location.search).toBe("?tab=posts-from-others");
  });

  it.each(["privacy", "notifications"])("the %s settings are told whether they are there", (tab) => {
    open(`/u/dana?tab=${tab}`, true, WITH_POSTS);
    expect(screen.getByTestId("panel-posts-on")).toHaveTextContent("true");
    cleanup();
    open(`/u/dana?tab=${tab}`);
    expect(screen.getByTestId("panel-posts-on")).toHaveTextContent("false");
  });

  it("open from a bell with its post, and another bell opens another one", () => {
    open(BELL, true, WITH_POSTS);
    expect(shownPost()).toBe("4812");
    follow("/u/dana?tab=activity&profile_post=77");
    expect(shownPost()).toBe("77");
    expect(leaf("posts-from-others")).toHaveAttribute("aria-selected", "true");
  });

  it("let go of the bell's post with the first click on a tab", () => {
    open(BELL, true, WITH_POSTS);
    fireEvent.click(leaf("activity")!);
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
    expect(window.location.search).toBe("?tab=activity");
    fireEvent.click(leaf("posts-from-others")!);
    expect(shownPost()).toBe("null");
  });

  it.each(["0", "-4", "12x", "1e3", ""])("read %j as no post", (value) => {
    open(`/u/dana?tab=activity&profile_post=${value}`, true, WITH_POSTS);
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
    expect(shownPost()).toBeNull();
  });

  it("wait behind a form that isn't saved, and then still show the bell's post", () => {
    reg.dirty = true;
    open("/u/dana?tab=profile", true, WITH_POSTS);
    follow(BELL);
    expect(dialog()).not.toBeNull();
    expect(window.location.search).toBe("?tab=profile");
    press(/discard|leave|don.t save/i);
    expect(shownPost()).toBe("4812");
    expect(new URLSearchParams(window.location.search).get("profile_post")).toBe("4812");
  });
});

describe("with something not saved yet", () => {
  it.each([["no tab", "/u/dana"], ["another tab", "/u/dana?tab=watching"]])(
    "a link with %s asks first and keeps the form",
    (_name, href) => {
      reg.dirty = true;
      open("/u/dana?tab=profile");
      follow(href);
      expect(dialog()).not.toBeNull();
      expect(screen.getByTestId("panel-profile")).toBeInTheDocument();
      // The address says what is on the screen, or a reload would open
      // something else.
      expect(tabInAddress()).toBe("profile");
    },
  );

  it("keep editing: the form stays, and the question does not come back by itself", () => {
    reg.dirty = true;
    open("/u/dana?tab=profile");
    follow("/u/dana");
    press(/stay|cancel|keep/i);
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("panel-profile")).toBeInTheDocument();
    // The form changes state: still no question.
    reg.dirty = false;
    act(() => { window.history.replaceState(null, "", "/u/dana?tab=profile&x=1"); });
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("panel-profile")).toBeInTheDocument();
  });

  it("keep editing, then the same link again: it asks again", () => {
    reg.dirty = true;
    open("/u/dana?tab=profile");
    follow("/u/dana");
    press(/stay|cancel|keep/i);
    follow("/u/dana");
    expect(dialog()).not.toBeNull();
  });

  it("discard: goes where the link pointed, once", () => {
    reg.dirty = true;
    open("/u/dana?tab=profile");
    follow("/u/dana?tab=watching");
    press(/discard|leave|don.t save/i);
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("panel-watching")).toBeInTheDocument();
    expect(tabInAddress()).toBe("watching");
  });

  it("a save in progress: waits, then goes", () => {
    reg.saving = true;
    const view = open("/u/dana?tab=profile");
    follow("/u/dana");
    expect(dialog()).not.toBeNull();
    expect(screen.getByTestId("panel-profile")).toBeInTheDocument();
    expect(tabInAddress()).toBe("profile");
    reg.saving = false;
    view.rerender(page(true));
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("panel-activity")).toBeInTheDocument();
  });
});
