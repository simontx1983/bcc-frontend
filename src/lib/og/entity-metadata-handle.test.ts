/**
 * A6: the entity page <title> shows a percent-encoded page handle decoded,
 * while the canonical URL keeps the slug as the server sent it.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");

/** A crest keyed by tier: the card names no chain of its own. */
const TIER_CREST = { background_kind: "tier", background_value: "neutral" };

const RAW = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";

afterEach(() => getCardEntity.mockReset());

describe("buildEntityMetadata: the handle in the title", () => {
  it("reads decoded in the title; the canonical link keeps the slug", async () => {
    getCardEntity.mockResolvedValue({ name: "Perseverance", handle: RAW, bio: "", crest: TIER_CREST, links: { self: `/v/${RAW}` } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: RAW, kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toBe("Perseverance (@perseverance-🇩🇪-juno-9dgnc2): validator");
    expect(JSON.stringify(meta.alternates ?? {})).toContain(RAW);
  });

  it("a plain handle is unchanged", async () => {
    getCardEntity.mockResolvedValue({ name: "Anvil Validator", handle: "anvil", bio: "", crest: TIER_CREST, links: { self: "/v/anvil" } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: "anvil", kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toBe("Anvil Validator (@anvil): validator");
  });
});

describe("buildEntityMetadata: a machine-made handle stays out of the title (contract §3.2)", () => {
  const SLUG = "red-lion-cosmos-yjsle0";
  const entity = (extra: Record<string, unknown>) => ({ name: "Red Lion", handle: SLUG, bio: "", crest: TIER_CREST, links: { self: `/v/${SLUG}` }, ...extra });
  const build = () => buildEntityMetadata({ kind: "validator", slug: SLUG, kindLabel: "Validator", pathPrefix: "/v" });

  it("true: the name alone; the canonical link keeps the slug", async () => {
    getCardEntity.mockResolvedValue(entity({ handle_is_machine_made: true }));
    const meta = await build();
    expect(meta.title).toBe("Red Lion: validator");
    expect(JSON.stringify(meta.alternates ?? {})).toContain(SLUG);
  });

  it.each([
    ["false", { handle_is_machine_made: false }],
    ["absent", {}],
  ])("%s: the handle stays in the title, as before", async (_label, extra) => {
    getCardEntity.mockResolvedValue(entity(extra));
    expect((await build()).title).toBe(`Red Lion (@${SLUG}): validator`);
  });

  it("true + a moniker containing @: the name stands; the email rule never brings the slug back", async () => {
    getCardEntity.mockResolvedValue(entity({ name: "Red Lion @ Cosmos", handle_is_machine_made: true }));
    expect((await build()).title).toBe("Red Lion @ Cosmos: validator");
  });
});
