/** The "@" list: a member who hides the name shows the handle once, not as name and as handle. */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const people = vi.hoisted(() => [
  { user_id: 1, handle: "mara", display_name: "Mara Quinn", avatar_url: "" },
  { user_id: 2, handle: "alice", display_name: "@alice", avatar_url: "https://wp.example/alice.png" },
  { user_id: 3, handle: "tomas", display_name: "tomas", avatar_url: "" },
  { user_id: 4, handle: "ines", display_name: "", avatar_url: "" },
  { user_id: 5, handle: "bo", display_name: "Bo", avatar_url: "" },
]);
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useMentionSearch", () => ({
  useMentionSearch: () => ({ data: people, isLoading: false, isError: false }),
}));

import { MentionPopover } from "@/components/composer/MentionPopover";

afterEach(cleanup);

const onSelect = vi.fn();
const rows = () => {
  render(
    <MentionPopover query="a" open listboxId="list" anchorRef={{ current: null }} onSelect={onSelect} onClose={() => {}} />,
  );
  return screen.getAllByRole("option");
};
/** The row's lines of text, without the initials in the avatar. */
const lines = (row: HTMLElement) =>
  Array.from(row.querySelector(":scope > span.flex-col")?.children ?? []).map((el) => el.textContent);

it("shows a name and the handle, or the handle once when there is no name of their own", () => {
  expect(rows().map(lines)).toEqual([
    ["Mara Quinn", "@mara"],
    ["@alice"],
    ["@tomas"],
    ["@ines"],
    ["Bo", "@bo"],
  ]);
});

it("a screen reader hears each member once: the picture isn't read out", () => {
  const all = rows();
  // jsdom puts no space between the two lines; a browser does.
  expect(all[0]).toHaveAccessibleName(/^Mara Quinn\s?@mara$/);
  expect(all[1]).toHaveAccessibleName("@alice");
});

it("a row with one line is as easy to press, reads like a name, and still picks the member", () => {
  const alice = rows()[1]!;
  expect(alice).toHaveClass("min-h-[44px]", "w-full");
  expect(screen.getByText("@alice").className).toMatch(/\btext-bcc-text\b(?!-)/);
  fireEvent.click(alice);
  expect(onSelect).toHaveBeenCalledWith(people[1]);
});
