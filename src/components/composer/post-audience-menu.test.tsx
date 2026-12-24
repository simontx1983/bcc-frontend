/**
 * "Who can see this" in a community's post box: one line with a menu. The
 * post goes out with the choice on the screen, and a choice that can't be
 * picked says why.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ createPost: vi.fn() }));
vi.mock("@/lib/api/posts-endpoints", async (original) => ({
  ...(await original<typeof import("@/lib/api/posts-endpoints")>()),
  createPost: api.createPost,
}));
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

import { Composer } from "@/components/composer/Composer";
import { PostAudienceMenu } from "@/components/composer/PostAudienceMenu";

const LOCKED = "Only community leaders can post to the main feed from here.";
let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  api.createPost.mockReset().mockReturnValue(new Promise(() => {}));
});
afterEach(() => {
  cleanup();
  qc.clear();
});

function composer(props: { groupId?: number; canUsePublicAll?: boolean } = { groupId: 52 }) {
  return render(
    <QueryClientProvider client={qc}>
      <Composer variant="inline" startExpanded {...props} />
    </QueryClientProvider>,
  );
}
const button = () => screen.getByRole("button", { name: /^Who can see this/ });
const choice = (name: string) => screen.getByRole("menuitemradio", { name });
const pick = (name: string) => {
  fireEvent.click(button());
  fireEvent.click(choice(name));
};
async function post() {
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Two nodes moved." } });
  fireEvent.click(screen.getByRole("button", { name: "POST" }));
  await waitFor(() => expect(api.createPost).toHaveBeenCalled());
  return api.createPost.mock.calls[0]?.[0];
}

describe("who can see a post in a community", () => {
  it("starts on Members only, on one line, and says who that is", async () => {
    composer();
    expect(button()).toHaveAccessibleName("Who can see this Members only");
    expect(button()).toHaveAccessibleDescription("Only members of this community can see this.");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(await post()).toMatchObject({ group_id: 52, visibility: "members_only" });
  });

  it.each([
    ["Community page", "public_group", "Anyone who can open the community page can see it."],
    ["Everyone", "public_all", "Shows in the community and in the main feed."],
  ])("%s: the line follows, and the post is sent with it", async (name, wire, sentence) => {
    composer({ groupId: 52, canUsePublicAll: true });
    pick(name);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button()).toHaveFocus();
    expect(button()).toHaveAccessibleName(`Who can see this ${name}`);
    expect(button()).toHaveAccessibleDescription(sentence);
    expect(await post()).toMatchObject({ visibility: wire });
  });

  it("the menu has the three choices with their sentences, and marks the one in use", () => {
    composer();
    fireEvent.click(button());
    const items = within(screen.getByRole("menu", { name: "Who can see this" })).getAllByRole("menuitemradio");
    expect(items.map((i) => [i.getAttribute("aria-label"), i.getAttribute("aria-checked")])).toEqual([
      ["Members only", "true"],
      ["Community page", "false"],
      ["Everyone", "false"],
    ]);
    expect(choice("Everyone")).toHaveAccessibleDescription("Shows in the community and in the main feed.");
    expect(choice("Members only")).toHaveFocus();
  });

  it("Everyone, when only leaders may: it says why, before and in the menu, and can't be picked", async () => {
    const { container } = composer({ groupId: 52, canUsePublicAll: false });
    expect(button()).toHaveAccessibleDescription(`Only members of this community can see this. ${LOCKED}`);
    fireEvent.click(button());
    // The keys reach it, so that its reason is read out too.
    fireEvent.keyDown(document.activeElement as Element, { key: "End" });
    const everyone = choice("Everyone");
    expect(everyone).toHaveFocus();
    expect(everyone).toHaveAttribute("aria-disabled", "true");
    expect(everyone).toHaveAccessibleDescription(LOCKED);
    expect(choice("Community page")).toHaveAttribute("aria-disabled", "false");
    fireEvent.click(everyone);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(everyone, { key: "Escape" });
    expect(container).toHaveTextContent("Members only");
    expect(await post()).toMatchObject({ visibility: "members_only" });
  });

  it.each([true, undefined])("nothing is locked when the server says %s", (canUsePublicAll) => {
    const { container } = composer({ groupId: 52, ...(canUsePublicAll === undefined ? {} : { canUsePublicAll }) });
    expect(container).not.toHaveTextContent(LOCKED);
    fireEvent.click(button());
    expect(choice("Everyone")).toHaveAttribute("aria-disabled", "false");
  });

  it("Escape closes only the menu, not an empty post box", () => {
    composer();
    fireEvent.click(button());
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button()).toHaveFocus();
    expect(screen.getByRole("combobox").closest("[inert]")).toBeNull();
  });

  it("can't be changed while the post is on its way", async () => {
    composer();
    await post();
    await waitFor(() => expect(button()).toBeDisabled());
  });

  it("a post outside a community has no such line", () => {
    composer({});
    expect(screen.queryByText("Who can see this")).toBeNull();
  });
});

describe("each choice has its own lock", () => {
  const options = [
    { key: "a", label: "First", description: "For some.", lockedReason: null },
    { key: "b", label: "Second", description: "For more.", lockedReason: "Not here." },
    { key: "c", label: "Third", description: "For all.", lockedReason: "Leaders only." },
  ] as const;

  it("shows each reason with its own choice, and each once under the line", () => {
    const onChange = vi.fn();
    render(<PostAudienceMenu options={options} value="a" onChange={onChange} disabled={false} />);
    expect(button()).toHaveAccessibleDescription("For some. Not here. Leaders only.");
    fireEvent.click(button());
    expect(choice("Second")).toHaveAccessibleDescription("Not here.");
    expect(choice("Third")).toHaveAccessibleDescription("Leaders only.");
    fireEvent.click(choice("Second"));
    fireEvent.click(choice("Third"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("a reason two choices share stands under the line once", () => {
    const same = options.map((o) => ({ ...o, lockedReason: o.lockedReason === null ? null : "Leaders only." }));
    render(<PostAudienceMenu options={same} value="a" onChange={vi.fn()} disabled={false} />);
    expect(screen.getAllByText("Leaders only.")).toHaveLength(1);
  });
});
