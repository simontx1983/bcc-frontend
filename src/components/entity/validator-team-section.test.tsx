/**
 * PR C — the public team list on a validator page.
 *
 * Pinned:
 *   - each row: avatar, name, @handle linking the profile, the role and
 *     the label line mapped from `label`; an unknown label drops the line;
 *   - no section when `team` is absent, empty or malformed;
 *   - NO dates of any kind, even when the wire carries them;
 *   - NO count of members, shown or hidden (no "N members", no "+N").
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

import {
  TEAM_LABEL_LINE,
  ValidatorTeamSection,
} from "@/components/entity/ValidatorTeamSection";
import { ROLE_LABEL, roleLabel } from "@/lib/validators/team-roles";

afterEach(cleanup);

const ADA = { user_id: 9, handle: "member-one", display_name: "Member One", avatar_url: null };
const LIN = { user_id: 12, handle: "member-two", display_name: "Member Two", avatar_url: "" };

/** Dates a careless backend might leave on a public row. */
const WITH_DATES = {
  joined_at: "2026-10-02T08:30:00Z",
  accepted_at: "2026-10-02T08:31:00Z",
  invited_at: "2026-09-30T17:45:00Z",
  verified_at: "2026-09-01T00:00:00Z",
};

const DATE_LIKE = /\b20\d\d\b|\b\d{1,2}:\d{2}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b|\bago\b|\bjoined\b|\bsince\b/i;

const TEAM = [
  { user: ADA, role: "administrator", label: "team", ...WITH_DATES },
  { user: LIN, role: "representative", label: "staff", ...WITH_DATES },
];

describe("ValidatorTeamSection", () => {
  it("renders each row with name, @handle linking the profile, role and label line", () => {
    render(<ValidatorTeamSection team={TEAM} />);
    const rows = screen.getAllByTestId("validator-team-row");
    expect(rows).toHaveLength(2);

    const [firstMember, secondMember] = rows as [HTMLElement, HTMLElement];
    expect(within(firstMember).getByText("Member One")).toBeInTheDocument();
    expect(within(firstMember).getByRole("link")).toHaveAttribute("href", "/u/member-one");
    expect(within(firstMember).getByRole("link")).toHaveTextContent("@member-one");
    expect(within(firstMember).getByText("Administrator")).toBeInTheDocument();
    expect(within(firstMember).getByText("Validator team")).toBeInTheDocument();

    expect(within(secondMember).getByRole("link")).toHaveAttribute("href", "/u/member-two");
    expect(within(secondMember).getByText("Representative")).toBeInTheDocument();
    expect(within(secondMember).getByText("Added by BCC staff")).toBeInTheDocument();
  });

  it("drops the label line for an unknown label, and the role line for an unknown role", () => {
    render(
      <ValidatorTeamSection team={[{ user: ADA, role: "owner", label: "partner" }]} />,
    );
    const row = screen.getByTestId("validator-team-row");
    expect(within(row).getByRole("link")).toHaveTextContent("@member-one");
    expect(row.textContent).not.toContain(TEAM_LABEL_LINE.team);
    expect(row.textContent).not.toContain(TEAM_LABEL_LINE.staff);
    expect(row.textContent).not.toMatch(/partner|owner|Administrator|Representative/);
  });

  it.each([
    ["absent", undefined],
    ["null", null],
    ["an empty array", []],
    ["not an array", { 0: { user: ADA, role: "administrator", label: "team" } }],
    ["only unusable rows", [null, "member-one", { user: null, role: "administrator", label: "team" }, { user: { ...ADA, handle: " " }, role: "administrator", label: "team" }]],
  ])("renders no section for %s", (_name, team) => {
    const { container } = render(<ValidatorTeamSection team={team} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText("Team")).toBeNull();
  });

  it("renders no date of any kind", () => {
    const { container } = render(<ValidatorTeamSection team={TEAM} />);
    expect(container.textContent).not.toMatch(DATE_LIKE);
    expect(container.querySelector("time")).toBeNull();
    for (const el of Array.from(container.querySelectorAll("*"))) {
      expect(el.getAttribute("title") ?? "").not.toMatch(DATE_LIKE);
    }
  });

  it("renders no member count, shown or hidden", () => {
    const { container } = render(<ValidatorTeamSection team={TEAM} />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\d+\s*(?:members?|people|more)\b/i);
    expect(text).not.toMatch(/\+\s*\d/);
    // The only digits a row could carry come from names; these have none.
    expect(text).not.toMatch(/\d/);
    expect(screen.getByRole("heading", { name: "Team" })).toBeInTheDocument();
  });
});

describe("team-roles", () => {
  it("names both roles and nothing else", () => {
    expect(ROLE_LABEL).toEqual({ administrator: "Administrator", representative: "Representative" });
    expect(roleLabel("administrator")).toBe("Administrator");
    expect(roleLabel("representative")).toBe("Representative");
    expect(roleLabel("owner")).toBeNull();
    expect(roleLabel("constructor")).toBeNull();
    expect(roleLabel(undefined)).toBeNull();
  });
});
