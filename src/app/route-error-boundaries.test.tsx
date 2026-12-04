/**
 * Errors inside the app shell keep the shell.
 *
 * #494 gave the app a root `app/error.tsx` and a real `global-error.tsx`
 * (pinned in `root-error-boundaries.test.tsx`). Those replace the whole
 * page, chrome included. A throw in any route inside the app shell, such
 * as the /communities outage (#470), still reached them, because only
 * `/u/[handle]` had a boundary inside the shell.
 *
 * Pinned here:
 * - `(main)/(app)/error.tsx`, and `(main)/(detail)/error.tsx` on desktop,
 *   render `AppErrorPage` in its in-shell form: the same heading, message,
 *   reload with its warning, and way home, but no `<main>` of its own
 *   (the shell holds the page's one) and no theme sync (the shell already
 *   applied it). They recover like every boundary (refresh and reset,
 *   once per failure), report to Sentry and the analytics capture, and
 *   show none of the error's own text;
 * - on a phone the detail layout has no shell but holds the page's
 *   `<main>` itself (#500), so its boundary renders no `<main>` there
 *   either, and does the theme sync nothing else on that branch does;
 * - every layout that mounts the app shell has an `error.tsx` beside it,
 *   so a new shell layout can't ship without one;
 * - the root boundaries exist, and every boundary is a client component.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { cleanup, fireEvent, render, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const captureException = vi.fn();
vi.mock("@sentry/nextjs", () => ({
  captureException: (...a: unknown[]) => captureException(...a),
}));

const captureAnalyticsException = vi.fn();
vi.mock("@/lib/analytics/posthog", () => ({
  captureAnalyticsException: (...a: unknown[]) => captureAnalyticsException(...a),
}));

const applyTheme = vi.fn();
vi.mock("@/lib/theme", () => ({
  applyTheme: (...a: unknown[]) => applyTheme(...a),
  getStoredTheme: () => "dark",
  getStoredAccent: () => "primary",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import AppShellError from "@/app/(main)/(app)/error";
import DetailShellError from "@/app/(main)/(detail)/error";
import { APP_ERROR_MESSAGE } from "@/components/errors/AppErrorPage";

type Boundary = ComponentType<{ error: Error & { digest?: string }; reset: () => void }>;

const IN_SHELL: ReadonlyArray<[string, Boundary]> = [
  ["(main)/(app)/error.tsx", AppShellError],
  ["(main)/(detail)/error.tsx", DetailShellError],
];

beforeEach(() => {
  refresh.mockReset();
  captureException.mockReset();
  captureAnalyticsException.mockReset();
  applyTheme.mockReset();
});
afterEach(cleanup);

function failure(): Error & { digest?: string } {
  const e: Error & { digest?: string } = new Error("internal detail: upstream 503 from groups/discovery");
  e.digest = "digest-1234";
  return e;
}

describe.each(IN_SHELL)("%s", (_file, Boundary) => {
  it("renders the error card without a <main> of its own", () => {
    const { container } = render(<Boundary error={failure()} reset={vi.fn()} />);
    const ui = within(container);
    expect(ui.getByRole("heading", { level: 1 })).toHaveTextContent("This page didn’t load");
    expect(ui.getByRole("alert")).toHaveTextContent(APP_ERROR_MESSAGE);
    const reload = ui.getByRole("button", { name: /reload this page/i });
    expect(reload.getAttribute("aria-describedby")).toBe(ui.getByTestId("app-error-reload-warning").id);
    expect(ui.getByRole("link", { name: "Back to the Floor" })).toHaveAttribute("href", "/");
    expect(container.querySelector("main")).toBeNull();
    expect(container.querySelector("[data-bcc-no-preloader]")).not.toBeNull();
  });

  it("leaves the theme to the shell", () => {
    render(<Boundary error={failure()} reset={vi.fn()} />);
    expect(applyTheme).not.toHaveBeenCalled();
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

  it("reports the error and shows none of its own text", () => {
    const error = failure();
    const { container } = render(<Boundary error={error} reset={vi.fn()} />);
    expect(captureException).toHaveBeenCalledWith(error);
    expect(captureAnalyticsException).toHaveBeenCalledWith(error);
    expect(container.textContent).not.toContain("internal detail");
    expect(container.textContent).not.toContain("digest-1234");
  });
});

describe("(main)/(detail)/error.tsx on a phone", () => {
  // At ≤ 599px the detail layout renders bare: no header and no AppShell,
  // but its own <main> (#500). The boundary adds no second one, and syncs
  // the theme that nothing else on that branch applies.
  const desktopWidth = window.innerWidth;
  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 390 });
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 599px)" && window.innerWidth <= 599,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: desktopWidth });
  });

  it("renders no <main> of its own, and syncs the theme", () => {
    const { container } = render(<DetailShellError error={failure()} reset={vi.fn()} />);
    expect(container.querySelector("main")).toBeNull();
    expect(applyTheme).toHaveBeenCalledTimes(1);
    expect(within(container).getByRole("button", { name: /reload this page/i })).toBeInTheDocument();
  });

  it("the app-shell boundary stays in the shell at the same width", () => {
    const { container } = render(<AppShellError error={failure()} reset={vi.fn()} />);
    expect(container.querySelector("main")).toBeNull();
    expect(applyTheme).not.toHaveBeenCalled();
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
  const rel = (p: string) => relative(APP, p).split("\\").join("/");
  const shellLayouts = walk(APP).filter(
    (p) => p.endsWith("layout.tsx") && /from "@\/components\/layout\/AppShell"/.test(readFileSync(p, "utf-8")),
  );

  it("finds the layouts that mount the app shell", () => {
    expect(shellLayouts.map(rel).sort()).toEqual(["(main)/(app)/layout.tsx", "(main)/(detail)/layout.tsx"]);
  });

  it("every app-shell layout has an error.tsx beside it", () => {
    for (const layout of shellLayouts) {
      expect(existsSync(join(dirname(layout), "error.tsx")), rel(layout)).toBe(true);
    }
  });

  it("the root boundaries exist, and every boundary is a client component", () => {
    expect(existsSync(join(APP, "error.tsx"))).toBe(true);
    expect(existsSync(join(APP, "global-error.tsx"))).toBe(true);
    const files = walk(APP).filter((p) => /(^|[\\/])(global-)?error\.tsx$/.test(p));
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const f of files) {
      expect(readFileSync(f, "utf-8").startsWith('"use client";'), rel(f)).toBe(true);
    }
  });
});
