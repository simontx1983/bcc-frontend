// @vitest-environment node
/**
 * Where an event is filed: live, staging, preview or local, and "production"
 * whenever the build can't tell. The second half starts the three real config
 * files and reads what they hand to Sentry.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sentryEnvironment } from "@/lib/sentry/environment";

type Vars = Partial<
  Record<
    | "NODE_ENV"
    | "VERCEL_ENV"
    | "VERCEL_TARGET_ENV"
    | "NEXT_PUBLIC_VERCEL_ENV"
    | "NEXT_PUBLIC_VERCEL_TARGET_ENV",
    string
  >
>;

function setVars(vars: Vars): void {
  for (const name of [
    "VERCEL_ENV",
    "VERCEL_TARGET_ENV",
    "NEXT_PUBLIC_VERCEL_ENV",
    "NEXT_PUBLIC_VERCEL_TARGET_ENV",
  ] as const) {
    vi.stubEnv(name, vars[name]);
  }
  vi.stubEnv("NODE_ENV", (vars.NODE_ENV ?? "production") as "production");
}

const server = (env: string, target: string): Vars => ({ VERCEL_ENV: env, VERCEL_TARGET_ENV: target });
const browser = (env: string, target: string): Vars => ({
  NEXT_PUBLIC_VERCEL_ENV: env,
  NEXT_PUBLIC_VERCEL_TARGET_ENV: target,
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sentryEnvironment", () => {
  it.each([
    ["server", server],
    ["browser", browser],
  ])("names live, staging and a preview in the %s", (_where, vars) => {
    setVars(vars("production", "production"));
    expect(sentryEnvironment()).toBe("production");
    setVars(vars("preview", "staging"));
    expect(sentryEnvironment()).toBe("staging");
    setVars(vars("preview", "preview"));
    expect(sentryEnvironment()).toBe("preview");
  });

  it("names a local run", () => {
    setVars({ NODE_ENV: "development" });
    expect(sentryEnvironment()).toBe("development");
    setVars({ NODE_ENV: "test" });
    expect(sentryEnvironment()).toBe("test");
    setVars({ VERCEL_ENV: "development" });
    expect(sentryEnvironment()).toBe("development");
  });

  it("the live site stays production whatever the target says", () => {
    setVars({ VERCEL_ENV: "production", VERCEL_TARGET_ENV: "staging" });
    expect(sentryEnvironment()).toBe("production");
  });

  it("another custom environment, or none named, is a preview", () => {
    setVars(server("preview", "something-else"));
    expect(sentryEnvironment()).toBe("preview");
    setVars({ VERCEL_ENV: "preview" });
    expect(sentryEnvironment()).toBe("preview");
  });

  it("says production when the build can't tell", () => {
    setVars({});
    expect(sentryEnvironment()).toBe("production");
    setVars({ VERCEL_ENV: "", VERCEL_TARGET_ENV: "" });
    expect(sentryEnvironment()).toBe("production");
    setVars({ VERCEL_ENV: "a-new-word", NODE_ENV: "development" });
    expect(sentryEnvironment()).toBe("production");
    setVars({ VERCEL_TARGET_ENV: "staging" });
    expect(sentryEnvironment()).toBe("production");
  });
});

describe("the three config files", () => {
  const init = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    init.mockReset();
    vi.doMock("@sentry/nextjs", () => ({
      init,
      getClient: () => undefined,
      requestDataIntegration: () => ({}),
      captureRouterTransitionStart: () => undefined,
    }));
    vi.doMock("@/lib/analytics/posthog", () => ({ initAnalytics: () => undefined }));
  });
  afterEach(() => {
    vi.doUnmock("@sentry/nextjs");
    vi.doUnmock("@/lib/analytics/posthog");
  });

  it.each([
    ["server", server, () => import("../../../sentry.server.config")],
    ["edge", server, () => import("../../../sentry.edge.config")],
    ["browser", browser, () => import("@/instrumentation-client")],
  ])("%s: staging is filed as staging, live as production", async (_name, vars, load) => {
    setVars(vars("preview", "staging"));
    await load();
    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.lastCall?.[0]).toMatchObject({ environment: "staging" });

    vi.resetModules();
    setVars(vars("production", "production"));
    await load();
    expect(init).toHaveBeenCalledTimes(2);
    expect(init.mock.lastCall?.[0]).toMatchObject({ environment: "production" });
  });
});
