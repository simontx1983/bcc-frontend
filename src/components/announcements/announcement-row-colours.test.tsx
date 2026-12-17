/**
 * The announcement row follows the theme.
 *
 * It sits on `.bcc-panel`, so its text takes the `--bcc-*` tokens. The fixed
 * cream-sheet inks would disappear on the dark panel. The title's colour has
 * to sit on the <a> itself: an unclassed link takes the global link colour.
 *
 * jsdom computes no colours from Tailwind utilities, so these pin the class
 * contract; the token values are held to their contrast elsewhere
 * (b03-text-safe-tokens.test.ts).
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

import { AnnouncementListItem } from "@/components/announcements/AnnouncementListItem";

function ann(over: Record<string, unknown> = {}) {
  return {
    id: "ann_1",
    title: "Upgrade to v18 complete",
    summary: "Operator-written one-liner.",
    published_at: "2026-10-12T12:00:00Z",
    updated_at: null,
    is_pinned: false,
    is_archived: false,
    archived_at: null,
    comment_count: 3,
    comments_enabled: true,
    links: { self: "/v/node/a/ann_1" },
    ...over,
  };
}

afterEach(cleanup);

const row = () => screen.getByTestId("announcement-row");

describe("the title follows the theme", () => {
  it("colours the LINK, not just the heading around it", () => {
    render(<AnnouncementListItem announcement={ann()} />);
    const link = within(row()).getByRole("link", { name: /Upgrade to v18/ });
    expect(link.className).toContain("text-bcc-text");
  });

  it("keeps the hover affordance", () => {
    render(<AnnouncementListItem announcement={ann()} />);
    const link = within(row()).getByRole("link", { name: /Upgrade to v18/ });
    expect(link.className).toContain("hover:underline");
  });
});

describe("PINNED follows the theme, and is not colour alone", () => {
  it("uses the panel's text colour", () => {
    render(<AnnouncementListItem announcement={ann({ is_pinned: true })} />);
    const pinned = screen.getByTestId("announcement-row-pinned");
    expect(pinned.className).toContain("text-bcc-text");
    expect(pinned.className).not.toContain("text-safety");
  });

  it("carries an icon beside the word", () => {
    render(<AnnouncementListItem announcement={ann({ is_pinned: true })} />);
    const pinned = screen.getByTestId("announcement-row-pinned");
    expect((pinned.textContent ?? "").trim()).toMatch(/PINNED/);
    expect(pinned.querySelector("svg")).not.toBeNull();
  });

  it("is absent on an unpinned row", () => {
    render(<AnnouncementListItem announcement={ann()} />);
    expect(screen.queryByTestId("announcement-row-pinned")).toBeNull();
  });

  it("is absent on an archived row, pinned or not", () => {
    render(
      <AnnouncementListItem
        announcement={ann({ is_pinned: true, is_archived: true, archived_at: "2026-10-02T09:00:00Z" })}
      />,
    );
    expect(screen.queryByTestId("announcement-row-pinned")).toBeNull();
    expect(screen.getByTestId("announcement-archived-flag")).toBeTruthy();
  });
});

describe("READ MORE reads as a link", () => {
  it("uses the text-safe accent ink", () => {
    render(<AnnouncementListItem announcement={ann()} />);
    const cta = within(row()).getByRole("link", { name: /READ MORE/i });
    expect(cta.className).toContain("text-bcc-accent-text");
    expect(cta.className).not.toContain("text-safety");
  });
});

describe("nothing in the row keeps a fixed cream-sheet colour", () => {
  // The generalising control: a future addition inherits the rule.
  it.each([
    ["plain", {}],
    ["pinned", { is_pinned: true }],
    ["archived", { is_archived: true, archived_at: "2026-10-02T09:00:00Z" }],
    ["no comments", { comment_count: 0 }],
  ])("%s row uses no fixed ink or cardstock class", (_label, over) => {
    render(<AnnouncementListItem announcement={ann(over)} />);
    const offenders: string[] = [];
    row()
      .querySelectorAll("*")
      .forEach((el) => {
        const cls = el.className;
        if (typeof cls !== "string") return;
        for (const token of cls.split(/\s+/)) {
          if (/^(?:text|border)-(?:ink|cardstock|weld)/.test(token)) {
            offenders.push(token + " on " + el.tagName.toLowerCase());
          }
        }
      });
    expect(offenders).toEqual([]);
  });
});
