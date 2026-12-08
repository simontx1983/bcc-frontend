/**
 * A6: the entity page <title> shows a percent-encoded page handle decoded,
 * while the canonical URL keeps the slug as the server sent it.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");

const RAW = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";

afterEach(() => getCardEntity.mockReset());

describe("buildEntityMetadata: the handle in the title", () => {
  it("reads decoded in the title; the canonical link keeps the slug", async () => {
    getCardEntity.mockResolvedValue({ name: "Perseverance", handle: RAW, bio: "", links: { self: `/v/${RAW}` } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: RAW, kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toBe("Perseverance (@perseverance-🇩🇪-juno-9dgnc2)");
    expect(JSON.stringify(meta.alternates ?? {})).toContain(RAW);
  });

  it("a plain handle is unchanged", async () => {
    getCardEntity.mockResolvedValue({ name: "Anvil Validator", handle: "anvil", bio: "", links: { self: "/v/anvil" } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: "anvil", kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toBe("Anvil Validator (@anvil)");
  });
});
