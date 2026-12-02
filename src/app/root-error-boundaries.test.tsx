/**
 * The root error boundaries (UI audit B-05): `app/error.tsx` and
 * `app/global-error.tsx`. Before them, a server or render throw with no
 * nearer boundary showed a blank page or Next's bare default.
 *
 * Both render `AppErrorPage`. These pin, for each file:
 *   - the branded page in ONE `<main>`: heading, a fixed message, the
 *     reload control and the exit;
 *   - Retry re-attempts: `router.refresh()` AND `reset()`. Asserting
 *     `reset()` alone would pass against a Retry that re-requests nothing
 *     (see profile-error-boundary.test.tsx for that defect);
 *   - none of the error's own text or digest reaches the page;
 *   - the error goes to the existing reporters (Sentry, and the analytics
 *     capture, which is consent-gated inside its own module), once;
 *   - the stored theme is synced on mount, and a storage failure doesn't
 *     take the page down;
 *   - global-error renders its own `<html>` and `<body>`, with the root
 *     layout's theme attributes.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import { APP_ERROR_MESSAGE } from "@/components/errors/AppErrorPage";

import RootError from "./error";
import GlobalError from "./global-error";

const SECRET = "internal detail that must never render";
const DIGEST = "987654321";

function failure() {
  return Object.assign(new Error(SECRET), { digest: DIGEST });
}

// jsdom has no matchMedia; the theme sync reads it when nothing is stored.
// Stubbed, so the normal path runs and only the storage test exercises the
// page's catch.
beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  refresh.mockReset();
  captureException.mockReset();
  captureAnalyticsException.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-accent");
});

const BOUNDARIES = [
  ["app/error.tsx", RootError],
  ["app/global-error.tsx", GlobalError],
] as const;

describe.each(BOUNDARIES)("%s", (_name, Boundary) => {
  it("renders the branded page in one main landmark: heading, message, reload, exit", () => {
    render(<Boundary error={failure()} reset={vi.fn()} />);

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
    const main = mains[0]!;
    expect(main).toHaveAttribute("data-bcc-no-preloader", "");
    expect(within(main).getByRole("heading", { level: 1, name: /this page didn.t load/i })).toBeInTheDocument();
    expect(within(main).getByRole("alert")).toHaveTextContent(APP_ERROR_MESSAGE);
    expect(within(main).getByRole("button", { name: /reload this page/i })).toBeInTheDocument();
    expect(within(main).getByRole("link", { name: "Back to the Floor" })).toHaveAttribute("href", "/");
  });

  it("Reload re-runs the server render and resets the boundary", () => {
    const reset = vi.fn();
    render(<Boundary error={failure()} reset={reset} />);

    screen.getByRole("button", { name: /reload this page/i }).click();

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("shows none of the error's own text or digest", () => {
    render(<Boundary error={failure()} reset={vi.fn()} />);
    const text = document.body.textContent ?? "";
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(DIGEST);
  });

  it("reports the error once, to Sentry and the analytics capture", () => {
    const error = failure();
    render(<Boundary error={error} reset={vi.fn()} />);
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(error);
    expect(captureAnalyticsException).toHaveBeenCalledTimes(1);
    expect(captureAnalyticsException).toHaveBeenCalledWith(error);
  });

  it("syncs the viewer's stored theme and accent on mount", () => {
    window.localStorage.setItem("bcc-theme", "light");
    window.localStorage.setItem("bcc-accent", "secondary");
    render(<Boundary error={failure()} reset={vi.fn()} />);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement).toHaveAttribute("data-accent", "secondary");
  });

  it("still renders when storage throws (the theme sync is best-effort)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    render(<Boundary error={failure()} reset={vi.fn()} />);
    expect(screen.getByRole("button", { name: /reload this page/i })).toBeInTheDocument();
  });
});

describe("app/global-error.tsx's document", () => {
  it("renders its own <html> and <body>, with the root layout's theme attributes", () => {
    const html = renderToStaticMarkup(<GlobalError error={failure()} reset={vi.fn()} />);
    // React's server renderer adds an empty <head> of its own.
    expect(html).toMatch(
      /^<html lang="en" data-theme="dark" data-accent="primary" style="background-color:var\(--bcc-night\)">(<head><\/head>)?<body>/,
    );
    expect(html).toMatch(/<\/body><\/html>$/);
    expect(html.match(/<main\b/g)).toHaveLength(1);
    expect(html).not.toContain(SECRET);
  });
});
