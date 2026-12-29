/**
 * A validator or project page the server keeps out of search (`indexable: false`, contract
 * v1.294) sends "noindex, follow". Nothing else does: not a missing field, not
 * a failed read, not another kind of page, not a deployment that is already
 * noindex as a whole.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

const getCardEntity = vi.hoisted(() => vi.fn());
const onIndexableSite = vi.hoisted(() => vi.fn(() => true));
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: onIndexableSite }));

const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");

const card = (extra: Record<string, unknown>) => ({
  name: "Red Lion",
  handle: "red-lion",
  bio: "",
  crest: { background_kind: "tier", background_value: "neutral" },
  stats: [],
  links: { self: "/v/red-lion" },
  ...extra,
});

const build = (kind: "validator" | "project" | "creator" = "validator") =>
  buildEntityMetadata({ kind, slug: "red-lion", kindLabel: "Validator", pathPrefix: "/v" });

afterEach(() => {
  getCardEntity.mockReset();
  onIndexableSite.mockReturnValue(true);
});

describe("buildEntityMetadata robots", () => {
  it("is noindex, follow when the server says indexable is false", async () => {
    getCardEntity.mockResolvedValue(card({ indexable: false }));

    expect((await build()).robots).toEqual({ index: false, follow: true });
  });

  it("does the same for a project page", async () => {
    getCardEntity.mockResolvedValue(card({ indexable: false }));
    expect((await build("project")).robots).toEqual({ index: false, follow: true });

    getCardEntity.mockResolvedValue(card({ indexable: null }));
    expect(await build("project")).not.toHaveProperty("robots");
  });

  it("changes nothing else: the same title, description, canonical and share tags", async () => {
    getCardEntity.mockResolvedValue(card({ indexable: true }));
    const listed = await build();
    getCardEntity.mockResolvedValue(card({ indexable: false }));
    const { robots, ...keptOut } = await build();

    expect(robots).toBeDefined();
    expect(keptOut).toEqual(listed);
    expect(keptOut.alternates).toEqual({ canonical: "/v/red-lion" });
    expect(keptOut.openGraph).toMatchObject({ url: "/v/red-lion" });
  });

  it.each([
    ["true", { indexable: true }],
    ["null (the server's read failed)", { indexable: null }],
    ["absent (an older server)", {}],
    ["not a boolean: 0", { indexable: 0 }],
    ["not a boolean: \"false\"", { indexable: "false" }],
  ])("adds no robots tag when indexable is %s", async (_name, extra) => {
    getCardEntity.mockResolvedValue(card(extra));

    expect(await build()).not.toHaveProperty("robots");
  });

  it.each([
    ["a missing page", new BccApiError("bcc_not_found", "Not found.", 404, null, null)],
    ["a server error", new BccApiError("bcc_internal_error", "Broke.", 500, null, null)],
    ["a network failure", new TypeError("fetch failed")],
  ])("adds no robots tag after %s", async (_name, err) => {
    getCardEntity.mockRejectedValue(err);

    expect(await build()).not.toHaveProperty("robots");
  });

  it("leaves a creator page alone: the server judges no creator page", async () => {
    getCardEntity.mockResolvedValue(card({ indexable: false }));

    expect(await build("creator")).not.toHaveProperty("robots");
  });

  it("leaves the layout's own tag in place off the indexable deployment", async () => {
    onIndexableSite.mockReturnValue(false);
    getCardEntity.mockResolvedValue(card({ indexable: false }));

    expect(await build()).not.toHaveProperty("robots");
  });
});
