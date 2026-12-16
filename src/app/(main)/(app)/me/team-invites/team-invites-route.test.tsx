/**
 * The invites route's server shell: signed-in only, with the way back
 * carried through login. The shell runs for real; its client list is
 * found in the returned tree, not rendered.
 */

import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: { bccToken: "t" } as { bccToken: string } | null }));
const REDIRECT = vi.hoisted(() => new Error("NEXT_REDIRECT"));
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
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

import { MyTeamInvites } from "@/components/validator-team/MyTeamInvites";

import MyTeamInvitesPage from "./page";

afterEach(() => {
  redirect.mockClear();
  session.value = { bccToken: "t" };
});

function has(node: ReactNode, type: unknown): boolean {
  if (Array.isArray(node)) return node.some((child) => has(child, type));
  if (!isValidElement<{ children?: ReactNode }>(node)) return false;
  return (node as ReactElement).type === type || has(node.props.children, type);
}

describe("/me/team-invites", () => {
  it("a signed-in member gets the invites list", async () => {
    expect(has(await MyTeamInvitesPage(), MyTeamInvites)).toBe(true);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("anonymous viewers go through login and come back here", async () => {
    session.value = null;
    await expect(MyTeamInvitesPage()).rejects.toBe(REDIRECT);
    expect(redirect).toHaveBeenCalledWith(`/login?callbackUrl=${encodeURIComponent("/me/team-invites")}`);
  });
});
