/**
 * Reads without a connection (`failFirstReadsOffline` in providers.tsx).
 *
 * React Query's own behaviour is to hold such a read back, and pages then
 * showed "nothing here" for a list that never loaded.
 */

import { onlineManager, QueryClientProvider, useMutation, useQuery, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next-auth/react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/halls/welders",
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  bccFetchAsClient: api.request,
}));

import { createQueryClient } from "@/app/providers";
import { GroupFeedSection } from "@/components/groups/GroupFeedSection";
import { NotificationsPanel } from "@/components/notifications/NotificationsPanel";
import { BadgesProvider } from "@/hooks/useBadges";

let client: QueryClient;
/** Every request, by the name of its list. */
let requests: string[];
/** Answers the next request in place of `read`, once. */
let firstAnswer: Promise<string[]> | null;

const settle = (ms = 5_000) => act(() => vi.advanceTimersByTimeAsync(ms));
const setOnline = (online: boolean) => act(() => onlineManager.setOnline(online));
const requestsFor = (name: string) => requests.filter((asked) => asked === name).length;

/** What fetch does: it rejects without a connection. */
function read(name: string): Promise<string[]> {
  requests.push(name);
  if (firstAnswer !== null) {
    const answer = firstAnswer;
    firstAnswer = null;
    return answer;
  }
  return onlineManager.isOnline() ? Promise.resolve([`${name} row`]) : Promise.reject(new TypeError("Failed to fetch"));
}

/** Written as the screens are: loading, error, empty, list. */
function List({ name, enabled = true, initialData }: { name: string; enabled?: boolean; initialData?: string[] }) {
  const query = useQuery({
    queryKey: [name],
    queryFn: () => read(name),
    enabled,
    ...(initialData !== undefined ? { initialData, initialDataUpdatedAt: 0 } : {}),
  });
  if (query.isLoading) return <p>{name}: loading</p>;
  if (query.isError) return <p>{name}: couldn&apos;t load</p>;
  const rows = query.data ?? [];
  return <p>{rows.length === 0 ? `${name}: nothing here` : rows.join(", ")}</p>;
}

const show = (lists: React.ReactNode) =>
  render(<QueryClientProvider client={client}>{lists}</QueryClientProvider>);

beforeEach(() => {
  vi.useFakeTimers();
  requests = [];
  firstAnswer = null;
  api.request.mockReset();
  api.request.mockImplementation(() =>
    onlineManager.isOnline()
      ? Promise.resolve({ items: [], pagination: { next_cursor: null, has_more: false } })
      : Promise.reject(new TypeError("Failed to fetch")),
  );
  client = createQueryClient();
});

