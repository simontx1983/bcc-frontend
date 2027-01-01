/**
 * Blocking a member, from the menu of their page. The menu itself has its own
 * tests; a plain button stands in for it here.
 *
 * F-264: the item says whom it acts on, and a second press while a request
 * runs is ignored.
 *
 * F-261 (audit M16): blocking asks in the house ConfirmDialog, with copy
 * matching the server, and a line says how it ended. Since the menu closes on
 * the press, that line is visible, and "Blocked @x." stands for as long as the
 * block does (project owner, 2026-12-26).
 */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type { MemberProfile } from "@/lib/api/types";
import { isAllowed } from "@/lib/permissions";

type MutateOpts = { onSuccess?: () => void; onError?: (err: unknown) => void };
const h = vi.hoisted(() => ({
  block: { mutate: vi.fn(), isPending: false },
  unblock: { mutate: vi.fn(), isPending: false },
  unblockHookOpts: null as null | { onError?: (err: unknown) => void },
  refresh: vi.fn(),
}));
vi.mock("@/hooks/useBlocks", () => ({
  useBlockUser: () => h.block,
  useUnblockUser: (opts: { onError?: (err: unknown) => void }) => {
    h.unblockHookOpts = opts;
    return h.unblock;
  },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: h.refresh, push: vi.fn(), replace: vi.fn() }),
}));

const { useBlockMember, BLOCK_COPY } = await import("@/components/profile/useBlockMember");

function BlockMember({ profile: p }: { profile: MemberProfile }) {
  const { item, after } = useBlockMember(p, isAllowed(p.permissions, "can_block"));
  return (
    <>
      {item !== null && (
        <button type="button" aria-label={item.ariaLabel} aria-busy={item.busy} onClick={item.onSelect}>
          {item.label}
        </button>
      )}
      {after}
    </>
  );
}

function profile(viewerBlocking: boolean): MemberProfile {
  return {
    user_id: 42,
    handle: "jo-welds",
    viewer_blocking: viewerBlocking,
    permissions: { can_block: { allowed: true } },
  } as unknown as MemberProfile;
}

const statusLine = () => screen.getByRole("status");
const dialog = () => screen.getByRole("dialog");

