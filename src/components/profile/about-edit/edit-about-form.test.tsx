/**
 * EditAboutForm — staged edits, one diffed save.
 *
 *   - SAVE CHANGES is disabled until a staged value differs from the server
 *   - Save PATCHes only the fields that changed (prefs and bio separately)
 *   - Cancel drops the staged buffer
 *   - each card's pill is bound to its own pref; absent pref = shown
 *   - HALLS has no pill (no switch hides Halls); show_groups_on_profile is on
 *     GROUPS, and both say Halls stay (support agent 1 on #295)
 *   - unsaved edits are still there after looking at another page
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type MemberHall, type MemberProfile } from "@/lib/api/types";
import { __resetSessionBoundaryForTests, purgeViewerState, setSessionUnknown } from "@/lib/auth/session-boundary";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));

const api = vi.hoisted(() => ({
  getProfilePrefs: vi.fn(),
  patchProfilePrefs: vi.fn(),
  patchProfile: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/profile-prefs-endpoints", () => ({
  getProfilePrefs: () => api.getProfilePrefs(),
  patchProfilePrefs: (body: unknown) => api.patchProfilePrefs(body),
}));
vi.mock("@/lib/api/profile-endpoints", () => ({
  patchProfile: (body: unknown) => api.patchProfile(body),
  uploadAvatar: vi.fn(),
  deleteAvatar: vi.fn(),
  uploadCover: vi.fn(),
  deleteCover: vi.fn(),
  patchCoverPosition: vi.fn(),
}));
const viewer = vi.hoisted(() => ({ scope: "7" as string | null }));
vi.mock("@/hooks/useViewerScope", () => ({ useViewerScope: () => viewer.scope }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh }),
  useSearchParams: () => null,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const { EditAboutForm } = await import("./EditAboutForm");

const BASE_PREFS = {
  profile_visibility: "public",
  post_visibility: "members",
  hide_birthday_year: false,
  hide_online: false,
  hide_from_search: false,
  default_post_audience: "public",
};

const VERIFICATIONS: MemberProfile["verifications"] = {
  x_verified: true,
  x_username: "alice_x",
  github_verified: false,
  github_username: null,
  wallets_verified: 1,
  profile_completeness: 80,
} as MemberProfile["verifications"];

const HALLS = [
  { id: 1, slug: "builders", name: "Builders Hall", type: "hall", role_label: "Moderator" },
] as unknown as MemberHall[];
const GROUPS = [
  { id: 2, slug: "holders", name: "Holders", type: "nft", role_label: null },
] as unknown as MemberHall[];

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  viewer.scope = "7";
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  api.patchProfilePrefs.mockImplementation(async (body: Record<string, unknown>) => ({
    ...BASE_PREFS,
    ...body,
  }));
  api.patchProfile.mockImplementation(async (body: { bio: string }) => ({ bio: body.bio.trim() }));
});
afterEach(() => {
  cleanup();
  client.clear();
});

function renderForm(prefs: object = BASE_PREFS, groupsTyped = true, bio = "Original bio") {
  api.getProfilePrefs.mockResolvedValue(prefs);
  return render(
    <QueryClientProvider client={client}>
      <EditAboutForm
        handle="alice"
        bio={bio}
        verifications={VERIFICATIONS}
        halls={HALLS}
        groups={GROUPS}
        groupsTyped={groupsTyped}
        blogTotal={3}
        reviewTotal={4}
      />
    </QueryClientProvider>,
  );
}

function pill(container: HTMLElement, section: string) {
  return within(container).getByRole("switch", { name: `Show on profile: ${section}` });
}

async function loaded(container: HTMLElement) {
  await waitFor(() => expect(pill(container, "Your bio")).not.toBeDisabled());
}

const saveButton = (c: HTMLElement) => within(c).getByRole("button", { name: "Save changes" });
const cancelButton = (c: HTMLElement) => within(c).getByRole("button", { name: "Cancel" });

describe("EditAboutForm", () => {
  it("absent prefs read as shown; a stored false reads as hidden", async () => {
    const { container } = renderForm({ ...BASE_PREFS, show_blogs_on_profile: false });
    await loaded(container);
    for (const section of ["Your bio", "Verifications", "Operator / Projects", "Pages you run", "reviews you wrote"]) {
      expect(pill(container, section)).toHaveAttribute("aria-checked", "true");
    }
    expect(pill(container, "Articles")).toHaveAttribute("aria-checked", "false");
  });

  it("the Articles switch says where the articles stop showing, and what a link still opens", async () => {
    const { container } = renderForm();
    await loaded(container);
    const card = within(container).getByTestId("edit-card-blogs");
    expect(card).toHaveTextContent(
      "When this is off, your articles don't appear on your profile, on the Articles page or in Google. Someone with a link sees only the title and the summary.",
    );
    expect(card).toHaveTextContent("Write an article");
    expect(card.textContent).not.toMatch(/blog/i);
  });

  it("Save stays disabled until something changes, and again once it is changed back", async () => {
    const { container } = renderForm();
    await loaded(container);
    expect(saveButton(container)).toBeDisabled();

    fireEvent.click(pill(container, "Operator / Projects"));
    expect(saveButton(container)).toBeEnabled();

    fireEvent.click(pill(container, "Operator / Projects"));
    expect(saveButton(container)).toBeDisabled();
  });

  it("saves ONLY the changed prefs, each to its own field, and leaves the bio alone", async () => {
    const { container } = renderForm();
    await loaded(container);

    fireEvent.click(pill(container, "Operator / Projects"));
    fireEvent.click(pill(container, "Your bio"));
    fireEvent.click(pill(container, "reviews you wrote"));
    fireEvent.click(saveButton(container));

    await waitFor(() => expect(api.patchProfilePrefs).toHaveBeenCalledTimes(1));
    // Groups → the existing v1.127 switch; YOUR BIO → the About section's
    // single switch (DETAILS would share it); Reviews → the §K2 inverse.
    expect(api.patchProfilePrefs).toHaveBeenCalledWith({
      show_groups_on_profile: false,
      show_about_on_profile: false,
      show_reviews_on_profile: false,
    });
    expect(api.patchProfile).not.toHaveBeenCalled();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await waitFor(() => expect(saveButton(container)).toBeDisabled());
    expect(pill(container, "Operator / Projects")).toHaveAttribute("aria-checked", "false");
  });

  it("a bio-only edit PATCHes the bio and never the prefs", async () => {
    const { container } = renderForm();
    await loaded(container);

    const textarea = within(container).getByLabelText("Your bio");
    fireEvent.change(textarea, { target: { value: "  New bio  " } });
    fireEvent.click(saveButton(container));

    await waitFor(() => expect(api.patchProfile).toHaveBeenCalledWith({ bio: "  New bio  " }));
    expect(api.patchProfilePrefs).not.toHaveBeenCalled();
    // The server's sanitised copy becomes the new baseline.
    await waitFor(() => expect(textarea).toHaveValue("New bio"));
    expect(saveButton(container)).toBeDisabled();
  });

  it("Cancel drops every staged edit", async () => {
    const { container } = renderForm();
    await loaded(container);

    fireEvent.click(pill(container, "Verifications"));
    const textarea = within(container).getByLabelText("Your bio");
    fireEvent.change(textarea, { target: { value: "Draft" } });
    expect(saveButton(container)).toBeEnabled();

    fireEvent.click(cancelButton(container));
    expect(textarea).toHaveValue("Original bio");
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "true");
    expect(saveButton(container)).toBeDisabled();
    expect(api.patchProfilePrefs).not.toHaveBeenCalled();
    expect(api.patchProfile).not.toHaveBeenCalled();
  });

  it("pills stay disabled until the prefs have loaded", () => {
    api.getProfilePrefs.mockReturnValue(new Promise(() => {}));
    const { container } = render(
      <QueryClientProvider client={client}>
        <EditAboutForm
          handle="alice"
          bio=""
          verifications={VERIFICATIONS}
          halls={[]}
          groups={[]}
          groupsTyped
          blogTotal={0}
          reviewTotal={undefined}
        />
      </QueryClientProvider>,
    );
    expect(pill(container, "Operator / Projects")).toBeDisabled();
  });

  it("never shows a wallet address; reconnect links go to account settings", async () => {
    const { container } = renderForm();
    await loaded(container);
    const card = within(container).getByTestId("edit-card-verifications");
    expect(card.textContent).toContain("Your wallet address is never shown.");
    expect(card.textContent).not.toMatch(/0x/);
    const links = within(card).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Reconnect", "Re-verify"]);
    for (const link of links) expect(link).toHaveAttribute("href", "/u/me?tab=account");
  });

  // No claim or return parameters: nothing reads them (the review agent on #295).
  it("the add links are plain navigation; Halls show role labels verbatim", async () => {
    const { container } = renderForm();
    await loaded(container);
    const operator = within(container).getByTestId("edit-card-operator");
    // The validators directory is /explore (Structure A; /validators only forwards there).
    expect(within(operator).getByRole("link", { name: "+ Add a validator" })).toHaveAttribute("href", "/explore/validators");
    const groupsCard = within(container).getByTestId("edit-card-groups");
    expect(within(groupsCard).getByRole("link", { name: "+ Add a community" })).toHaveAttribute("href", "/communities");
    const halls = within(container).getByTestId("edit-card-halls");
    expect(within(halls).getByTestId("membership-role").textContent).toBe("Moderator");
    expect(halls.textContent).toContain("Roles are set by each Hall.");
  });

  // show_groups_on_profile keeps every Hall on the profile (contract v1.127),
  // so Halls get no pill, and the switch's card says Halls stay.
  it("Halls have no switch and say they always show; the groups switch says Halls stay", async () => {
    const { container } = renderForm();
    await loaded(container);
    const halls = within(container).getByTestId("edit-card-halls");
    expect(within(halls).queryByRole("switch")).toBeNull();
    expect(halls.textContent).toContain("Your Halls always show on your profile.");
    const groups = within(container).getByTestId("edit-card-groups");
    expect(within(groups).getByRole("switch", { name: "Show on profile: Operator / Projects" })).toBeInTheDocument();
    expect(groups.textContent).toContain("Holders");
    expect(groups.textContent).toContain(
      "Your Halls stay on your profile either way. This includes delegator communities. You still appear in each community's own member list.",
    );
  });

  // The groups card carries the About groups card's title: "Operator /
  // Projects" with a "Groups · N" line on a typed backend, "Groups" on an
  // untyped one (AboutGroupsCard). The operator switch hides no About card,
  // so its card is named for what it hides (the review agent on #295).
  it("the groups card takes the About card's title; the operator card says what it hides", async () => {
    const typed = renderForm();
    await loaded(typed.container);
    const groups = within(typed.container).getByTestId("edit-card-groups");
    expect(within(groups).getByRole("heading", { level: 2 }).textContent).toBe("Operator / Projects");
    expect(within(groups).getByRole("heading", { level: 3 }).textContent).toBe("Communities · 1");
    const operator = within(typed.container).getByTestId("edit-card-operator");
    expect(within(operator).getByRole("heading", { level: 2 }).textContent).toBe("Pages you run");
    // The project owner's words.
    expect(within(operator).getByText(/^This switch covers/).textContent).toBe(
      "This switch covers the badges on your member card that count the pages you run: validators, projects, NFT collections and DAOs. When it's off, you also don't show up when someone filters members by those pages. If you run a validator page, people who message it still see your @name.",
    );
    typed.unmount();

    const untyped = renderForm(BASE_PREFS, false);
    await loaded(untyped.container);
    const plain = within(untyped.container).getByTestId("edit-card-groups");
    expect(within(plain).getByRole("heading", { level: 2 }).textContent).toBe("Communities · 1");
    expect(within(plain).getByRole("switch", { name: "Show on profile: Communities" })).toBeInTheDocument();
  });

  // The count we have is reviews RECEIVED; the card's switch covers reviews
  // WRITTEN, so no count sits beside it, and the link names what it counts.
  it("Reviews: no count beside the written-reviews switch; the link counts reviews about you", async () => {
    const { container } = renderForm();
    await loaded(container);
    const reviews = within(container).getByTestId("edit-card-reviews");
    expect(within(reviews).getByRole("heading", { level: 2 }).textContent).toBe("Reviews");
    expect(within(reviews).getByRole("link", { name: /See all 4 reviews about you/ })).toBeInTheDocument();
  });
});

describe("leaving with unsaved edits", () => {
  const BACK = "Your unsaved changes are back. Press Save changes to keep them.";
  const bio = (c: HTMLElement) => within(c).getByLabelText("Your bio");
  const type = (c: HTMLElement, value: string) => fireEvent.change(bio(c), { target: { value } });

  /** Edits the bio and one switch, then goes to another page. */
  async function editAndLeave() {
    const first = renderForm();
    await loaded(first.container);
    type(first.container, "Half a sentence");
    fireEvent.click(pill(first.container, "Verifications"));
    expect(first.container).not.toHaveTextContent(BACK);
    first.unmount();
  }
  async function comeBack() {
    const { container, unmount } = renderForm();
    await loaded(container);
    return { container, unmount };
  }

  it("brings the edits back, says so, and saves them", async () => {
    await editAndLeave();
    const { container } = await comeBack();
    expect(bio(container)).toHaveValue("Half a sentence");
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "false");
    const line = within(container).getByText(BACK);
    expect(line.closest('[role="status"]')).not.toBeNull();
    // In the bar that stays on the screen, not at the top of the page.
    expect(line.closest(".fixed")).toContainElement(saveButton(container));

    fireEvent.click(saveButton(container));
    await waitFor(() => expect(api.patchProfile).toHaveBeenCalledWith({ bio: "Half a sentence" }));
    expect(api.patchProfilePrefs).toHaveBeenCalledWith({ show_verifications_on_profile: false });
    await waitFor(() => expect(container).not.toHaveTextContent(BACK));
    expect(window.sessionStorage).toHaveLength(0);
    // Editing on after the save is a new edit, not one that came back.
    await waitFor(() => expect(bio(container)).toBeEnabled());
    type(container, "Something new");
    expect(container).not.toHaveTextContent(BACK);
  });

  it("Cancel drops them for good", async () => {
    await editAndLeave();
    const again = await comeBack();
    fireEvent.click(cancelButton(again.container));
    expect(again.container).not.toHaveTextContent(BACK);
    type(again.container, "A fresh start");
    expect(again.container).not.toHaveTextContent(BACK);
    fireEvent.click(cancelButton(again.container));
    again.unmount();
    const { container } = await comeBack();
    expect(bio(container)).toHaveValue("Original bio");
    expect(container).not.toHaveTextContent(BACK);
  });

  it("says nothing when the edits no longer change anything", async () => {
    await editAndLeave();
    const again = await comeBack();
    type(again.container, "Original bio");
    fireEvent.click(pill(again.container, "Verifications"));
    expect(again.container).not.toHaveTextContent(BACK);
  });

  /** Comes back after the settings, or the bio, were changed on another page. */
  async function comeBackTo(prefs: Record<string, unknown>, bioNow?: string) {
    client.clear();
    const { container, unmount } = renderForm(prefs, true, bioNow);
    await loaded(container);
    return { container, unmount };
  }

  it("a switch that was put back is no edit, also when the setting changes elsewhere", async () => {
    const first = renderForm();
    await loaded(first.container);
    fireEvent.click(pill(first.container, "reviews you wrote"));
    fireEvent.click(pill(first.container, "reviews you wrote"));
    expect(window.sessionStorage).toHaveLength(0);
    first.unmount();
    const { container } = await comeBackTo({ ...BASE_PREFS, show_reviews_on_profile: false });
    expect(pill(container, "reviews you wrote")).toHaveAttribute("aria-checked", "false");
    expect(container).not.toHaveTextContent(BACK);
    expect(saveButton(container)).toBeDisabled();
    // Saving something else leaves it hidden.
    type(container, "A new bio");
    fireEvent.click(saveButton(container));
    await waitFor(() => expect(api.patchProfile).toHaveBeenCalledWith({ bio: "A new bio" }));
    expect(api.patchProfilePrefs).not.toHaveBeenCalled();
  });

  it("a bio that was put back is no edit, also when the bio changes elsewhere", async () => {
    const first = renderForm();
    await loaded(first.container);
    type(first.container, "Original bio!");
    type(first.container, "Original bio");
    expect(window.sessionStorage).toHaveLength(0);
    first.unmount();
    const { container } = await comeBackTo(BASE_PREFS, "Written elsewhere");
    expect(bio(container)).toHaveValue("Written elsewhere");
    expect(container).not.toHaveTextContent(BACK);
    expect(saveButton(container)).toBeDisabled();
  });

  it("putting one change back keeps the other", async () => {
    const first = renderForm();
    await loaded(first.container);
    type(first.container, "Half a sentence");
    fireEvent.click(pill(first.container, "Verifications"));
    fireEvent.click(pill(first.container, "Verifications"));
    first.unmount();
    const { container } = await comeBackTo({ ...BASE_PREFS, show_verifications_on_profile: false });
    expect(bio(container)).toHaveValue("Half a sentence");
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "false");
    expect(container).toHaveTextContent(BACK);
  });

  it("an edit that was made elsewhere in the meantime is forgotten", async () => {
    await editAndLeave();
    const again = await comeBackTo(
      { ...BASE_PREFS, show_verifications_on_profile: false },
      "Half a sentence",
    );
    expect(window.sessionStorage).toHaveLength(0);
    // A change made now is new, not one that came back.
    fireEvent.click(pill(again.container, "Articles"));
    expect(again.container).not.toHaveTextContent(BACK);
    fireEvent.click(pill(again.container, "Articles"));
    again.unmount();
    // And it doesn't return when the setting is changed again.
    const { container } = await comeBackTo(BASE_PREFS);
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "true");
    expect(bio(container)).toHaveValue("Original bio");
    expect(saveButton(container)).toBeDisabled();
  });

  it("compares with the settings as they are now, not with an old copy", async () => {
    await editAndLeave();
    await client.invalidateQueries({ refetchType: "none" });
    const again = renderForm({ ...BASE_PREFS, show_verifications_on_profile: false });
    await waitFor(() =>
      expect(window.sessionStorage.getItem("bcc.about.edits::7")).toBe(
        JSON.stringify({ overrides: {}, bioDraft: "Half a sentence" }),
      ),
    );
    again.unmount();
  });

  it("a switch turned on an old copy, while the settings are read again, is no edit afterwards", async () => {
    const hidden = { ...BASE_PREFS, show_reviews_on_profile: false };
    client.setQueryData(["bcc", "me", "profile-prefs"], hidden);
    await client.invalidateQueries({ refetchType: "none" });
    let answer: (v: object) => void = () => {};
    const first = renderForm(new Promise<object>((resolve) => (answer = resolve)));
    expect(pill(first.container, "reviews you wrote")).toHaveAttribute("aria-checked", "false");
    fireEvent.click(pill(first.container, "reviews you wrote"));
    expect(window.sessionStorage).toHaveLength(1);
    answer({ ...BASE_PREFS, show_reviews_on_profile: true });
    await waitFor(() => expect(window.sessionStorage).toHaveLength(0));
    expect(pill(first.container, "reviews you wrote")).toHaveAttribute("aria-checked", "true");
    first.unmount();

    // Hidden under Privacy, and then something else is saved here.
    const { container } = await comeBackTo(hidden);
    expect(pill(container, "reviews you wrote")).toHaveAttribute("aria-checked", "false");
    type(container, "A new bio");
    expect(container).not.toHaveTextContent(BACK);
    fireEvent.click(saveButton(container));
    await waitFor(() => expect(api.patchProfile).toHaveBeenCalledWith({ bio: "A new bio" }));
    expect(api.patchProfilePrefs).not.toHaveBeenCalled();
  });

  it("edits are compared after every read, not only the first", async () => {
    const { container } = renderForm();
    await loaded(container);
    fireEvent.click(pill(container, "Articles"));
    fireEvent.click(pill(container, "reviews you wrote"));
    // Hidden in another tab; this one reads again when the member returns to it.
    api.getProfilePrefs.mockResolvedValue({ ...BASE_PREFS, show_reviews_on_profile: false });
    await client.refetchQueries();
    await waitFor(() =>
      expect(window.sessionStorage.getItem("bcc.about.edits::7")).toBe(
        JSON.stringify({ overrides: { show_blogs_on_profile: false }, bioDraft: null }),
      ),
    );
  });

  it("an edit that came back is not dropped because an old copy says the same", async () => {
    await editAndLeave();
    client.setQueryData(["bcc", "me", "profile-prefs"], { ...BASE_PREFS, show_verifications_on_profile: false });
    await client.invalidateQueries({ refetchType: "none" });
    const { container } = renderForm();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "false");
    expect(window.sessionStorage.getItem("bcc.about.edits::7")).toContain("show_verifications_on_profile");
    expect(container).toHaveTextContent(BACK);
  });

  it("edits that come back late, after the settings and a first letter, are compared too", async () => {
    await editAndLeave();
    client.clear();
    // It isn't known yet who is signed in.
    viewer.scope = null;
    const { container } = renderForm({ ...BASE_PREFS, show_verifications_on_profile: false });
    await loaded(container);
    type(container, "H");
    viewer.scope = "7";
    type(container, "He");
    await waitFor(() => expect(bio(container)).toHaveValue("Half a sentence"));
    await waitFor(() =>
      expect(window.sessionStorage.getItem("bcc.about.edits::7")).toBe(
        JSON.stringify({ overrides: {}, bioDraft: "Half a sentence" }),
      ),
    );
  });

  it("a switch that still differs after such a read stays an edit", async () => {
    client.setQueryData(["bcc", "me", "profile-prefs"], BASE_PREFS);
    await client.invalidateQueries({ refetchType: "none" });
    let answer: (v: object) => void = () => {};
    const { container } = renderForm(new Promise<object>((resolve) => (answer = resolve)));
    fireEvent.click(pill(container, "reviews you wrote"));
    fireEvent.click(pill(container, "Articles"));
    answer({ ...BASE_PREFS, show_blogs_on_profile: false });
    await waitFor(() =>
      expect(window.sessionStorage.getItem("bcc.about.edits::7")).toBe(
        JSON.stringify({ overrides: { show_reviews_on_profile: false }, bioDraft: null }),
      ),
    );
    expect(saveButton(container)).toBeEnabled();
  });

  it("text typed before the settings have loaded doesn't drop a switch that came back", async () => {
    await editAndLeave();
    client.clear();
    api.getProfilePrefs.mockReturnValueOnce(new Promise(() => {}));
    const early = render(
      <QueryClientProvider client={client}>
        <EditAboutForm
          handle="alice"
          bio="Original bio"
          verifications={VERIFICATIONS}
          halls={[]}
          groups={[]}
          groupsTyped
          blogTotal={0}
          reviewTotal={undefined}
        />
      </QueryClientProvider>,
    );
    type(early.container, "A whole sentence");
    early.unmount();
    const { container } = await comeBackTo(BASE_PREFS);
    expect(bio(container)).toHaveValue("A whole sentence");
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "false");
  });

  it("keeps what the server refused, and only that", async () => {
    api.patchProfile.mockRejectedValue(new Error("down"));
    await editAndLeave();
    const again = await comeBack();
    fireEvent.click(saveButton(again.container));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    again.unmount();
    // As after a reload: the settings come from the server again.
    client.clear();
    const { container } = await comeBack();
    expect(bio(container)).toHaveValue("Half a sentence");
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "true");
  });

  it("the same when it is the switches that were refused", async () => {
    api.patchProfilePrefs.mockRejectedValue(new Error("down"));
    await editAndLeave();
    const again = await comeBack();
    fireEvent.click(saveButton(again.container));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    again.unmount();
    const { container } = await comeBack();
    expect(bio(container)).toHaveValue("Original bio");
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "false");
  });

  it("says nothing about Save while Save is still off", async () => {
    const first = renderForm();
    await loaded(first.container);
    fireEvent.click(pill(first.container, "Verifications"));
    first.unmount();
    client.clear();
    const { container } = renderForm();
    // The settings are still being read.
    expect(saveButton(container)).toBeDisabled();
    expect(container).not.toHaveTextContent(BACK);
    await waitFor(() => expect(container).toHaveTextContent(BACK));
    expect(saveButton(container)).toBeEnabled();
  });

  it("a refused save says why, in place of that line, and keeps the edits", async () => {
    await editAndLeave();
    const { container } = await comeBack();
    type(container, "Original bio");
    expect(container).toHaveTextContent(BACK);
    api.patchProfilePrefs.mockRejectedValue(new BccApiError("bcc_unauthorized", "For the log.", 401, null));
    fireEvent.click(saveButton(container));
    expect(await within(container).findByRole("alert")).toHaveTextContent("Couldn't save — Sign in first.");
    expect(container).not.toHaveTextContent(BACK);
    expect(pill(container, "Verifications")).toHaveAttribute("aria-checked", "false");
    expect(saveButton(container)).toBeEnabled();
  });

  it("a save that lands after leaving clears what it saved", async () => {
    let answer: (v: { bio: string }) => void = () => {};
    api.patchProfile.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const first = renderForm();
    await loaded(first.container);
    type(first.container, "Saved on the way out");
    fireEvent.click(saveButton(first.container));
    await waitFor(() => expect(api.patchProfile).toHaveBeenCalled());
    first.unmount();
    expect(window.sessionStorage).toHaveLength(1);
    answer({ bio: "Saved on the way out" });
    await waitFor(() => expect(window.sessionStorage).toHaveLength(0));
  });

  it("such a save doesn't drop what was written since", async () => {
    let answer: (v: { bio: string }) => void = () => {};
    api.patchProfile.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const first = renderForm();
    await loaded(first.container);
    type(first.container, "First version");
    fireEvent.click(saveButton(first.container));
    await waitFor(() => expect(api.patchProfile).toHaveBeenCalled());
    first.unmount();
    const { container } = await comeBack();
    type(container, "Second version");
    refresh.mockClear();
    answer({ bio: "First version" });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(window.sessionStorage.getItem("bcc.about.edits::7")).toContain("Second version");
  });

  it("never shows one member's edits to another, also when the account changes on the page", async () => {
    await editAndLeave();
    viewer.scope = "8";
    const other = await comeBack();
    expect(bio(other.container)).toHaveValue("Original bio");
    type(other.container, "Written by 8");
    viewer.scope = "9";
    fireEvent.click(pill(other.container, "Articles"));
    await waitFor(() => expect(bio(other.container)).toHaveValue("Original bio"));
  });

  it("closing the tab asks first, but not when the session has ended", async () => {
    const closingAsks = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    const { container } = await comeBack();
    expect(closingAsks()).toBe(false);
    type(container, "Half a sentence");
    expect(closingAsks()).toBe(true);
    // Only in doubt, the page is hidden but still holds the text.
    setSessionUnknown(true);
    expect(closingAsks()).toBe(true);
    // What a sign-out in another tab does just before it reloads this one.
    purgeViewerState();
    expect(closingAsks()).toBe(false);
    __resetSessionBoundaryForTests();
  });

  it.each([["while the viewer isn't known", null], ["for a visitor who is signed out", "anon"]])(
    "keeps nothing %s",
    async (_, scope) => {
      viewer.scope = scope;
      await editAndLeave();
      expect(window.sessionStorage).toHaveLength(0);
    },
  );

  it.each(["not json", "[]", '{"overrides":{"show_everything":false},"bioDraft":5}'])(
    "ignores a value it can't use: %s",
    async (value) => {
      window.sessionStorage.setItem("bcc.about.edits::7", value);
      const { container } = await comeBack();
      expect(bio(container)).toHaveValue("Original bio");
      expect(saveButton(container)).toBeDisabled();
      type(container, "Something new");
      expect(container).not.toHaveTextContent(BACK);
    },
  );
});
