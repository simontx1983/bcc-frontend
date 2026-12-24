/**
 * The composer's text fields grow with their text. The browser does it
 * (`field-sizing`), which jsdom has no layout for: these cases hold what the
 * browser needs, and that a browser without it keeps today's field.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useGiphyIntegration", () => ({
  useGiphyIntegration: () => ({ data: { enabled: false }, isLoading: false, error: null }),
}));
vi.stubGlobal("matchMedia", (media: string) => ({
  matches: false,
  media,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

import { Composer, type ComposerProps } from "@/components/composer/Composer";

afterEach(cleanup);

function field(id: string, props: ComposerProps): HTMLTextAreaElement {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Composer {...props} />
    </QueryClientProvider>,
  );
  const el = document.getElementById(id);
  if (!(el instanceof HTMLTextAreaElement)) throw new Error(`no field #${id}`);
  return el;
}

describe("the composer's text fields grow with their text", () => {
  it.each<{ name: string; id: string; rows: number; min: string; max: string[]; props: ComposerProps }>([
    {
      name: "a post",
      id: "composer-status-content",
      rows: 3,
      min: "min-h-[3lh]",
      // Six lines on a phone, so that Post stays above the keyboard.
      max: ["max-h-[6lh]", "sm:max-h-[40dvh]"],
      props: { variant: "inline", startExpanded: true },
    },
    {
      name: "a post in the review window",
      id: "composer-modal-status-content",
      rows: 3,
      min: "min-h-[calc(3lh+18px)]",
      max: ["max-h-[40dvh]"],
      props: { variant: "modal", defaultMode: "status" },
    },
    {
      name: "a review",
      id: "composer-review-body",
      rows: 6,
      min: "min-h-[calc(6lh+18px)]",
      max: ["max-h-[40dvh]"],
      props: { variant: "modal", defaultMode: "review", reviewTargetId: 7, reviewTargetName: "Sample Node" },
    },
  ])("$name: starts at $rows lines, grows, and scrolls at its limit", ({ id, rows, min, max, props }) => {
    const el = field(id, props);
    expect(el).toHaveClass("[field-sizing:content]", min, ...max);
    // Without `field-sizing` the browser goes by `rows`, as before.
    expect(el.rows).toBe(rows);
    // Nothing fixes the height, and nothing hides what is past the limit.
    expect(el.className).not.toMatch(/(?:^|\s)(?:[a-z-]+:)*(?:h-|overflow-(?:y-)?hidden)/);
  });
});
