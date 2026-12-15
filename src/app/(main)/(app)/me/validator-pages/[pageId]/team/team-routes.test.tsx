/**
 * The team route's server shell: signed-in only, with the way back
 * carried through login; a page id that isn't a positive whole number is
 * a 404. The shell runs for real; its client screen is found in the
 * returned tree, not rendered.
 */

import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: { bccToken: "t" } as { bccToken: string } | null }));
const REDIRECT = vi.hoisted(() => new Error("NEXT_REDIRECT"));
const NOT_FOUND = vi.hoisted(() => new Error("NEXT_NOT_FOUND"));
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw REDIRECT;
  }),
);

vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  redirect,
  notFound: () => {
    throw NOT_FOUND;
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

import { ValidatorTeamScreen } from "@/components/validator-team/ValidatorTeamScreen";

import ValidatorTeamPage from "./page";

afterEach(() => {
  redirect.mockClear();
  session.value = { bccToken: "t" };
});

/** The first element of `type` in a server component's returned tree. */
function find(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = find(child, type);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return null;
  if (node.type === type) return node as ReactElement<Record<string, unknown>>;
  return find(node.props.children, type);
}

const team = (pageId: string) => ValidatorTeamPage({ params: Promise.resolve({ pageId }) });

describe("/me/validator-pages/[pageId]/team", () => {
  it("hands the screen the page id", async () => {
    expect(find(await team("40"), ValidatorTeamScreen)?.props).toEqual({ pageId: 40 });
  });

  it.each(["abc", "0", "-3", "4.2", "040", "1e3", " 7"])("page id %s is a 404", async (raw) => {
    await expect(team(raw)).rejects.toBe(NOT_FOUND);
  });

  it("anonymous viewers go through login and come back to the same team", async () => {
    session.value = null;
    await expect(team("40")).rejects.toBe(REDIRECT);
    expect(redirect).toHaveBeenCalledWith(
      `/login?callbackUrl=${encodeURIComponent("/me/validator-pages/40/team")}`,
    );
  });
});
