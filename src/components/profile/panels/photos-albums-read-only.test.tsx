/**
 * Albums on the Photos tab can be looked at, not made: the website has no way
 * to make one, and an address on the old site only leads to the front page.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ albums: [] as unknown[], photos: [] as unknown[] }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useQueryClient: () => ({ removeQueries: () => {} }),
}));
const answered = (items: unknown[]) => ({ isPending: false, isError: false, error: null, data: { items }, refetch: vi.fn() });
vi.mock("@/hooks/useUserActivity", () => ({
  USER_ACTIVITY_QUERY_KEY_ROOT: ["users", "activity"],
  USER_ALBUMS_QUERY_KEY_ROOT: ["users", "albums"],
  ALBUM_PHOTOS_QUERY_KEY_ROOT: ["users", "album-photos"],
  useUserActivity: () => ({
    isPending: false,
    isError: false,
    isLoadingError: false,
    isFetchNextPageError: false,
    hasNextPage: false,
    error: null,
    data: { pages: [{ items: [], pagination: { next_cursor: null, has_more: false } }] },
  }),
  useUserAlbums: () => answered(state.albums),
  useAlbumPhotos: () => answered(state.photos),
}));

import { PhotosPanel } from "@/components/profile/panels/PhotosPanel";

const album = (title: string) => ({
  id: 11,
  title,
  description: null,
  cover_url: "",
  photo_count: 1,
  privacy: "public",
  privacy_label: "Public",
});

beforeEach(() => {
  state.albums = [];
  state.photos = [];
});
afterEach(cleanup);

const openAlbums = () => {
  const view = render(<PhotosPanel handle="ada" isOwner />);
  fireEvent.click(screen.getByRole("tab", { name: /albums/i }));
  return view;
};

it("an owner without albums is offered none to make", () => {
  const { container } = openAlbums();
  expect(screen.getByText("No albums yet.")).toBeInTheDocument();
  expect(container).toHaveTextContent("a named set with its own cover and privacy.");
  expect(container).not.toHaveTextContent(/new album|build the first/i);
  expect(screen.queryByRole("link")).toBeNull();
});

it("an album made earlier still opens, and its photos lead nowhere else", () => {
  state.albums = [album("Rigs")];
  state.photos = [
    { id: "4000000000000000001", photo_url: "https://pictures.example/rig.jpg", source_post: { id: 5, url: "https://wp.example/activity/5" } },
  ];
  const { container } = openAlbums();
  fireEvent.click(screen.getByRole("button", { name: "Open album Rigs" }));

  expect(container.querySelector('img[src="https://pictures.example/rig.jpg"]')).not.toBeNull();
  expect(container.querySelector("a")).toBeNull();
  expect(screen.getByRole("button", { name: "Back to albums" })).toBeInTheDocument();
});

it("an album without a cover shows its first character whole", () => {
  state.albums = [album("\u{1F680} Launch")];
  openAlbums();
  expect(screen.getByRole("button", { name: /Launch/ })).toHaveTextContent(/^\u{1F680}/u);
});

it("a screen reader hears which photo of the album it is on", () => {
  state.albums = [album("Rigs")];
  state.photos = [
    { id: "4000000000000000001", photo_url: "https://pictures.example/rig.jpg", source_post: null },
    { id: "4000000000000000002", photo_url: "", source_post: null },
    { id: "4000000000000000003", photo_url: "https://wp.example/wp-content/uploads/rack.jpg", source_post: null },
  ];
  openAlbums();
  fireEvent.click(screen.getByRole("button", { name: "Open album Rigs" }));

  expect(screen.getAllByRole("img").map((picture) => picture.getAttribute("alt"))).toEqual(["Photo 1 of 3", "Photo 3 of 3"]);
  // The one without a picture says so, not only to the eye.
  expect(screen.getByText("UNAVAILABLE").closest("[aria-hidden]")).toBeNull();
});
