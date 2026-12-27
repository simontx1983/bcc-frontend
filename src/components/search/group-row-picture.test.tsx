/** The picture of a community in site search: its own, a Hall's logo, or its letter. */

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GroupSearchResult } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example/wp-json/bcc/v1" } }));
vi.mock("next/image", () => ({
  __esModule: true,
  // eslint-disable-next-line @next/next/no-img-element -- test double for next/image
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock("@/lib/communities/hall-logos/files", () => ({ akash: { src: "/logo/akash.png" } }));

import { GroupRow } from "@/components/search/SearchResultsTab";

afterEach(cleanup);

const STANDARD = "https://wp.example/wp-content/plugins/peepso/assets/images/avatar/group.png";
const OWN = "https://wp.example/wp-content/peepso/groups/9/abc-avatar-full.jpg";

function row(over: Partial<GroupSearchResult>): GroupSearchResult {
  return {
    id: 9, name: "Akash Hall", slug: "akash-hall", description: null, avatar_url: STANDARD,
    group_url: "/halls/akash-hall", kind: "hall", kind_label: "CHAIN HALL", ...over,
  };
}
function picture(over: Partial<GroupSearchResult>): string {
  const { container } = render(<GroupRow row={row(over)} />);
  return container.querySelector("img")?.getAttribute("src") ?? container.querySelector("[aria-hidden]")!.textContent!;
}

describe("a community's picture in site search", () => {
  it.each([STANDARD, "", null])("a Hall with a logo: the logo, when it has no picture of its own (%s)", (avatar_url) => {
    expect(picture({ avatar_url })).toBe("/logo/akash.png");
  });

  it.each([{}, { kind: "user" as const, slug: "welders" }])("its own picture wins (%s)", (over) => {
    expect(picture({ ...over, avatar_url: OWN })).toBe(OWN);
  });

  it.each([
    ["a Hall without a logo", { slug: "cosmos-hub-hall", name: "Cosmos Hub Hall" }, "C"],
    ["a member's community at a Hall's address", { kind: "user" as const }, "A"],
    ["a delegator group", { kind: "validator" as const }, "A"],
    ["an NFT collection", { kind: "nft" as const }, "A"],
  ])("%s: its letter, not PeepSo's standard picture", (_what, over, letter) => {
    expect(picture(over)).toBe(letter);
  });

  it("an older answer without the kind: the letter", () => {
    const old = row({});
    delete old.kind;
    const { container } = render(<GroupRow row={old} />);
    expect(container.querySelector("img")).toBeNull();
  });
});
