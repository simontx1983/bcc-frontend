/**
 * The line above a message to a claimed validator page names the operator by
 * handle. The page works with every form of `messaging.operator`: the handle
 * alone, a handle with more beside it (an earlier backend), and none.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/messages/new",
  useSearchParams: () => new URLSearchParams("to_page=8300&to_kind=validator"),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 1 } } }),
}));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/hooks/useMembers", () => ({
  useMembers: () => ({ data: undefined, isPending: false, isError: false, isFetching: false }),
}));

let messaging: unknown;
vi.mock("@/hooks/useCardEntity", () => ({
  useCardEntity: (kind: string, id: string | null) =>
    kind === "validator" && id === "8300"
      ? {
          data: {
            id: 8300,
            card_kind: "validator",
            name: "Anvil",
            handle: "anvil",
            crest: { image_url: null, initials: "AN" },
            permissions: { can_message: { allowed: true, unlock_hint: null, reason_code: null } },
            messaging,
          },
          isPending: false,
          isError: false,
          error: null,
        }
      : { data: undefined, isPending: false, isError: false, error: null },
}));

import NewMessagePage from "./page";

afterEach(() => cleanup());

function show(value: unknown) {
  messaging = value;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <NewMessagePage />
    </QueryClientProvider>,
  );
}

const LINE = "You're messaging @cosmosops, the verified operator of Anvil.";

describe("the operator line on a new message", () => {
  it("names the operator by handle", () => {
    show({ destination: "operator", operator: { handle: "cosmosops" } });
    expect(screen.getByText(LINE)).toBeInTheDocument();
  });

  it("shows nothing beside the handle when a backend sends more", () => {
    const { container } = show({ destination: "operator", operator: { handle: "cosmosops", name: "Cosmos Ops" } });
    expect(screen.getByText(LINE)).toBeInTheDocument();
    expect(container.textContent).not.toContain("Cosmos Ops");
  });

  it("leaves the line out when no operator is named, and the form still stands", () => {
    show({ destination: "operator", operator: null });
    expect(screen.queryByText(/verified operator/)).toBeNull();
    expect(screen.getByRole("heading", { name: "New message" })).toBeInTheDocument();
    expect(document.querySelector("form")).not.toBeNull();
  });
});
