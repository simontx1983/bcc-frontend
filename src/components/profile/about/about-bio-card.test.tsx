/** The About card without a bio: none written, or one its member keeps to themselves. */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AboutBioCard } from "@/components/profile/about/AboutSections";
import type { MemberProfile } from "@/lib/api/types";

const card = (bio: string | null) => {
  const { container } = render(
    <AboutBioCard profile={{ bio, joined_at: "2026-11-01T00:00:00Z" } as unknown as MemberProfile} />,
  );
  const html = container.innerHTML;
  cleanup();
  return html;
};

afterEach(cleanup);

describe("AboutBioCard", () => {
  it("a hidden bio (null) looks exactly like none, and says nothing about it", () => {
    expect(card(null)).toBe(card(""));
    expect(card(null)).toContain("NOV 2026");
  });

  it("control: a bio that is there is shown", () => {
    render(<AboutBioCard profile={{ bio: " I run two nodes. ", joined_at: null } as unknown as MemberProfile} />);
    expect(screen.getByText("I run two nodes.")).toBeInTheDocument();
  });
});
