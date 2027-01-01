/**
 * The Privacy settings say what a setting really does, and offer none that
 * does nothing. The switches that were taken away are never sent either.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getMyPrivacy: vi.fn(), updateMyPrivacy: vi.fn() }));
const prefsApi = vi.hoisted(() => ({ getProfilePrefs: vi.fn(), patchProfilePrefs: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/privacy-endpoints", () => api);
vi.mock("@/lib/api/profile-prefs-endpoints", () => prefsApi);

import { PrivacySettingsForm } from "@/components/settings/PrivacySettingsForm";
import { ProfilePrefsSection } from "@/components/settings/profile/ProfilePrefsSection";

const PREFS = {
  profile_visibility: "public",
  post_visibility: "members",
  hide_birthday_year: true,
  hide_online: true,
  hide_from_search: false,
  default_post_audience: "public",
};

beforeEach(() => {
  api.getMyPrivacy.mockResolvedValue({
    watching_hidden: false, reviews_hidden: false, disputes_hidden: false, delegations_hidden: true,
    follower_count_hidden: false, real_name_hidden: false, email_hidden: true, discovery_optout: false,
  });
  prefsApi.getProfilePrefs.mockReset().mockResolvedValue(PREFS);
  prefsApi.patchProfilePrefs.mockReset().mockImplementation(async (body: object) => ({ ...PREFS, ...body }));
});
afterEach(cleanup);

const show = (what: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {what}
    </QueryClientProvider>,
  );

describe("what a profile hides", () => {
  it("has the five switches that work, and a plain line about the email address", async () => {
    const { container } = show(<PrivacySettingsForm />);
    await screen.findByRole("switch", { name: "Hide my reviews" });
    expect(screen.getAllByRole("switch").map((s) => s.getAttribute("aria-label"))).toEqual([
      "Hide my watchlist",
      "Hide my reviews",
      "Hide my disputes",
      "Hide my watcher count",
      "Hide my real name",
    ]);
    expect(container).toHaveTextContent("Other members never see your email address. BCC staff can.");
    expect(container).toHaveTextContent("Others can't open the two watch lists on your profile.");
    expect(container).toHaveTextContent("They stay public on the pages you reviewed, with your name");
    expect(container).toHaveTextContent("A page with an open dispute still says it's under review.");
    expect(container).toHaveTextContent(
      "Others see 0 watchers on your profile and card. Pages you own show no number. The names stay listed. “Hide my watchlist” takes them off your profile, but not off your pages.",
    );
    expect(container).toHaveTextContent("BCC administrators can still see your name.");
  });
});

describe("Edit About shows the same switches", () => {
  const PREFS_KEY = ["bcc", "me", "profile-prefs"];
  async function press(name: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(PREFS_KEY, PREFS);
    render(
      <QueryClientProvider client={client}>
        {/* The two share a page, and this one reads the same settings. */}
        <ProfilePrefsSection />
        <PrivacySettingsForm />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("switch", { name }));
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(api.updateMyPrivacy).toHaveBeenCalled();
    return client.getQueryState(PREFS_KEY)?.isInvalidated;
  }

  it.each(["Hide my reviews", "Hide my disputes"])("%s: it reads them again when opened next", async (name) => {
    api.updateMyPrivacy.mockReset().mockResolvedValue({});
    expect(await press(name)).toBe(true);
    expect(prefsApi.getProfilePrefs).not.toHaveBeenCalled();
  });

  it("also when it isn't known whether the change was saved", async () => {
    api.updateMyPrivacy.mockReset().mockRejectedValue(new Error("down"));
    expect(await press("Hide my reviews")).toBe(true);
  });

  it("a switch it doesn't have costs no extra read", async () => {
    api.updateMyPrivacy.mockReset().mockResolvedValue({});
    expect(await press("Hide my watchlist")).toBe(false);
  });
});

describe("who can see and post", () => {
  it("has no switch for an online dot or a birthday, and leaves the stored values alone", async () => {
    const { container } = show(<ProfilePrefsSection />);
    await screen.findByText("WHO CAN SEE MY PROFILE");
    expect(container).not.toHaveTextContent(/online|birthday/i);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    await waitFor(() => expect(prefsApi.patchProfilePrefs).toHaveBeenCalledWith({ hide_from_search: true }));
  });

  it("says that posts on other profiles are still to come, and that staff can see an Only me post", async () => {
    show(<ProfilePrefsSection />);
    const post = await screen.findByRole("radiogroup", { name: "WHO CAN POST ON MY PROFILE" });
    expect(post.parentElement).toHaveTextContent(
      "This starts to work when members can post on each other's profiles.",
    );
    expect(post).toHaveTextContent("Any signed-in member who can open your profile.");
    expect(screen.getByRole("radiogroup", { name: "DEFAULT AUDIENCE FOR MY POSTS" })).toHaveTextContent(
      "Only you. BCC staff can still see it for moderation.",
    );
    expect(document.body).not.toHaveTextContent(/nobody else sees them/);
  });

  it("doesn't say so any more once the section is there", async () => {
    show(<ProfilePrefsSection profilePostsOn />);
    const post = await screen.findByRole("radiogroup", { name: "WHO CAN POST ON MY PROFILE" });
    expect(post.parentElement).not.toHaveTextContent(/starts to work/);
    expect(post).toHaveTextContent("Any signed-in member who can open your profile.");
  });

  it("has the posts on profiles read again after a change", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const list = ["users", "profile-posts", "dana", null];
    client.setQueryData(list, { pages: [], pageParams: [] });
    render(
      <QueryClientProvider client={client}>
        <ProfilePrefsSection />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    await waitFor(() => expect(client.getQueryState(list)?.isInvalidated).toBe(true));
  });

  it("says what the profile setting covers, and that the default is for new posts only", async () => {
    const { container } = show(<ProfilePrefsSection />);
    const audience = await screen.findByRole("radiogroup", { name: "DEFAULT AUDIENCE FOR MY POSTS" });
    expect(audience.parentElement).toHaveTextContent(
      "Who sees new posts on your profile. Until you choose, it follows your profile. Older posts don't change.",
    );
    expect(audience).toHaveTextContent("if your profile is public too.");
    expect(audience).toHaveTextContent("if your profile is open to them too.");
    expect(container).toHaveTextContent("This also covers the posts on your profile, old ones too.");
    expect(container).not.toHaveTextContent(/picker|sticky|reach/);
  });
});
