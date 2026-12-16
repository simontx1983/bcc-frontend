import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Announcement } from "@/lib/api/types";
import { PUBLISHED_ANNOUNCEMENT, PUBLISHED_ANNOUNCEMENT_DETAIL } from "@/lib/announcements/fixtures";

const rotator = vi.hoisted(() => ({ items: [] as Announcement[] }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useAnnouncements", () => ({ useAnnouncementRotator: () => ({ data: { items: rotator.items }, isPending: false, isLoading: false, isError: false, error: null }) }));
vi.mock("@/components/announcements/AnnouncementComments", () => ({ AnnouncementComments: () => null }));
vi.mock("@/components/announcements/AnnouncementReportControl", () => ({ AnnouncementReportControl: () => null }));

import { AnnouncementBar, BAR_SOURCE_COPY } from "@/components/announcements/AnnouncementBar";
import { AnnouncementListItem } from "@/components/announcements/AnnouncementListItem";
import { AnnouncementDetailView } from "@/components/announcements/AnnouncementDetailView";

beforeAll(() => {
  window.matchMedia = ((media: string) => ({ matches: true, media, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});
afterEach(() => { cleanup(); rotator.items = []; });

const POSTER = { user: null, role: "representative", role_label: "Representative" } as const;

describe("Announcement reader compatibility", () => {
  it.each([POSTER, {}, "malformed"])("the list and bar keep non-null attribution %j on the team", (postedBy) => {
    const announcement = Object.assign({ ...PUBLISHED_ANNOUNCEMENT }, { posted_by: postedBy });
    rotator.items = [announcement];
    render(<><AnnouncementListItem announcement={announcement} /><AnnouncementBar pageId={35} featureEnabled /></>);
    expect(screen.getAllByTestId("posted-by")).toHaveLength(2);
    expect(screen.getByText(BAR_SOURCE_COPY.team)).toBeInTheDocument();
    expect(screen.queryByText(BAR_SOURCE_COPY.owner)).toBeNull();
    for (const line of screen.getAllByTestId("posted-by")) expect(line).toHaveTextContent("Posted by a team member");
  });

  it("legacy owner detail retains Markdown and the existing operator source line", () => {
    rotator.items = [PUBLISHED_ANNOUNCEMENT];
    render(<><AnnouncementDetailView announcement={{ ...PUBLISHED_ANNOUNCEMENT_DETAIL, body: "**Owner bold** [Owner link](https://owner.example)" }} validatorName="Fixture validator" viewerAuthed={false} /><AnnouncementBar pageId={35} featureEnabled /></>);
    expect(screen.getByText("Owner bold").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "Owner link" })).toHaveAttribute("href", "https://owner.example");
    expect(screen.getByText(BAR_SOURCE_COPY.owner)).toBeInTheDocument();
    expect(screen.queryByTestId("posted-by")).toBeNull();
  });

  it("team detail is literal text with links from body_links only", () => {
    const body = "# Heading <b>literal</b> https://allowed.example https://unlisted.example";
    render(<AnnouncementDetailView announcement={{ ...PUBLISHED_ANNOUNCEMENT_DETAIL, body, posted_by: POSTER, body_links: [{ url: "https://allowed.example", interstitial: true }] }} validatorName="Fixture validator" viewerAuthed={false} />);
    const content = screen.getByTestId("team-post-body");
    expect(content.textContent).toBe(body);
    expect(content.querySelector("b")).toBeNull();
    expect(within(content).queryByRole("link")).toBeNull();
    fireEvent.click(within(content).getByRole("button", { name: "https://allowed.example" }));
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "https://allowed.example");
  });

  it("missing body_links never falls back to auto-linking team Markdown", () => {
    render(<AnnouncementDetailView announcement={{ ...PUBLISHED_ANNOUNCEMENT_DETAIL, body: "[Link](https://unlisted.example)", posted_by: POSTER }} validatorName="Fixture validator" viewerAuthed={false} />);
    const content = screen.getByTestId("team-post-body");
    expect(content.textContent).toBe("[Link](https://unlisted.example)");
    expect(within(content).queryByRole("link")).toBeNull();
    expect(within(content).queryByRole("button")).toBeNull();
  });
});
