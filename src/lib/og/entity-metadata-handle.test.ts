/**
 * A validator's <title> never carries its handle, whatever made it: the name
 * and the chain say more, and a machine-made handle is a URL (contract
 * §3.2). A creator's title keeps "(@handle)", decoded (A6). The canonical URL
 * always keeps the slug as the server sent it.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");

/** A crest keyed by tier: the card names no chain of its own. */
const TIER_CREST = { background_kind: "tier", background_value: "neutral" };

const RAW = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";

afterEach(() => getCardEntity.mockReset());

describe("buildEntityMetadata: the handle in the title", () => {
  it("a creator's reads decoded in the title; the canonical link keeps the slug", async () => {
    getCardEntity.mockResolvedValue({ name: "Perseverance", handle: RAW, bio: "", crest: TIER_CREST, stats: [], links: { self: `/c/${RAW}` } });
    const meta = await buildEntityMetadata({ kind: "creator", slug: RAW, kindLabel: "Creator", pathPrefix: "/c" });
    expect(meta.title).toBe("Perseverance (@perseverance-🇩🇪-juno-9dgnc2)");
    expect(JSON.stringify(meta.alternates ?? {})).toContain(RAW);
  });

  it("a validator's handle stays out, chosen or not", async () => {
    getCardEntity.mockResolvedValue({ name: "Anvil Validator", handle: "anvil", bio: "", crest: TIER_CREST, stats: [], links: { self: "/v/anvil" } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: "anvil", kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toEqual({ absolute: "Anvil Validator: validator · Blue Collar Crypto" });
  });
});

describe("buildEntityMetadata: a machine-made handle stays out of the title (contract §3.2)", () => {
  const SLUG = "red-lion-cosmos-yjsle0";
  const entity = (extra: Record<string, unknown>) => ({ name: "Red Lion", handle: SLUG, bio: "", crest: TIER_CREST, stats: [], links: { self: `/v/${SLUG}` }, ...extra });
  const build = () => buildEntityMetadata({ kind: "validator", slug: SLUG, kindLabel: "Validator", pathPrefix: "/v" });

  it.each([
    ["true", { handle_is_machine_made: true }],
    ["false", { handle_is_machine_made: false }],
    ["absent", {}],
  ])("%s: the name alone; the canonical link keeps the slug", async (_label, extra) => {
    getCardEntity.mockResolvedValue(entity(extra));
    const meta = await build();
    expect(meta.title).toEqual({ absolute: "Red Lion: validator · Blue Collar Crypto" });
    expect(JSON.stringify(meta.alternates ?? {})).toContain(SLUG);
  });

  it("true + a moniker containing @: the name stands; the email rule never brings the slug back", async () => {
    getCardEntity.mockResolvedValue(entity({ name: "Red Lion @ Cosmos", handle_is_machine_made: true }));
    expect((await build()).title).toEqual({ absolute: "Red Lion @ Cosmos: validator · Blue Collar Crypto" });
  });
});