afterEach(() => {
  cleanup();
  client.clear();
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a list opened without a connection", () => {
  it("ends in the error text, asks nobody, and does not go on trying", async () => {
    setOnline(false);
    show(<List name="walls" />);
    expect(screen.getByText("walls: loading")).toBeInTheDocument();
    await settle();
    expect(screen.getByText("walls: couldn't load")).toBeInTheDocument();
    await settle(10 * 60_000);
    expect(screen.getByText("walls: couldn't load")).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("ends in the error text too when the connection drops while it loads", async () => {
    let drop!: () => void;
    firstAnswer = new Promise((_resolve, reject) => {
      drop = () => reject(new TypeError("Failed to fetch"));
    });
    show(<List name="walls" />);
    setOnline(false);
    await act(async () => drop());
    await settle();
    expect(screen.getByText("walls: couldn't load")).toBeInTheDocument();
    expect(requestsFor("walls")).toBe(1);
  });

  it("loads by itself, with one request, when the connection is back", async () => {
    setOnline(false);
    show(<List name="walls" />);
    await settle();
    requests = [];
    setOnline(true);
    await settle();
    expect(screen.getByText("walls row")).toBeInTheDocument();
    expect(requestsFor("walls")).toBe(1);
  });

  it("a read that is switched off sends nothing, then or later", async () => {
    setOnline(false);
    show(<List name="walls" enabled={false} />);
    await settle();
    setOnline(true);
    await settle();
    expect(requests).toEqual([]);
  });
});

describe("when the connection is back", () => {
  it("only the lists that need it are read, once each", async () => {
    show(<><List name="old" /><List name="twice" /><List name="twice" /></>);
    await settle(40_000);
    cleanup();
    show(<><List name="old" /><List name="fresh" /><List name="also fresh" /></>);
    await settle();
    setOnline(false);
    // "fresh" and "also fresh" were read seconds ago; "failed" never loaded.
    cleanup();
    show(<><List name="twice" /><List name="fresh" /><List name="also fresh" /><List name="failed" /></>);
    await settle();
    requests = [];
    setOnline(true);
    await settle();
    expect([...requests].sort()).toEqual(["failed", "twice"]);
  });
});

describe("a list that is on screen when the connection drops", () => {
  it("stays, also when a refresh is asked for, and is refreshed once later", async () => {
    show(<List name="walls" />);
    await settle();
    setOnline(false);
    requests = [];
    act(() => void client.invalidateQueries({ queryKey: ["walls"] }));
    await settle(60_000);
    expect(screen.getByText("walls row")).toBeInTheDocument();
    expect(requests).toEqual([]);
    setOnline(true);
    await settle();
    expect(screen.getByText("walls row")).toBeInTheDocument();
    expect(requestsFor("walls")).toBe(1);
  });

  it("stays when the reader leaves and comes back", async () => {
    show(<List name="walls" />);
    await settle();
    cleanup();
    await settle(60_000);
    setOnline(false);
    show(<List name="walls" />);
    await settle();
    expect(screen.getByText("walls row")).toBeInTheDocument();
  });

  it("stays when the server sent it with the page", async () => {
    setOnline(false);
    show(<List name="walls" initialData={["from the server"]} />);
    await settle();
    expect(screen.getByText("from the server")).toBeInTheDocument();
  });
});

/** next-auth's notice, on which every other tab reads the session again. */
it("the member's other tabs hear nothing of a list opened offline", async () => {
  const { bccFetchAsClient } = await vi.importActual<{ bccFetchAsClient: (...args: unknown[]) => Promise<unknown> }>("@/lib/api/client");
  api.request.mockImplementation(bccFetchAsClient);
  const asked = vi.fn(() =>
    onlineManager.isOnline() ? Promise.resolve(Response.json({})) : Promise.reject(new TypeError("Failed to fetch")),
  );
  vi.stubGlobal("fetch", asked);
  vi.spyOn(console, "error").mockImplementation(() => {});
  const notice = () => localStorage.getItem("nextauth.message");
  localStorage.clear();

  setOnline(false);
  show(<BadgesProvider><NotificationsPanel enabled open onNavigate={() => {}} /></BadgesProvider>);
  await settle();
  expect(screen.getByText(/Couldn’t load notifications/)).toBeInTheDocument();
  expect(asked).not.toHaveBeenCalled();
  expect(notice()).toBeNull();

  // With a connection the notice does go out, so the check above can see one.
  setOnline(true);
  await settle();
  expect(asked).toHaveBeenCalled();
  expect(notice()).not.toBeNull();
});

it("saving still waits for the connection", async () => {
  const save = vi.fn(() => Promise.resolve());
  function Form() {
    const mutation = useMutation({ mutationFn: save });
    return <button onClick={() => mutation.mutate()}>Save</button>;
  }
  show(<Form />);
  setOnline(false);
  act(() => screen.getByRole("button").click());
  await settle();
  expect(save).not.toHaveBeenCalled();
  setOnline(true);
  await settle();
  expect(save).toHaveBeenCalledTimes(1);
});

describe("the app's own screens, opened without a connection", () => {
  const group = {
    id: 7, name: "Welders", type: "hall", feed_visible: true,
    viewer_membership: { is_member: true }, can_use_public_all: false, permissions: {},
  } as never;

  it.each<[string, React.ReactNode, RegExp, RegExp]>([
    ["the posts of a community", <GroupFeedSection key="g" group={group} />, /Couldn't load this group's feed/, /quiet|no posts|nothing|yet/i],
    ["notifications", <BadgesProvider key="n"><NotificationsPanel enabled open onNavigate={() => {}} /></BadgesProvider>, /Couldn’t load notifications/, /No notifications yet/],
  ])("%s: the error text, never the empty text; the empty text once it has loaded", async (_name, page, failed, empty) => {
    setOnline(false);
    show(page);
    await settle();
    expect(screen.getByText(failed)).toBeInTheDocument();
    expect(screen.queryByText(empty)).toBeNull();
    setOnline(true);
    await settle();
    expect(screen.queryByText(failed)).toBeNull();
    expect(screen.getAllByText(empty).length).toBeGreaterThan(0);
  });
});
