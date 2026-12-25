import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A resend first asks the list whether the comment had arrived. The comment
 * is sent only for the member who wrote it, so it is not sent when that
 * member's session ends during the question, or when the browser is signed in
 * as somebody else and this tab hasn't been told. The real hook and the real
 * API client; only `fetch` and the session are stand-ins.
 */

const session = vi.hoisted(() => ({ id: "7" }));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://bcc.test", NEXT_PUBLIC_BCC_API_URL: "https://bcc.test" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: session.id } } }),
  getSession: async () => ({
    user: { id: session.id },
    bccToken: `token-${session.id}`,
    bccTokenExpiresAt: Date.now() + 10_000_000,
  }),
}));

import { UnclearSendError, useCreateCommentMutation } from "@/hooks/useComments";
import { StaleViewerError } from "@/lib/api/client";
import { __resetSessionIdentityForTests, noteEstablishedViewer } from "@/lib/auth/session-identity";
import {
  __resetSessionBoundaryForTests,
  purgeViewerState,
  registerSessionTeardown,
} from "@/lib/auth/session-boundary";

const RESEND = { feed_id: "feed_1", body: "My comment", earlier: { at: Date.now(), known: [] } };

let client: QueryClient;
let requests: { method: string; authorization: string | null }[];
let answerList: () => void;

beforeEach(() => {
  session.id = "7";
  // What the app notes when the page opens (SessionBoundaryBridge).
  noteEstablishedViewer("7");
  client = new QueryClient();
  requests = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    requests.push({ method, authorization: new Headers(init.headers).get("authorization") });
    if (method === "GET") {
      await new Promise<void>((resolve) => {
        answerList = resolve;
      });
    }
    return new Response(JSON.stringify({ data: { items: [], next_cursor: null }, _meta: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  registerSessionTeardown({
    purgeQueryCache: () => client.clear(),
    purgeViewerStorage: () => "cleared",
  } as unknown as Parameters<typeof registerSessionTeardown>[0]);
});

afterEach(() => {
  __resetSessionBoundaryForTests();
  __resetSessionIdentityForTests();
  vi.unstubAllGlobals();
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

/** Presses "send again" and stops while the list is being asked. */
async function resendAndWaitForTheQuestion() {
  const { result } = renderHook(() => useCreateCommentMutation(), { wrapper });
  let ended: "sent" | "not sent" | null = null;
  act(() => {
    result.current.mutateAsync(RESEND).then(
      () => (ended = "sent"),
      () => (ended = "not sent"),
    );
  });
  await waitFor(() => expect(requests.map((r) => r.method)).toEqual(["GET"]));
  return { ended: () => ended };
}

describe("a resend belongs to the member who wrote it", () => {
  it("sends nothing when another member is signed in by the time the list answers", async () => {
    const resend = await resendAndWaitForTheQuestion();
    act(() => {
      session.id = "8";
      purgeViewerState();
      answerList();
    });
    await waitFor(() => expect(resend.ended()).toBe("not sent"));
    expect(requests.map((r) => r.method)).toEqual(["GET"]);
  });

  it("sends nothing when the sign-in is another member's and this tab wasn't told", async () => {
    const resend = await resendAndWaitForTheQuestion();
    act(() => {
      session.id = "8";
      answerList();
    });
    await waitFor(() => expect(resend.ended()).toBe("not sent"));
    expect(requests.map((r) => r.method)).toEqual(["GET"]);
  });

  it("sends a first try only for its writer too, and doesn't call it unclear", async () => {
    const { result } = renderHook(() => useCreateCommentMutation(), { wrapper });
    session.id = "8";
    let error: unknown = null;
    await act(async () => {
      await result.current
        .mutateAsync({ feed_id: "feed_1", body: "My comment" })
        .catch((err: unknown) => (error = err));
    });
    expect(error).toBeInstanceOf(StaleViewerError);
    expect(error).not.toBeInstanceOf(UnclearSendError);
    expect(requests).toEqual([]);
  });

  it("sends it once, as the same member, when nothing changed", async () => {
    const resend = await resendAndWaitForTheQuestion();
    act(() => answerList());
    await waitFor(() => expect(resend.ended()).toBe("sent"));
    expect(requests).toEqual([
      { method: "GET", authorization: "Bearer token-7" },
      { method: "POST", authorization: "Bearer token-7" },
    ]);
  });
});
