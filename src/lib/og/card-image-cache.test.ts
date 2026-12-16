/**
 * A share card is kept for an hour, by the CDN and by browsers, not for the
 * year `ImageResponse` sets by default. The real renderer and the real
 * `ImageResponse` run here: the header is what leaves the route.
 */

import { describe, expect, it, vi } from "vitest";

import type { OgCardData } from "@/lib/og/card-image";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { loadBrandFonts, renderGenericCard, renderOgCard } = await import("@/lib/og/card-image");

const CARD: OgCardData = {
  railLabel: "VALIDATOR FILE",
  name: "Example",
  handle: "example",
  monogramColor: "#8a8a8a",
  initials: "EX",
  chips: [{ text: "ACTIVE", accent: false }],
  tagline: "Trusted",
  fileLine: null,
};

describe("share card cache header", () => {
  it.each([
    ["the card", async () => renderOgCard(CARD, await loadBrandFonts())],
    ["the generic card", async () => renderGenericCard(await loadBrandFonts())],
  ])("%s is kept for one hour", async (_name, render) => {
    const response = await render();

    expect(response.headers.get("cache-control")).toBe("public, no-transform, max-age=3600, s-maxage=3600");
    expect(response.headers.get("content-type")).toBe("image/png");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
  });
});
