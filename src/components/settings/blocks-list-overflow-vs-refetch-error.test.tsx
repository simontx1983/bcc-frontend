/**
 * BlocksList: the empty-page overflow guard (#222) and the refetch-error
 * split (#223) both branch on an empty page. They must compose. When a
 * page-N refresh FAILS with no rows, the failure shows: it is never
 * hidden behind the overflow skeleton, and never read as the empty state.
 * The overflow guard only acts on a SUCCESSFUL empty page.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const { BccApiError } = await import("@/lib/api/types");

/** Page 2 fails to load at all, with this error. */
const firstLoad: { error: InstanceType<typeof BccApiError> | null } = { error: null };

const row = { user_id: 1, handle: "user1", display_name: "User 1", avatar_url: "" };

vi.mock("@/hooks/useBlocks", () => ({
  useMyBlocks: (page: number) => {
    const pagination = { page, per_page: 1, total: 2, total_pages: 2 };
    if (page === 1) {
      return {
        isPending: false, isError: false, isSuccess: true,
        isLoadingError: false, isRefetchError: false,
        error: null, refetch: vi.fn(),
        data: { items: [row], pagination },
      };
    }
    if (firstLoad.error !== null) {
      return {
        isPending: false, isError: true, isSuccess: false,
        isLoadingError: true, isRefetchError: false,
        error: firstLoad.error, refetch: vi.fn(), data: undefined,
      };
    }
    // Page 2: data on hand is empty and the latest refresh failed.
    return {
      isPending: false, isError: true, isSuccess: false,
      isLoadingError: false, isRefetchError: true,
      error: new BccApiError("bcc_unavailable", "raw", 503, null),
      refetch: vi.fn(),
      data: { items: [], pagination },
    };
  },
  useUnblockUser: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { BlocksList } from "@/components/settings/BlocksList";

// jsdom has no scrolling.
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  firstLoad.error = null;
});

describe("BlocksList — page 2 doesn't load", () => {
  const openPage2 = (code: string, status: number) => {
    firstLoad.error = new BccApiError(code, "raw", status, null);
    render(<BlocksList />);
    fireEvent.click(screen.getByRole("button", { name: /NEXT/ }));
  };
  const pager = () => screen.queryByRole("navigation", { name: "Pagination" });

  it("keeps the page buttons when it may be asked again", () => {
    openPage2("bcc_unavailable", 503);
    expect(pager()).toHaveTextContent("PAGE 2 / 2");
  });

  it("a refusal shows no page buttons and no total", () => {
    openPage2("bcc_permission_denied", 403);
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    expect(pager()).toBeNull();
    expect(document.body.textContent).not.toMatch(/TOTAL|PAGE \d/);
    expect(screen.queryByText("User 1")).toBeNull();
  });
});

describe("BlocksList — overflow guard vs a failed page-N refresh", () => {
  it("shows the failure on an empty page whose refresh failed, not the skeleton or the empty state", () => {
    render(<BlocksList />);
    fireEvent.click(screen.getByRole("button", { name: /NEXT/ }));

    expect(screen.queryByLabelText("Loading blocks")).toBeNull();
    expect(screen.getByText(/temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/blocked anyone/i)).toBeNull();
  });
});
