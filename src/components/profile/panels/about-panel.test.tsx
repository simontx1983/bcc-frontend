/**
 * The profile's About tab: SHOW ON PROFILE gating (umbrella #290).
 *
 *   - a visitor gets no card whose `profile.sections` flag is false
 *   - `sections` absent (older backend) → every card renders
 *   - the halls flag (show_groups_on_profile) hides only the GROUPS card:
 *     no switch hides Halls (contract v1.127), so HALLS always renders,
 *     with no marker; and no operator gate on GROUPS (support agent 1, #295)
 *   - the owner gets every card, each with the HIDDEN marker slot bound to
 *     its own pref (the marker itself is covered in its own suite)
 *
 * The cards are stubbed to their test ids + the `aside` they receive.
 */

import { cleanup, render, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { MemberProfile, MemberProfileSections } from "@/lib/api/types";

/** Cards with nothing of their own to show. */
const nothingIn = new Set<string>();
function stub(testId: string) {
  return function Stub({ aside }: { aside?: ReactNode }) {
    if (nothingIn.has(testId)) return null;
    return <section data-testid={testId}>{aside}</section>;
  };
}
vi.mock("@/components/profile/about/AboutSections", () => ({
  AboutBioCard: stub("about-card-bio"),
  AboutVerificationsCard: stub("about-card-verifications"),
  AboutHallsCard: stub("about-card-halls"),
  AboutGroupsCard: stub("about-card-groups"),
}));
vi.mock("@/components/profile/about/AboutBlogsCard", () => ({
  AboutBlogsCard: stub("about-card-blogs"),
}));
vi.mock("@/components/profile/about/AboutReviewsCard", () => ({
  AboutReviewsCard: stub("about-card-reviews"),
}));
vi.mock("@/components/profile/about/HiddenFromProfileMarker", () => ({
  HiddenFromProfileMarker: ({ prefKeys }: { prefKeys: string[] }) => (
    <span data-testid="marker">{prefKeys.join(",")}</span>
  ),
}));

const { AboutPanel } = await import("./AboutPanel");

afterEach(() => {
  cleanup();
  nothingIn.clear();
});

const ALL = [
  "about-card-bio",
  "about-card-verifications",
  "about-card-halls",
  "about-card-groups",
  "about-card-blogs",
  "about-card-reviews",
];

function profile(sections?: Partial<MemberProfileSections>, typed = true) {
  return {
    id: 7,
    user_id: 7,
    handle: "alice",
    display_name: "Alice",
    bio: "hi",
    halls: [{ id: 1, slug: "g", name: "G", ...(typed ? { type: "project" } : {}) }],
    counts: { blog_posts_written: 2, reviews_received: 3 },
    ...(sections !== undefined
      ? {
          sections: {
            about: true,
            verifications: true,
            halls: true,
            operator: true,
            blogs: true,
            reviews: true,
            disputes: true,
            ...sections,
          },
        }
      : {}),
  };
}

const show = (member: ReturnType<typeof profile>, isOwner = false) =>
  render(<AboutPanel profile={member as unknown as MemberProfile} isOwner={isOwner} />);

function rendered(container: HTMLElement): string[] {
  return ALL.filter((id) => within(container).queryByTestId(id) !== null);
}

describe("the About tab: SHOW ON PROFILE", () => {
  it("absent sections → every card renders for a visitor", () => {
    const { container } = show(profile());
    expect(rendered(container)).toEqual(ALL);
    expect(within(container).queryByTestId("marker")).toBeNull();
  });

  it("a visitor gets no card whose flag is false — except received reviews", () => {
    const { container } = show(profile({ about: false, blogs: false, reviews: false }));
    // sections.reviews covers reviews the member WROTE (user decision
    // 2026-11-12); reviews ABOUT them always show.
    expect(rendered(container)).toEqual([
      "about-card-verifications",
      "about-card-halls",
      "about-card-groups",
      "about-card-reviews",
    ]);
  });

  it("a visitor gets no verifications card once it is switched off", () => {
    const { container } = show(profile({ verifications: false }));
    expect(rendered(container)).toEqual(ALL.filter((id) => id !== "about-card-verifications"));
  });

  it("nothing written and nobody's review: no card for either", () => {
    const { container } = show({ ...profile(), counts: { blog_posts_written: 0, reviews_received: 0 } });
    expect(rendered(container)).toEqual(ALL.slice(0, 4));
  });

  it("no card at all: the tab says so, once every card has settled on nothing", () => {
    for (const id of ALL) nothingIn.add(id);
    const { getByText, rerender } = show(profile());
    const line = getByText("Nothing to show here yet.");
    // Shown by the style sheet while the element before it is empty (jsdom loads no styles).
    expect(line).toHaveClass("hidden", "peer-empty:block");
    expect(line.previousElementSibling).toHaveClass("peer");
    expect(line.previousElementSibling?.matches(":empty")).toBe(true);
    nothingIn.delete("about-card-reviews");
    rerender(<AboutPanel profile={{ ...profile() } as unknown as MemberProfile} isOwner={false} />);
    expect(line.previousElementSibling?.matches(":empty")).toBe(false);
  });

  it("the halls flag hides GROUPS only: Halls stay, as the server keeps them", () => {
    let { container } = show(profile({ halls: false }));
    expect(rendered(container)).toContain("about-card-halls");
    expect(rendered(container)).not.toContain("about-card-groups");
    cleanup();

    // No operator gate: the server never ties groups to `operator`, typed
    // rows or not.
    for (const typed of [true, false]) {
      ({ container } = show(profile({ operator: false }, typed)));
      expect(rendered(container)).toContain("about-card-halls");
      expect(rendered(container)).toContain("about-card-groups");
      cleanup();
    }
  });

  it("the owner gets every card, each with the marker for its own pref", () => {
    // The server sends the owner all-true; even a false must not hide a card.
    const { container } = show(profile({ about: false }), true);
    expect(rendered(container)).toEqual(ALL);
    const markerOf = (id: string) =>
      within(within(container).getByTestId(id)).getByTestId("marker").textContent;
    expect(markerOf("about-card-bio")).toBe("show_about_on_profile");
    expect(markerOf("about-card-verifications")).toBe("show_verifications_on_profile");
    // Halls: no marker, since no switch hides them. Groups: the one switch that does.
    expect(within(within(container).getByTestId("about-card-halls")).queryByTestId("marker")).toBeNull();
    expect(markerOf("about-card-groups")).toBe("show_groups_on_profile");
    expect(markerOf("about-card-blogs")).toBe("show_blogs_on_profile");
    // Received reviews always show, so that card has no hidden marker.
    expect(within(within(container).getByTestId("about-card-reviews")).queryByTestId("marker")).toBeNull();
  });
});
