// @vitest-environment node

/**
 * The harness runs with NODE_ENV=test, whatever the shell has.
 *
 * An inherited NODE_ENV=production loads React's production build and makes
 * Vite treat test files as browser code. Whole suites then fail, and a
 * mutation run that reads "non-zero exit = killed" counts every mutant as
 * killed. `vitest.config.ts` pins NODE_ENV, and this file checks the pin two
 * ways:
 *  - the running suite sees "test" and React's development build; that fails
 *    loudly when a run starts under production without the pin;
 *  - loading the config under a stubbed production sets "test"; that fails
 *    in CI too, where NODE_ENV is unset, if the pin is removed.
 */

import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the test environment", () => {
  it('runs with NODE_ENV="test"', () => {
    expect(
      process.env.NODE_ENV,
      'NODE_ENV must be "test" inside vitest; vitest.config.ts pins it',
    ).toBe("test");
  });

  it("loads React's development build (production has no act)", () => {
    expect(typeof React.act, "React.act is missing: React's production build loaded").toBe(
      "function",
    );
  });

  it("vitest.config.ts sets NODE_ENV to test even when the shell says production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    await import("../../vitest.config");
    expect(process.env.NODE_ENV).toBe("test");
  });
});