beforeAll(() => {
  // The house Dialog reads matchMedia (bottom sheet on phones).
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  h.block = { mutate: vi.fn(), isPending: false };
  h.unblock = { mutate: vi.fn(), isPending: false };
  h.unblockHookOpts = null;
  h.refresh.mockReset();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useBlockMember — its name and state", () => {
  it("names whom it blocks", () => {
    render(<BlockMember profile={profile(false)} />);
    const button = screen.getByRole("button", { name: "Block @jo-welds" });
    // The visible label is unchanged; the name starts with it.
    expect(button).toHaveTextContent(/^BLOCK$/);
  });

  it("names whom it unblocks", () => {
    render(<BlockMember profile={profile(true)} />);
    expect(screen.getByRole("button", { name: "Unblock @jo-welds" })).toBeInTheDocument();
  });

  it("is hidden when the viewer can't block", () => {
    const p = { ...profile(false), permissions: { can_block: { allowed: false } } } as unknown as MemberProfile;
    render(<BlockMember profile={p} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("useBlockMember — blocking asks first, in the house dialog (F-261 M16)", () => {
  it("BLOCK opens a dialog that says what a block does, and sends nothing yet", () => {
    render(<BlockMember profile={profile(false)} />);
    fireEvent.click(screen.getByRole("button", { name: "Block @jo-welds" }));

    expect(window.confirm).not.toHaveBeenCalled();
    const d = dialog();
    expect(d).toHaveAccessibleName("Block @jo-welds?");
    expect(d).toHaveTextContent(BLOCK_COPY.body);
    // Every claim the server backs: posts both ways, messages, watching both ways.
    expect(BLOCK_COPY.body).toContain("You won't see each other's posts");
    expect(BLOCK_COPY.body).toContain("neither of you can message the other");
    expect(BLOCK_COPY.body).toContain("Any watching between you stops, and unblocking won't bring it back.");
    expect(BLOCK_COPY.body).toContain("They can still open your profile if its setting allows it.");
    expect(h.block.mutate).not.toHaveBeenCalled();
  });

  it("Cancel closes the dialog and sends nothing", () => {
    render(<BlockMember profile={profile(false)} />);
    fireEvent.click(screen.getByRole("button", { name: "Block @jo-welds" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(h.block.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Block @jo-welds" })).toBeInTheDocument();
  });

  it("Block sends the user id; on success the dialog closes, it says so, and the page refreshes", () => {
    h.block.mutate.mockImplementation((_id: number, o?: MutateOpts) => o?.onSuccess?.());
    render(<BlockMember profile={profile(false)} />);
    const region = statusLine();
    expect(region).toHaveTextContent("");

    fireEvent.click(screen.getByRole("button", { name: "Block @jo-welds" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Block" }));

    expect(h.block.mutate).toHaveBeenCalledWith(42, expect.anything());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Unblock @jo-welds" })).toBeInTheDocument();
    // The same region, mounted empty before, now holds the notice (#328).
    expect(statusLine()).toBe(region);
    expect(region).toHaveTextContent("Blocked @jo-welds.");
    expect(region).not.toHaveClass("sr-only");
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it("a failed block stays in the dialog with its line, and nothing changes", () => {
    h.block.mutate.mockImplementation((_id: number, o?: MutateOpts) =>
      o?.onError?.(new BccApiError("bcc_rate_limited", "RAW SERVER TEXT", 429, null)),
    );
    render(<BlockMember profile={profile(false)} />);
    fireEvent.click(screen.getByRole("button", { name: "Block @jo-welds" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Block" }));

    expect(dialog()).toHaveTextContent("Slow down — too many block attempts. Wait a minute.");
    expect(document.body.textContent).not.toContain("RAW SERVER TEXT");
    expect(statusLine()).toHaveTextContent("");
    expect(h.refresh).not.toHaveBeenCalled();
  });
});

describe("useBlockMember — unblock and the notice", () => {
  it("unblock is one tap; on success it says so and the page refreshes", () => {
    h.unblock.mutate.mockImplementation((_id: number, o?: MutateOpts) => o?.onSuccess?.());
    render(<BlockMember profile={profile(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "Unblock @jo-welds" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(h.unblock.mutate).toHaveBeenCalledWith(42, expect.anything());
    expect(statusLine()).toHaveTextContent("Unblocked @jo-welds.");
    expect(h.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Block @jo-welds" })).toBeInTheDocument();
  });

  it("a failed unblock rolls back and says so inline", () => {
    h.unblock.mutate.mockImplementation(() =>
      h.unblockHookOpts?.onError?.(new BccApiError("bcc_unavailable", "x", 503, null)),
    );
    render(<BlockMember profile={profile(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "Unblock @jo-welds" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't unblock. Try again.");
    expect(screen.getByRole("button", { name: "Unblock @jo-welds" })).toBeInTheDocument();
    expect(h.refresh).not.toHaveBeenCalled();
  });

  it("someone blocked already: the line stands from the start, nobody blocked: an empty one", () => {
    const view = render(<BlockMember profile={profile(true)} />);
    expect(statusLine()).toHaveTextContent("Blocked @jo-welds.");
    view.unmount();
    render(<BlockMember profile={profile(false)} />);
    expect(statusLine()).toBeEmptyDOMElement();
  });

  it("the line follows: blocked, unblocked, blocked again", () => {
    h.block.mutate.mockImplementation((_id: number, o?: MutateOpts) => o?.onSuccess?.());
    h.unblock.mutate.mockImplementation((_id: number, o?: MutateOpts) => o?.onSuccess?.());
    render(<BlockMember profile={profile(true)} />);
    const region = statusLine();
    fireEvent.click(screen.getByRole("button", { name: "Unblock @jo-welds" }));
    expect(region).toHaveTextContent("Unblocked @jo-welds.");
    fireEvent.click(screen.getByRole("button", { name: "Block @jo-welds" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Block" }));
    expect(region.textContent).toBe("Blocked @jo-welds.");
    fireEvent.click(screen.getByRole("button", { name: "Unblock @jo-welds" }));
    expect(region.textContent).toBe("Unblocked @jo-welds.");
  });

  it("while the unblock is on its way the old line stands, and a failed one keeps it", () => {
    const view = render(<BlockMember profile={profile(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "Unblock @jo-welds" }));
    h.unblock = { ...h.unblock, isPending: true };
    view.rerender(<BlockMember profile={profile(true)} />);
    expect(statusLine()).toHaveTextContent("Blocked @jo-welds.");
  });
});

describe("useBlockMember — while a request runs", () => {
  it("says so, and is busy", () => {
    h.unblock = { ...h.unblock, isPending: true };
    render(<BlockMember profile={profile(true)} />);
    const busy = screen.getByRole("button");
    expect(busy).toHaveAccessibleName("WORKING…");
    expect(busy).toHaveAttribute("aria-busy", "true");
  });

  it("ignores a second press while it runs", () => {
    h.unblock = { mutate: vi.fn(), isPending: true };
    render(<BlockMember profile={profile(true)} />);
    fireEvent.click(screen.getByRole("button"));
    expect(h.unblock.mutate).not.toHaveBeenCalled();
    expect(h.block.mutate).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is an ordinary button again once idle", () => {
    render(<BlockMember profile={profile(true)} />);
    const button = screen.getByRole("button", { name: "Unblock @jo-welds" });
    expect(button).toHaveAttribute("aria-busy", "false");
    fireEvent.click(button);
    expect(h.unblock.mutate).toHaveBeenCalledWith(42, expect.anything());
  });
});
