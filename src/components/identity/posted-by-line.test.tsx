/**
 * PR C — the "Posted by" byline on team posts.
 *
 * Pinned:
 *   - `posted_by` null or absent renders nothing (the owner posted);
 *   - a user → "Posted by @handle (role_label)", the handle linking the
 *     profile (text only where the host is itself a link);
 *   - `user: null` → "Posted by a team member (role_label)", and NO person
 *     field is read: the only keys touched are `user`, `role_label`, `role`;
 *   - any other non-null value is still a team post, never the owner's.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PostedByLine } from "@/components/identity/PostedByLine";
import { isTeamPost, readPostedBy } from "@/lib/validators/team-posts";

afterEach(cleanup);

const ADA = { user_id: 9, handle: "member-one", display_name: "Member One", avatar_url: null };

/** Records every key read off the object, at any depth it is handed out. */
function recording<T extends object>(target: T, reads: string[]): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "string") reads.push(key);
      return Reflect.get(obj, key, receiver) as unknown;
    },
  });
}

describe("PostedByLine", () => {
  it.each([
    ["null", null],
    ["absent", undefined],
  ])("renders nothing for %s (the owner posted)", (_name, postedBy) => {
    const { container } = render(<PostedByLine postedBy={postedBy} surface="panel" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("names the poster and their role, and links the profile", () => {
    render(
      <PostedByLine
        postedBy={{ user: ADA, role: "representative", role_label: "Representative" }}
        surface="paper"
      />,
    );
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by @member-one (Representative)");
    expect(screen.getByRole("link", { name: "@member-one" })).toHaveAttribute("href", "/u/member-one");
  });

  it("renders the handle as text where the host is itself a link", () => {
    render(
      <PostedByLine
        postedBy={{ user: ADA, role: "administrator", role_label: "Administrator" }}
        surface="panel"
        as="span"
        linked={false}
      />,
    );
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by @member-one (Administrator)");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says 'a team member' for user null, reading no person field", () => {
    const reads: string[] = [];
    const postedBy = recording(
      {
        user: null,
        role: "representative",
        role_label: "Representative",
        // Fields a sloppy reader might fall back to. None may show.
        handle: "leaked-handle",
        display_name: "Leaked Name",
        user_id: 77,
        avatar_url: "https://cdn.example.test/leak.png",
      },
      reads,
    );
    const { container } = render(<PostedByLine postedBy={postedBy} surface="panel" />);

    expect(screen.getByTestId("posted-by")).toHaveTextContent(
      "Posted by a team member (Representative)",
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.textContent).not.toMatch(/leaked|Leaked|77/);
    expect(container.querySelector("img")).toBeNull();
    expect(reads).toContain("user");
    expect(reads.filter((key) => !["user", "role_label", "role"].includes(key))).toEqual([]);
  });

  it("falls back to the shared role name only when role_label is blank", () => {
    render(<PostedByLine postedBy={{ user: null, role: "administrator", role_label: " " }} surface="panel" />);
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by a team member (Administrator)");
  });

  it("drops the parenthetical when neither role_label nor role is usable", () => {
    render(<PostedByLine postedBy={{ user: null, role: "owner" }} surface="panel" />);
    expect(screen.getByTestId("posted-by").textContent).toBe("Posted by a team member");
  });

  it.each([
    ["a string", "member-one"],
    ["an empty object", {}],
    ["a user without a handle", { user: { user_id: 9 }, role: "representative", role_label: "Representative" }],
  ])("still marks %s as a team post, never the owner's", (_name, postedBy) => {
    render(<PostedByLine postedBy={postedBy} surface="panel" />);
    expect(screen.getByTestId("posted-by")).toHaveTextContent(/^Posted by a team member/);
  });
});

describe("owner detection", () => {
  it("an unknown team role cannot supply an owner label", () => {
    render(<PostedByLine postedBy={{ user: null, role: "owner", role_label: "Owner" }} surface="panel" />);
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by a team member");
    expect(screen.queryByText(/Owner/)).toBeNull();
  });
  it("only null or absent means the owner posted", () => {
    expect(isTeamPost(null)).toBe(false);
    expect(isTeamPost(undefined)).toBe(false);
    expect(isTeamPost({ user: null, role: "representative", role_label: "Representative" })).toBe(true);
    expect(isTeamPost({ user: ADA, role: "administrator", role_label: "Administrator" })).toBe(true);
    expect(isTeamPost("")).toBe(true);
    expect(readPostedBy(null)).toBeNull();
    expect(readPostedBy({ user: null, role: "representative", role_label: "Representative" })).toEqual({
      handle: null,
      role: "Representative",
    });
  });
});
