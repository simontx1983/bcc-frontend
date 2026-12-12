/**
 * PR C — a team member's review reply (`posted_by` non-null).
 *
 * Pinned:
 *   - no `posted_by` (today's backend) renders exactly as before: no byline,
 *     and the body is the same plain text with nothing linked;
 *   - member and page-attributed replies both carry the byline; `user: null`
 *     reads "a team member" and links no person;
 *   - a team reply links ONLY its `body_links` URLs; compact (inside the About
 *     row's link) links nothing and stays phrasing content.
 */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

import { ReviewReplyView } from "@/components/review/ReviewReplyView";
import { INTERSTITIAL_COPY } from "@/components/ui/ExternalLinkInterstitial";
import type { MemberSummary, ReviewReplyMember, ReviewReplyPage } from "@/lib/api/types";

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

afterEach(cleanup);

const deny = { allowed: false, unlock_hint: null, reason_code: "not_applicable" };
const BODY = "Patched. Notes: https://a.example and https://gov.example/p/7 and https://b.example";
const ADA = { user_id: 9, handle: "member-one", display_name: "Member One", avatar_url: null };
const LINKS = [
  { url: "https://a.example", interstitial: false },
  { url: "https://gov.example/p/7", interstitial: true },
];

const memberReply = (over: Partial<ReviewReplyMember> = {}): ReviewReplyMember => ({
  id: 9,
  body: BODY,
  author: { id: 7, handle: "acme", display_name: "acme", avatar_url: "" } as unknown as MemberSummary,
  posted_at: "2026-11-10T12:00:00Z",
  edited_at: null,
  feed_id: "feed_321",
  permissions: { can_edit: deny, can_delete: deny, can_report: deny },
  ...over,
});

const pageReply = (over: Partial<ReviewReplyPage> = {}): ReviewReplyPage => ({
  id: 10,
  body: BODY,
  author_kind: "page",
  page: { id: 501, card_kind: "validator", name: "Acme Validator", handle: "acme-validator", avatar_url: "" },
  posted_at: "2026-11-10T12:00:00Z",
  edited_at: null,
  feed_id: "feed_322",
  permissions: { can_edit: deny, can_delete: deny, can_report: deny },
  ...over,
});

describe("ReviewReplyView team replies", () => {
  it("without posted_by renders as before: no byline, body text with nothing linked", () => {
    const { container } = render(<ReviewReplyView reply={pageReply()} surface="paper" />);
    expect(screen.queryByTestId("posted-by")).toBeNull();
    expect(screen.getByText(BODY)).toBeInTheDocument();
    expect(container.querySelectorAll("a")).toHaveLength(1); // the page link only
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("a page-attributed team reply names the poster under the page", () => {
    render(
      <ReviewReplyView
        reply={pageReply({ posted_by: { user: ADA, role: "representative", role_label: "Representative" } })}
        surface="paper"
      />,
    );
    expect(screen.getByRole("link", { name: "Acme Validator" })).toBeInTheDocument();
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by @member-one (Representative)");
    expect(screen.getByRole("link", { name: "@member-one" })).toHaveAttribute("href", "/u/member-one");
  });

  it("a member reply with a hidden poster says 'a team member' and links no other person", () => {
    const { container } = render(
      <ReviewReplyView
        reply={memberReply({
          posted_by: { user: null, role: "administrator", role_label: "Administrator" },
          body_links: LINKS,
        })}
        surface="panel"
      />,
    );
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by a team member (Administrator)");
    // Non-null attribution cannot fall back to a legacy member identity.
    expect(container.querySelectorAll('a[href^="/u/"]')).toHaveLength(0);
    expect(screen.getByTestId("review-reply")).toHaveTextContent("REPLY FROM Validator team");
    expect(container.textContent).not.toContain("ACME");
  });

  it("links only links[]: a new tab, the interstitial, and plain text for the rest", () => {
    render(
      <ReviewReplyView
        reply={pageReply({
          posted_by: { user: null, role: "representative", role_label: "Representative" },
          body_links: LINKS,
        })}
        surface="paper"
      />,
    );
    const direct = screen.getByRole("link", { name: "https://a.example" });
    expect(direct).toHaveAttribute("target", "_blank");
    expect(direct).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.queryByRole("link", { name: "https://b.example" })).toBeNull();
    expect(screen.queryByRole("link", { name: "https://gov.example/p/7" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "https://gov.example/p/7" }));
    const dialog = screen.getByRole("dialog", { name: INTERSTITIAL_COPY.title });
    expect(within(dialog).getByRole("link", { name: INTERSTITIAL_COPY.continue })).toHaveAttribute(
      "href",
      "https://gov.example/p/7",
    );
    expect(screen.getByTestId("review-reply").textContent).toContain(BODY);
  });

  it("compact links nothing and stays phrasing content", () => {
    const { container } = render(
      <ReviewReplyView
        reply={pageReply({ posted_by: { user: ADA, role: "representative", role_label: "Representative" }, body_links: LINKS })}
        surface="panel"
        compact
      />,
    );
    expect(container.querySelector("a, button")).toBeNull();
    expect(container.querySelector("div, p")).toBeNull();
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by @member-one (Representative)");
    expect(container.textContent).toContain(BODY);
  });
});
