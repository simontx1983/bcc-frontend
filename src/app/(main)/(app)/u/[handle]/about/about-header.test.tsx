/**
 * UI audit A18: the About page wears the member's detail header, the same
 * one as the profile. Ported from TrustHeader's F-565 rule (one <h1> per
 * page): the header's name is the <h1>, so "About {name}" is an <h2>, and
 * the way back is the header's own back link.
 *
 * The page is a server component, so this walks the element tree it
 * returns rather than rendering every child.
 */

import { isValidElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { MemberProfile } from "@/lib/api/types";

const profile = {
  user_id: 42,
  handle: "alice",
  display_name: "Alice",
  bio: "",
  // Always present on the wire (MemberProfile.halls is required); the page
  // reads it to place the SHOW ON PROFILE markers (#295).
  halls: [],
  counts: { blog_posts_written: 0, reviews_received: 0 },
} as unknown as MemberProfile;

vi.mock("@/lib/profile/load-member-subpage", () => ({
  loadMemberSubpage: async () => ({ kind: "ok", profile, session: null, isOwner: false }),
  memberSubpageMetadata: async () => ({}),
}));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));

import { MemberDetailHeader } from "@/components/profile/MemberDetailHeader";

import MemberAboutPage from "./page";

/** Every element of a given type (a component, or an intrinsic tag name) in a returned tree. */
function findAll(node: ReactNode, type: unknown): Array<{ props: Record<string, unknown> }> {
  const out: Array<{ props: Record<string, unknown> }> = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (!isValidElement(n)) return;
    const props = n.props as Record<string, unknown>;
    if (n.type === type) out.push({ props });
    walk(props["children"]);
  };
  walk(node);
  return out;
}

const text = (n: unknown): string =>
  Array.isArray(n) ? n.map(text).join("") : typeof n === "string" || typeof n === "number" ? String(n) : "";

describe("About page: the member's detail header (A18)", () => {
  it("renders the shared header once, with the way back to the profile", async () => {
    const tree = await MemberAboutPage({ params: Promise.resolve({ handle: "alice" }) });
    const headers = findAll(tree, MemberDetailHeader);
    expect(headers).toHaveLength(1);
    expect(headers[0]?.props["backHref"]).toBe("/u/alice");
    expect(headers[0]?.props["backLabel"]).toBe("Back to profile");
    expect(headers[0]?.props["isOwner"]).toBe(false);
  });

  it("one <h1> per page (F-565): the header's; 'About {name}' is an <h2>", async () => {
    const tree = await MemberAboutPage({ params: Promise.resolve({ handle: "alice" }) });
    // The page's own tree has no <h1>; the header renders the name as one
    // (member-detail-header.test.tsx).
    expect(findAll(tree, "h1")).toHaveLength(0);
    const h2 = findAll(tree, "h2");
    expect(h2.map((h) => text(h.props["children"]))).toContain("About Alice");
  });
});
