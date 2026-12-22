/**
 * The photo description is saved to the photo that was just posted, and to
 * no other. The real submit hook, mutations and API client run; only
 * `fetch` is stubbed, with response TEXT, so the id goes through the real
 * JSON parse on its way to the request path.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  getSession: () => Promise.resolve(null),
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

import { useInlineComposerSubmit } from "@/components/composer/useComposerSubmit";

const NOT_SAVED = /we couldn't save your alt text/;

let photoIdJson = "";
const patches: string[] = [];
const events: string[] = [];

beforeEach(() => {
  patches.length = 0;
  events.length = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (init?.method === "PATCH") patches.push(path);
    const body =
      init?.method === "PATCH"
        ? '{"data":{"pho_id":"1","alt":"A rig"},"_meta":{"version":"v1"}}'
        : `{"data":{"ok":true,"feed_id":"feed_6","post_id":5,"act_id":6,"photo_id":${photoIdJson}},"_meta":{"version":"v1"}}`;
    return Promise.resolve(new Response(body, { status: 200, headers: { "Content-Type": "application/json" } }));
  });
});

afterEach(() => vi.restoreAllMocks());

async function postPhoto(sentAs: string, altText = " A rig ") {
  photoIdJson = sentAs;
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const { result } = renderHook(
    () =>
      useInlineComposerSubmit({
        groupId: undefined,
        visibility: "members_only",
        hallFeed: undefined,
        pageId: undefined,
        altText,
        onStatusSuccess: () => undefined,
        onPhotoSuccess: (actId) => events.push(`posted ${actId}`),
        onGifSuccess: () => undefined,
        onError: (message) => events.push(message),
      }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  act(() =>
    result.current.submit({
      trimmed: "",
      attachedFile: new File(["x"], "p.png", { type: "image/png" }),
      selectedGif: null,
    }),
  );
  await waitFor(() => expect(events).toContain("posted 6"));
  await waitFor(() => expect(result.current.isPending).toBe(false));
}

describe("the description of a new photo", () => {
  it("goes to the exact photo when the server sends its id as text", async () => {
    await postPhoto('"4000000000000000007"');

    await waitFor(() => expect(patches).toEqual(["/wp-json/bcc/v1/photos/4000000000000000007/alt"]));
    expect(events).toEqual(["posted 6"]);
  });

  it("is not sent when the id came as a number too large to be exact; the author is told", async () => {
    await postPhoto("4000000000000000007");

    expect(patches).toEqual([]);
    expect(events).toEqual(["posted 6", expect.stringMatching(NOT_SAVED)]);
  });

  it("still goes to a photo with a small numeric id", async () => {
    await postPhoto("312");

    await waitFor(() => expect(patches).toEqual(["/wp-json/bcc/v1/photos/312/alt"]));
    expect(events).toEqual(["posted 6"]);
  });

  it("says nothing when there is no description to save", async () => {
    await postPhoto("4000000000000000007", "  ");

    expect(patches).toEqual([]);
    expect(events).toEqual(["posted 6"]);
  });
});
