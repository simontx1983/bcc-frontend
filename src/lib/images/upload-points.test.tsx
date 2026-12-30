/**
 * Every place the site takes a picture, driven from the file input to the
 * request. An ordinary phone photo (8 MB, 12 megapixels) used to be refused
 * at each of them, by the page or by the server; now each sends a smaller
 * copy that fits that route's own limit.
 *
 * Real components and real hooks. Only the request itself and the canvas
 * half (jsdom has none) are stand-ins.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Client from "@/lib/api/client";
import type { Card, MemberProfile } from "@/lib/api/types";

const request = vi.hoisted(() => vi.fn());
const photo = vi.hoisted(() => ({ ready: Promise.resolve(), unreadable: false }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
}));
vi.mock("@/hooks/useGiphyIntegration", () => ({
  useGiphyIntegration: () => ({ data: { enabled: false }, isLoading: false, error: null }),
}));
vi.mock("@/lib/api/comment-endpoints", () => ({
  listComments: () => Promise.resolve({ items: [], next_cursor: null }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof Client>()),
  bccFetchAsClient: request,
}));
vi.mock("@/lib/images/browser-picture", () => ({
  openPicture: async () => {
    await photo.ready;
    if (photo.unreadable) throw new Error("can't read");
    return {
      width: 4032,
      height: 3024,
      draw: (w: number, h: number) => ({
        hasTransparency: () => false,
        encode: (type: string) => Promise.resolve(new Blob([new Uint8Array(Math.round(w * h * 0.25))], { type })),
        release: () => {},
      }),
      close: () => {},
    };
  },
}));

const { BodyPictureUpload } = await import("@/components/blog/BodyPictureUpload");
const { CoverImageUpload } = await import("@/components/blog/CoverImageUpload");
const { Crest } = await import("@/components/cards/Crest");
const { Composer } = await import("@/components/composer/Composer");
const { CommentDrawer } = await import("@/components/feed/CommentDrawer");
const { IdentityStep, initialIdentityDraft } = await import("@/components/onboarding/IdentityStep");
const { ProfileHero } = await import("@/components/settings/profile/ProfileHero");

const MB = 1024 * 1024;
const PROFILE = {
  id: 7, user_id: 7, handle: "welder", display_name: "Dale", bio: "", avatar_url: "",
  cover_photo_url: null, cover_photo_position: { x: 50, y: 50 },
} as unknown as MemberProfile;
const PAGE = {
  id: 77, name: "Anvil Validator", card_kind: "validator",
  crest: { initials: "AV", image_url: null, image_fallback_url: null },
} as unknown as Card;

function Identity() {
  const [draft, setDraft] = useState(() => initialIdentityDraft(PROFILE));
  return <IdentityStep draft={draft} onDraftChange={setDraft} onBack={() => {}} onDone={() => {}} />;
}

interface UploadPoint {
  file: string;
  ui: () => ReactElement;
  /** Which of the surface's file inputs. */
  input: number;
  path: string;
  field: string;
  maxBytes: number;
  /** What it says while the photo is prepared and sent. */
  busy: RegExp | null;
  /** What it says for a file the browser can't open. */
  unreadable: string;
  /** The button that sends, where picking doesn't send by itself. */
  send?: string;
}

const POINTS: Record<string, UploadPoint> = {
  "onboarding cover": {
    file: "components/onboarding/IdentityStep.tsx", ui: () => <Identity />, input: 0,
    path: "me/profile/cover", field: "cover", maxBytes: 5 * MB, busy: /^Uploading…$/,
    unreadable: "Cover photo must be JPEG, PNG, or WebP.",
  },
  "onboarding avatar": {
    file: "components/onboarding/IdentityStep.tsx", ui: () => <Identity />, input: 1,
    path: "me/profile/avatar", field: "avatar", maxBytes: 2 * MB, busy: /^Uploading…$/,
    unreadable: "Avatar must be JPEG, PNG, or WebP.",
  },
  "settings avatar": {
    file: "components/settings/profile/ProfileHero.tsx", ui: () => <ProfileHero profile={PROFILE} />, input: 0,
    path: "me/profile/avatar", field: "avatar", maxBytes: 2 * MB, busy: /^Saving your profile photo…$/,
    unreadable: "Couldn't update your profile photo. Profile photo must be JPEG, PNG, or WebP.",
  },
  "settings cover": {
    file: "components/settings/profile/ProfileHero.tsx", ui: () => <ProfileHero profile={PROFILE} />, input: 1,
    path: "me/profile/cover", field: "cover", maxBytes: 5 * MB, busy: /^Saving your cover photo…$/,
    unreadable: "Couldn't update your cover photo. Cover photo must be JPEG, PNG, or WebP.",
  },
  "post photo": {
    file: "components/composer/Composer.tsx", ui: () => <Composer variant="inline" viewerHandle="alice" startExpanded />,
    input: 0, path: "posts/photo", field: "photo", maxBytes: 5 * MB, busy: null,
    unreadable: "Photo must be JPEG, PNG, WebP, or GIF.",
    send: "POST",
  },
  "comment photo": {
    file: "components/feed/CommentDrawer.tsx", ui: () => <CommentDrawer feedId="feed_1" isOpen />, input: 0,
    path: "blog/cover-image", field: "cover_image", maxBytes: 8 * MB, busy: null,
    unreadable: "That image can't be attached (check size/format).",
  },
  "blog cover": {
    file: "components/blog/CoverImageUpload.tsx", ui: () => <CoverImageUpload value={null} onChange={() => {}} />,
    input: 0, path: "blog/cover-image", field: "cover_image", maxBytes: 8 * MB, busy: /^UPLOADING…$/,
    unreadable: "Cover image must be JPEG, PNG, WebP, or GIF.",
  },
  "article picture": {
    file: "components/blog/BodyPictureUpload.tsx", ui: () => <BodyPictureUpload onInsert={() => {}} />,
    input: 0, path: "blog/cover-image", field: "cover_image", maxBytes: 8 * MB, busy: /^Preparing the picture…$/,
    unreadable: "Picture must be JPEG, PNG, WebP, or GIF.",
    send: "Add to article",
  },
  "page image": {
    file: "components/cards/Crest.tsx", ui: () => <Crest card={PAGE} canEditAvatar size={64} />, input: 0,
    path: "pages/77/avatar", field: "avatar", maxBytes: 8 * MB, busy: /^UPLOADING…$/,
    unreadable: "Picture must be JPEG, PNG, or WebP.",
  },
};

