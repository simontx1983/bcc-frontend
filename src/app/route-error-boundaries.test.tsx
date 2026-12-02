/**
 * Every route has an error boundary that keeps a way forward.
 *
 * Before this, only `/u/[handle]` had one. A server error anywhere else
 * fell through to `global-error.tsx`, which rendered Next's bare error
 * page: blank, with no navigation and no retry. During the /communities
 * outage (#470) that is all visitors saw.
 *
 * Pinned here:
 * - the three new boundaries render the same recovery as the profile one
 *   (a reload that re-runs the server render, latched to one attempt per
 *   failure, with its warning, plus a way home), report to Sentry, and
 *   show none of the error's own text;
 * - the root boundary brings its own `<main>`; the in-shell ones don't
 *   (the shell has one);
 * - every layout that mounts the app shell has an `error.tsx` beside it,
 *   so a new shell layout can't ship without one;
 * - `global-error.tsx` is a real page, not Next's bare `NextError`.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { cleanup, fireEvent, render, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const captureException = vi.fn();
vi.mock("@sentry/nextjs", () => ({
  captureException: (...a: unknown[]) => captureException(...a),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsException: vi.fn() }));

import AppRouteError from "@/app/(main)/(app)/error";
import DetailRouteError from "@/app/(main)/(detail)/error";
import RootRouteError from "@/app/error";
import GlobalError from "@/app/global-error";

type Boundary = ComponentType<{ error: Error & { digest?: string }; reset: () => void }>;

const BOUNDARIES: ReadonlyArray<[string, Boundary, boolean]> = [
  ["app/(main)/(app)/error.tsx", AppRouteError, false],
  ["app/(main)/(detail)/error.tsx", DetailRouteError, false],
  ["app/error.tsx", RootRouteError, true],
];

beforeEach(() => {
  refresh.mockReset();
  captureException.mockReset();
});
afterEach(cleanup);

function failure(): Error & { digest?: string } {
  const e: Error & { digest?: string } = new Error("internal detail: upstream 503 from groups/discovery");
  e.digest = "digest-1234";
  return e;
}

describe.each(BOUNDARIES)("%s", (_file, Boundary, standalone) => {
  it("says the page is unavailable, with a reload, its warning and a way home", () => {
    const { container } = render(<Boundary error={failure()} reset={vi.fn()} />);
    const ui = within(container);
    expect(ui.getByRole("alert")).toHaveTextContent("This page is temporarily unavailable. Try again shortly.");
    const reload = ui.getByRole("button", { name: /reload this page/i });
    const warning = ui.getByTestId("route-reload-warning");
    expect(reload.getAttribute("aria-describedby")).toBe(warning.id);
    expect(ui.getByRole("link", { name: "Back to the Floor" })).toHaveAttribute("href", "/");
    expect(container.querySelectorAll("main")).toHaveLength(standalone ? 1 : 0);
  });

  it("re-runs the server render once per failure, and again after a new failure", () => {
    const reset = vi.fn();
    const view = render(<Boundary error={failure()} reset={reset} />);
    const reload = within(view.container).getByRole("button", { name: /reload this page/i });
    fireEvent.click(reload);
    fireEvent.click(reload);
    fireEvent.click(reload);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(reload).not.toBeDisabled();

    view.rerender(<Boundary error={failure()} reset={reset} />);
    fireEvent.click(within(view.container).getByRole("button", { name: /reload this page/i }));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("reports to Sentry and shows none of the error's own text", () => {
    const error = failure();
    const { container } = render(<Boundary error={error} reset={vi.fn()} />);
    expect(captureException).toHaveBeenCalledWith(error);
    expect(container.textContent).not.toContain("internal detail");
    expect(container.textContent).not.toContain("digest-1234");
  });
});

describe("global-error.tsx", () => {
  const html = renderToStaticMarkup(<GlobalError error={failure()} />);

  it("is a real page with a reload and a way home", () => {
    expect(html).toContain("<title>Something went wrong · Blue Collar Crypto</title>");
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<main");
    expect(html).toMatch(/<h1[^>]*>Something went wrong<\/h1>/);
    expect(html).toMatch(/<p role="alert"/);
    expect(html).toMatch(/<button type="button"[^>]*>Reload the page<\/button>/);
    expect(html).toMatch(/<a href="\/"[^>]*>Back to the Floor<\/a>/);
  });

  it("shows none of the error's own text", () => {
    expect(html).not.toContain("internal detail");
    expect(html).not.toContain("digest-1234");
  });

  it("no longer renders Next's bare error page", () => {
    expect(readFileSync(resolve(process.cwd(), "src/app/global-error.tsx"), "utf-8")).not.toMatch(/from "next\/error"/);
  });
});

describe("boundary coverage", () => {
  const APP = resolve(process.cwd(), "src/app");
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p, out);
      else out.push(p);
    }
    return out;
  };
  const shellLayouts = walk(APP).filter(
    (p) => p.endsWith("layout.tsx") && /from "@\/components\/layout\/AppShell"/.test(readFileSync(p, "utf-8")),
  );

  it("finds the layouts that mount the app shell", () => {
    expect(shellLayouts.map((p) => relative(APP, p).split("\\").join("/")).sort()).toEqual([
      "(main)/(app)/layout.tsx",
      "(main)/(detail)/layout.tsx",
    ]);
  });

  it("every app-shell layout has an error.tsx beside it", () => {
    for (const layout of shellLayouts) {
      expect(existsSync(join(dirname(layout), "error.tsx")), relative(APP, layout)).toBe(true);
    }
  });

  it("the root has error.tsx and global-error.tsx, and every boundary is a client component", () => {
    const files = walk(APP).filter((p) => /(^|[\\/])(global-)?error\.tsx$/.test(p));
    expect(files.length).toBeGreaterThanOrEqual(5);
    expect(existsSync(join(APP, "error.tsx"))).toBe(true);
    for (const f of files) {
      expect(readFileSync(f, "utf-8").startsWith('"use client";'), relative(APP, f)).toBe(true);
    }
  });
});
