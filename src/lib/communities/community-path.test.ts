/**
 * One link rule for a community's page: the slug goes in as the server sends
 * it. Every other spelling in the source would name another address.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { communityPath } from "./community-path";

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/u.test(entry.name) && !/\.test\.tsx?$/u.test(entry.name) ? [path] : [];
  });
}

describe("communityPath", () => {
  it.each(["akash-hall", "node_runners", "_underscore-first", "solana-%f0%9f%9a%80", "%d1%83%d0%b7%d0%b5%d0%bb"])(
    "puts %s in as it is",
    (slug) => {
      expect(communityPath(slug)).toBe(`/communities/${slug}`);
    },
  );

  it("is the only place that builds the address", () => {
    const files = sources(join(process.cwd(), "src"));
    expect(files.length).toBeGreaterThan(500);
    const others = files.filter(
      (path) => !path.endsWith("community-path.ts") && readFileSync(path, "utf8").includes("`/communities/${"),
    );
    expect(others).toEqual([]);
  });
});
