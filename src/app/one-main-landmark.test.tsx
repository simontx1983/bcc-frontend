/**
 * One <main> per page, and a skip link to it (UI audit B-07 and B-08).
 *
 * Before: AppShell rendered a <main> and 27 pages and components inside it
 * rendered another, so app pages had two nested main landmarks. Landing,
 * auth, legal and 404 pages had none. No skip link existed, so keyboard
 * users crossed a dozen header and sidebar stops before any content.
 *
 * Now each shell renders exactly one <main id="main" tabIndex={-1}>:
 * AppShell, MinimalShell (auth), the legal and marketing layouts, and the
 * two standalone pages (AppErrorPage's full-page form, NotFoundContent).
 * Pages inside a shell render a plain wrapper. The root layout's first
 * focusable element is "Skip to content", pointing at #main.
 *
 * The scan parses JSX with the TypeScript compiler, so a comment that
 * mentions <main> is not counted.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

// The post-page layout's desktop branch mounts the real chrome; only its
// phone branch is rendered here.
vi.mock("@/components/layout/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/MobileShell", () => ({ MobileShell: () => null }));
vi.mock("@/components/celebration/CelebrationGate", () => ({ CelebrationGate: () => null }));
// For the post-page error boundary rendered inside that layout.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsException: vi.fn() }));
vi.mock("@/lib/theme", () => ({
  applyTheme: vi.fn(),
  getStoredTheme: () => "dark",
  getStoredAccent: () => "primary",
}));

const { MinimalShell } = await import("@/components/layout/shells/MinimalShell");
const { default: DetailLayout } = await import("@/app/(main)/(detail)/layout");
const { default: DetailShellError } = await import("@/app/(main)/(detail)/error");

afterEach(cleanup);

// MinimalShell reveals its footer with an IntersectionObserver; jsdom has none.
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
} as unknown as typeof IntersectionObserver;

const ROOT = process.cwd();
const SRC = resolve(ROOT, "src");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

/** Every JSX <main> opening tag in a file, as its attribute names and values. */
function mainTags(file: string): Array<Record<string, string>> {
  const sf = ts.createSourceFile(file, readFileSync(file, "utf-8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: Array<Record<string, string>> = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(sf) === "main") {
      const attrs: Record<string, string> = {};
      for (const a of node.attributes.properties) {
        if (ts.isJsxAttribute(a)) attrs[a.name.getText(sf)] = a.initializer?.getText(sf) ?? "true";
      }
      found.push(attrs);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

const SHELLS = [
  "src/app/(legal)/layout.tsx",
  "src/app/(main)/(detail)/layout.tsx",
  "src/app/(main)/(marketing)/layout.tsx",
  "src/components/errors/AppErrorPage.tsx",
  "src/components/errors/NotFoundContent.tsx",
  "src/components/layout/AppShell.tsx",
  "src/components/layout/shells/MinimalShell.tsx",
];

describe("one <main> per page", () => {
  const all = walk(SRC).map((f) => ({ file: rel(f), tags: mainTags(f) })).filter((x) => x.tags.length > 0);

  it("only the shells render <main>", () => {
    expect(all.map((x) => x.file).sort()).toEqual(SHELLS);
  });

  it("each shell renders exactly one, as the skip link's target", () => {
    for (const { file, tags } of all) {
      expect(tags, file).toHaveLength(1);
      expect(tags[0]?.["id"], file).toBe('"main"');
      expect(tags[0]?.["tabIndex"], file).toBe("{-1}");
    }
  });

  it("the parser sees JSX, not comments that mention <main>", () => {
    expect(mainTags(resolve(SRC, "app/layout.tsx"))).toEqual([]);
  });
});

describe("the skip link", () => {
  const layout = readFileSync(resolve(SRC, "app/layout.tsx"), "utf-8");
  const css = readFileSync(resolve(SRC, "app/globals.css"), "utf-8");

  it("is in the root layout, before the app's own controls, pointing at #main", () => {
    const link = layout.indexOf('<a href="#main" className="bcc-skip-link">');
    expect(link).toBeGreaterThan(-1);
    expect(link).toBeLessThan(layout.indexOf("<Providers"));
    expect(layout).toMatch(/className="bcc-skip-link">\s*Skip to content\s*<\/a>/);
  });

  it("is off-screen until it takes focus, then shown above the preloader", () => {
    const rule = css.slice(css.indexOf(".bcc-skip-link {"), css.indexOf(".bcc-skip-link:focus"));
    expect(rule).toMatch(/transform:\s*translateY\(-200%\)/);
    expect(rule).toMatch(/z-index:\s*10000/);
    expect(rule).toMatch(/min-height:\s*44px/);
    expect(css).toMatch(/\.bcc-skip-link:focus\s*\{\s*transform:\s*none;/);
  });
});

describe("MinimalShell (auth pages)", () => {
  it("wraps the page in its one <main>, with the footer outside it", () => {
    render(
      <MinimalShell>
        <h1>Sign in</h1>
      </MinimalShell>,
    );
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toContainElement(screen.getByRole("heading", { name: "Sign in" }));
    expect(main.querySelector("footer")).toBeNull();
    expect(document.querySelector("footer")).not.toBeNull();
  });
});

describe("the post-page layout on a phone (no AppShell on that branch)", () => {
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

  it("holds the page's one <main>, so the skip link has a target", () => {
    const { container } = render(
      <DetailLayout>
        <p>A post</p>
      </DetailLayout>,
    );
    const mains = container.querySelectorAll("main");
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main");
    expect(mains[0]).toContainElement(screen.getByText("A post"));
  });

  it("still has exactly one <main> when the post's error boundary renders inside it", () => {
    const error = new Error("boom");
    const { container } = render(
      <DetailLayout>
        <DetailShellError error={error} reset={vi.fn()} />
      </DetailLayout>,
    );
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /reload this page/i })).toBeInTheDocument();
  });
});
