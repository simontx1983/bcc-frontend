import { describe, expect, it } from "vitest";

import { readFeedIdentity } from "@/lib/validators/feed-identity";
import { legacyMemberItem, pageTeamItem } from "@/lib/validators/team-reader-fixtures";

describe("Feed identity boundary", () => {
  it("keeps legacy member identity and share wording", () => {
    const item = legacyMemberItem();
    const view = readFeedIdentity(item);
    expect(view).toEqual({ kind: "member", author: item.author, name: "Legacy member", shareName: "Legacy member" });
  });

  it("uses only the named page and never reads a personal author on a team item", () => {
    const item = pageTeamItem();
    Object.defineProperty(item, "author", { get: () => { throw new Error("Personal author read"); } });
    expect(readFeedIdentity(item)).toEqual({ kind: "page", name: "Fixture validator", handle: "fixture-validator", avatarUrl: null, href: "/v/fixture-validator", shareName: "Fixture validator team" });
  });

  it.each([{}, "", false, 1])("malformed non-null attribution %j never becomes the legacy author", (postedBy) => {
    const item = Object.assign(legacyMemberItem(), { posted_by: postedBy });
    Object.defineProperty(item, "author", { get: () => { throw new Error("Personal author read"); } });
    expect(readFeedIdentity(item)).toEqual({ kind: "page", name: "Validator team", handle: null, avatarUrl: null, href: null, shareName: "Validator team" });
  });

  it("a malformed page marker still has a generic team identity when attribution is absent", () => {
    const item = Object.assign(pageTeamItem(), { posted_by: null, page: null });
    expect(readFeedIdentity(item)).toEqual({ kind: "page", name: "Validator team", handle: null, avatarUrl: null, href: null, shareName: "Validator team" });
  });
});