/** 4032 × 3024: the header is real, the rest is padding. */
function phonePhoto(bytes: number): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0x0b, 0xd0, 0x0f, 0xc0, 3]);
  return new File([data], "IMG_0042.jpeg", { type: "image/jpeg" });
}

const fileInput = (point: UploadPoint): HTMLInputElement => {
  const input = document.querySelectorAll<HTMLInputElement>('input[type="file"]')[point.input];
  if (input === undefined) throw new Error("no file input");
  return input;
};
async function open(point: UploadPoint): Promise<(file: File) => void> {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {point.ui()}
    </QueryClientProvider>,
  );
  await act(async () => {});
  const box = screen.queryByPlaceholderText(/comment/i);
  if (box !== null) fireEvent.focus(box);
  return (file) => void fireEvent.change(fileInput(point), { target: { files: [file] } });
}
const uploads = () => request.mock.calls.filter(([, init]) => (init as { body?: unknown }).body instanceof FormData);
async function uploaded(point: UploadPoint): Promise<File> {
  if (point.send !== undefined) {
    const name = point.send;
    await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name }));
  }
  await waitFor(() => expect(uploads()).toHaveLength(1));
  const [path, init] = uploads()[0] as [string, { body: FormData }];
  expect(path).toBe(point.path);
  return init.body.get(point.field) as File;
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});
beforeEach(() => {
  request.mockReset().mockReturnValue(new Promise(() => {}));
  Object.assign(photo, { ready: Promise.resolve(), unreadable: false });
});
afterEach(cleanup);

describe.each(Object.entries(POINTS))("%s", (_name, point) => {
  it("an ordinary phone photo is sent as a copy that fits", async () => {
    const pick = await open(point);
    pick(phonePhoto(8.5 * MB));
    const sent = await uploaded(point);
    expect(sent.size).toBeLessThanOrEqual(point.maxBytes);
    expect(sent.size).toBeGreaterThan(1000);
    expect([sent.type, sent.name]).toEqual(["image/jpeg", "IMG_0042.jpg"]);
  });

  it("a photo that already fits is sent unchanged", async () => {
    const pick = await open(point);
    pick(phonePhoto(1.5 * MB));
    const sent = await uploaded(point);
    expect([sent.size, sent.name]).toEqual([1.5 * MB, "IMG_0042.jpeg"]);
  });

  it("shows it is busy while the photo is prepared, before anything is sent", async () => {
    let finish: () => void = () => {};
    photo.ready = new Promise((resolve) => (finish = resolve));
    const pick = await open(point);
    pick(phonePhoto(8.5 * MB));
    if (point.busy !== null) {
      expect((await screen.findAllByText(point.busy)).length).toBeGreaterThan(0);
    } else {
      expect(await screen.findByRole("status", { name: "Loading" })).toBeInTheDocument();
    }
    // Nothing to send yet: the button is off, or not there.
    if (point.send !== undefined) expect(screen.queryByRole("button", { name: point.send })?.matches(":enabled") ?? false).toBe(false);
    expect(uploads()).toHaveLength(0);
    await act(async () => finish());
    await uploaded(point);
  });

  it("a file the browser can't open sends nothing and says so", async () => {
    photo.unreadable = true;
    const pick = await open(point);
    pick(new File(["x"], "IMG_1.HEIC", { type: "image/heic" }));
    expect((await screen.findAllByText(point.unreadable)).length).toBeGreaterThan(0);
    expect(uploads()).toHaveLength(0);
  });

  it("clears the input after a pick, so the same photo can be picked again", async () => {
    const pick = await open(point);
    const set = vi.fn();
    Object.defineProperty(fileInput(point), "value", { configurable: true, get: () => "IMG_0042.jpeg", set });
    pick(phonePhoto(1.5 * MB));
    await act(async () => {});
    expect(set).toHaveBeenCalledWith("");
  });
});

describe("post photo: a pick that is no longer wanted", () => {
  it("is dropped when the draft is discarded while it is prepared", async () => {
    let finish: () => void = () => {};
    photo.ready = new Promise((resolve) => (finish = resolve));
    const pick = await open(POINTS["post photo"]!);
    pick(phonePhoto(8.5 * MB));
    fireEvent.click(await screen.findByRole("button", { name: "Discard draft" }));
    fireEvent.click(screen.getByRole("button", { name: "DISCARD" }));
    await act(async () => finish());
    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
  });
});

it("no file input on the site is missing from this list", () => {
  const found = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => path.endsWith(".tsx") && !path.endsWith(".test.tsx"))
    .filter((path) => /type=(?:"file"|\{"file"\})/.test(readFileSync(join("src", path), "utf8")));
  expect(found.sort()).toEqual([...new Set(Object.values(POINTS).map((p) => p.file))].sort());
});
