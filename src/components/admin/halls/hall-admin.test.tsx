/**
 * The admin Halls screen (F-597 topic Halls).
 *
 * Real components, real hooks, real QueryClient; only the endpoint module,
 * next/navigation and lib/env are stand-ins, so these pin what is SENT as
 * well as what renders. Pinned:
 *   - rows: name, address linked to `links.self`, kind label, topic label,
 *     chain, member count — and no dates, even when the server sends one;
 *   - kind and `q` round-trip through the URL and reach the request;
 *     paging is page-numbered;
 *   - 403 → "Admin access required", rest_no_route → "not available yet";
 *   - create: the trimmed body, the permanent-address preview, created vs
 *     incomplete (fail closed) vs audit_degraded, 400 field + rule lines,
 *     each 409 reason — and the server's message never renders;
 *   - edit: an input is enabled ONLY on `editable[field] === true`, the
 *     PATCH carries only changed fields, nothing changed sends nothing,
 *     404 and 409 handling, and focus in and out of the panel.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type { AdminHall, AdminHallListResponse, CreateAdminHallResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const nav = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/admin/halls",
  useSearchParams: () => nav.searchParams,
}));

const api = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/api/admin-halls-endpoints", () => ({
  listAdminHalls: (...a: unknown[]) => api.list(...a),
  createAdminHall: (...a: unknown[]) => api.create(...a),
  updateAdminHall: (...a: unknown[]) => api.update(...a),
  // Its own section and tests (ownerless-communities.test.tsx); quiet here.
  listOwnerlessCommunities: () =>
    Promise.resolve({ items: [], pagination: { has_more: false, next_cursor: null } }),
  appointCommunityOwner: vi.fn(),
}));

import { HallAdmin } from "@/components/admin/halls/HallAdmin";
import { HALL_COPY, HALL_RULE_COPY } from "@/components/admin/halls/hall-copy";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  nav.replace.mockReset();
  nav.searchParams = new URLSearchParams();
});

afterEach(cleanup);

const RAW = "raw server text that must never render";

function hall(id: number, over: Partial<AdminHall> = {}): AdminHall {
  return {
    id,
    slug: `topic-${id}`,
    name: `Hall ${id}`,
    description: `About Hall ${id}`,
    hall_kind: "topic",
    topic: { slug: `topic-${id}`, label: `Topic ${id}` },
    chain: null,
    member_count: 42,
    editable: { name: true, description: true, topic_label: true },
    links: { self: `/communities/topic-${id}` },
    ...over,
  };
}

const CHAIN_HALL = (id: number) =>
  hall(id, {
    slug: "akash-hall",
    name: "Akash Hall",
    hall_kind: "chain",
    topic: null,
    chain: "akash",
    member_count: 7,
    editable: { name: false, description: true, topic_label: false },
    links: { self: "/communities/akash-hall" },
  });

function listOf(
  items: AdminHall[],
  pagination: Partial<AdminHallListResponse["pagination"]> = {},
): AdminHallListResponse {
  return {
    items,
    pagination: { page: 1, page_size: 25, total: items.length, total_pages: 1, ...pagination },
  };
}

/** An API error carrying `data`, the way the client builds it from the envelope. */
function apiError(code: string, status: number, data?: Record<string, unknown>) {
  return new BccApiError(code, RAW, status, {
    error: { code, message: RAW, status, ...(data !== undefined ? { data } : {}) },
    _meta: { version: "v1" },
  });
}

function created(
  status: CreateAdminHallResponse["status"],
  over: Partial<CreateAdminHallResponse> = {},
): CreateAdminHallResponse {
  return {
    status,
    message: RAW,
    hall: hall(9, {
      name: "Rust Builders",
      slug: "rust-builders",
      links: { self: "/communities/rust-builders" },
    }),
    audit_degraded: false,
    ...over,
  };
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = () => (
    <QueryClientProvider client={qc}>
      <HallAdmin />
    </QueryClientProvider>
  );
  const view = render(ui());
  return { ...view, qc, rerenderScreen: () => view.rerender(ui()) };
}

const paramsOf = (n: number) => api.list.mock.calls[n]?.[0] as Record<string, unknown>;
const lastParams = () => paramsOf(api.list.mock.calls.length - 1);
const row = (name: string) => screen.getByRole("listitem", { name });
const noRawText = () => expect(document.body.textContent).not.toContain(RAW);

// ─────────────────────────────────────────────────────────────────────
// Create helpers

async function openAddForm() {
  await screen.findByRole("heading", { name: "Hall 1" });
  fireEvent.click(screen.getByRole("button", { name: HALL_COPY.addToggle }));
  return screen.getByRole("form", { name: HALL_COPY.addHeading });
}

function fillAddForm(
  form: HTMLElement,
  values: { name?: string; label?: string; slug?: string; description?: string } = {},
) {
  fireEvent.change(within(form).getByLabelText("NAME"), {
    target: { value: values.name ?? "  Rust Builders  " },
  });
  fireEvent.change(within(form).getByLabelText("TOPIC LABEL"), {
    target: { value: values.label ?? " Rust " },
  });
  fireEvent.change(within(form).getByLabelText("ADDRESS"), {
    target: { value: values.slug ?? " rust-builders " },
  });
  if (values.description !== undefined) {
    fireEvent.change(within(form).getByLabelText("DESCRIPTION"), {
      target: { value: values.description },
    });
  }
}

const submitAdd = (form: HTMLElement) =>
  fireEvent.click(within(form).getByRole("button", { name: HALL_COPY.createSubmit }));

// ─────────────────────────────────────────────────────────────────────
// Edit helpers

async function openEdit(name: string) {
  await screen.findByRole("heading", { name });
  fireEvent.click(screen.getByRole("button", { name: `${HALL_COPY.edit} ${name}` }));
  return within(row(name)).getByRole("form", { name: HALL_COPY.editHeading });
}

const saveEdit = (form: HTMLElement) =>
  fireEvent.click(within(form).getByRole("button", { name: HALL_COPY.save }));

// ═════════════════════════════════════════════════════════════════════

describe("Halls list — rows", () => {
  it("shows name, address linked to links.self, kind, topic label, chain and member count", async () => {
    api.list.mockResolvedValue(listOf([hall(1), CHAIN_HALL(2), hall(3, { hall_kind: null, topic: null })]));
    renderScreen();

    await screen.findByRole("heading", { name: "Hall 1" });
    const topic = row("Hall 1");
    expect(within(topic).getByText("TOPIC HALL")).toBeInTheDocument();
    const address = within(topic).getByRole("link", { name: "/communities/topic-1" });
    expect(address).toHaveAttribute("href", "/communities/topic-1");
    expect(within(topic).getByText("Topic 1")).toBeInTheDocument();
    expect(within(topic).getByText("42")).toBeInTheDocument();

    const chain = row("Akash Hall");
    expect(within(chain).getByText("CHAIN HALL")).toBeInTheDocument();
    expect(within(chain).getByText("akash")).toBeInTheDocument();
    expect(within(chain).getByRole("link", { name: "/communities/akash-hall" })).toHaveAttribute(
      "href",
      "/communities/akash-hall",
    );
    expect(within(chain).getByText("7")).toBeInTheDocument();

    // hall_kind null (or anything unknown) is just "Hall".
    expect(within(row("Hall 3")).getByText("HALL")).toBeInTheDocument();
  });

  it("shows the owner; only an exact `none` reads as no owner", async () => {
    const sam = { user_id: 31, handle: "sam", display_name: "Sam Weld", avatar_url: null };
    api.list.mockResolvedValue(
      listOf([
        hall(1, { owner: { state: "ok", user: sam } }),
        hall(2, { owner: { state: "none", user: null } }),
        hall(3, { owner: { state: "unknown", user: null } }),
        hall(4, { owner: { state: "ok", user: null } }),
        hall(5),
      ]),
    );
    renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });
    expect(row("Hall 1").textContent).toContain("Sam Weld");
    expect(row("Hall 2").textContent).toContain(HALL_COPY.noOwner);
    for (const name of ["Hall 3", "Hall 4"]) {
      expect(row(name).textContent).toContain(HALL_COPY.ownerUnknown);
      expect(row(name).textContent).not.toContain(HALL_COPY.noOwner);
    }
    // A server that doesn't send it yet: no field at all.
    expect(row("Hall 5").textContent).not.toMatch(/owner/i);
  });

  it("an unknown hall_kind is labelled Hall", async () => {
    api.list.mockResolvedValue(listOf([hall(1, { hall_kind: "dao" as unknown as AdminHall["hall_kind"] })]));
    renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });
    expect(within(row("Hall 1")).getByText("HALL")).toBeInTheDocument();
  });

  it("shows no dates, even when the server sends one", async () => {
    const dated = {
      ...hall(1),
      created_at: "2026-11-01T12:00:00Z",
      updated_at: "2026-11-20T09:30:00Z",
    } as unknown as AdminHall;
    api.list.mockResolvedValue(listOf([dated]));
    const { container } = renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });

    expect(container.querySelector("time")).toBeNull();
    expect(container.textContent).not.toMatch(/2026|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i);
    expect(screen.queryByText(/created|updated|ago\b/i)).toBeNull();
  });

  it("the first read asks for page 1 and sends no kind, chain or q", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });
    expect(paramsOf(0)).toEqual({ page: 1, page_size: 25 });
  });

  it("an empty list says so, with no filters to clear", async () => {
    api.list.mockResolvedValue(listOf([]));
    renderScreen();
    expect(await screen.findByRole("heading", { name: "No Halls yet." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "CLEAR FILTERS" })).toBeNull();
  });
});

describe("Halls list — filters in the URL", () => {
  it("the kind chips write ?kind= (page reset) and the request sends it", async () => {
    nav.searchParams = new URLSearchParams("page=3");
    api.list.mockResolvedValue(listOf([hall(1)], { page: 3, total_pages: 3 }));
    const { rerenderScreen } = renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });
    expect(screen.getByRole("button", { name: "ALL" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "TOPIC" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/halls?kind=topic", { scroll: false });

    nav.searchParams = new URLSearchParams("kind=topic");
    rerenderScreen();
    await waitFor(() => expect(lastParams()).toEqual({ page: 1, page_size: 25, kind: "topic" }));
    expect(screen.getByRole("button", { name: "TOPIC" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "CHAIN" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/halls?kind=chain", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "ALL" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/halls", { scroll: false });
  });

  it("the search box writes ?q= after the debounce, and the request sends q", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    const { rerenderScreen } = renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });

    const search = screen.getByLabelText("SEARCH");
    expect(search).toHaveAttribute("maxLength", "100");
    fireEvent.change(search, { target: { value: "  rust " } });
    expect(nav.replace).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/admin/halls?q=rust", { scroll: false }),
    );

    nav.searchParams = new URLSearchParams("q=rust");
    rerenderScreen();
    await waitFor(() => expect(lastParams()).toEqual({ page: 1, page_size: 25, q: "rust" }));
  });

  it("a filtered URL on load sends kind, q and page together", async () => {
    nav.searchParams = new URLSearchParams("kind=chain&q=akash&page=2");
    api.list.mockResolvedValue(listOf([CHAIN_HALL(2)], { page: 2, total_pages: 2 }));
    renderScreen();
    await screen.findByRole("heading", { name: "Akash Hall" });
    expect(paramsOf(0)).toEqual({ page: 2, page_size: 25, kind: "chain", q: "akash" });
    expect(screen.getByLabelText("SEARCH")).toHaveValue("akash");
  });

  it("an unknown kind or a bad page in the URL is ignored", async () => {
    nav.searchParams = new URLSearchParams("kind=dao&page=-4");
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });
    expect(paramsOf(0)).toEqual({ page: 1, page_size: 25 });
  });

  it("no matches under a filter offers Clear filters", async () => {
    nav.searchParams = new URLSearchParams("kind=topic&q=zzz");
    api.list.mockResolvedValue(listOf([]));
    renderScreen();
    expect(await screen.findByRole("heading", { name: "No Halls match." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CLEAR FILTERS" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/halls", { scroll: false });
  });
});

describe("Halls list — paging", () => {
  it("shows the page of the total and steps with NEXT / PREV", async () => {
    api.list.mockResolvedValue(listOf([hall(1)], { page: 1, total: 60, total_pages: 3 }));
    const { rerenderScreen } = renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });

    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(within(pager).getByText("PAGE 1 / 3")).toBeInTheDocument();
    fireEvent.click(within(pager).getByRole("button", { name: /NEXT/ }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/halls?page=2", { scroll: false });

    nav.searchParams = new URLSearchParams("kind=topic&page=2");
    api.list.mockResolvedValue(listOf([hall(26)], { page: 2, total: 60, total_pages: 3 }));
    rerenderScreen();
    await screen.findByRole("heading", { name: "Hall 26" });
    expect(lastParams()).toEqual({ page: 2, page_size: 25, kind: "topic" });
    expect(screen.getByText("PAGE 2 / 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /PREV/ }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/halls?kind=topic", { scroll: false });
  });

  it("one page shows no pager", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    await screen.findByRole("heading", { name: "Hall 1" });
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });
});

describe("Halls list — failed reads", () => {
  it.each(["rest_forbidden", "bcc_forbidden"])(
    "403 %s → Admin access required, no Retry, no Add a Hall",
    async (code) => {
      api.list.mockRejectedValue(new BccApiError(code, RAW, 403, null));
      renderScreen();
      expect(await screen.findByText("ADMIN ACCESS REQUIRED")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
      expect(screen.queryByRole("button", { name: HALL_COPY.addToggle })).toBeNull();
      expect(api.list).toHaveBeenCalledTimes(1);
      noRawText();
    },
  );

  it("404 rest_no_route → not available on the server yet, no Retry", async () => {
    api.list.mockRejectedValue(new BccApiError("rest_no_route", RAW, 404, null));
    renderScreen();
    expect(await screen.findByText("NOT AVAILABLE YET")).toBeInTheDocument();
    expect(screen.getByText(HALL_COPY.toolUnavailable)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
    expect(api.list).toHaveBeenCalledTimes(1);
    noRawText();
  });

  it("a 503 is a retryable failure, and Retry loads the list", async () => {
    api.list.mockRejectedValue(new BccApiError("bcc_unavailable", RAW, 503, null));
    renderScreen();
    const retry = await screen.findByRole("button", { name: /retry/i }, { timeout: 4000 });
    expect(screen.getByText("The Halls list is temporarily unavailable. Try again shortly.")).toBeInTheDocument();
    noRawText();

    api.list.mockResolvedValue(listOf([hall(1)]));
    fireEvent.click(retry);
    expect(await screen.findByRole("heading", { name: "Hall 1" })).toBeInTheDocument();
  });
});

// ═════════════════════════════════════════════════════════════════════

describe("Add a Hall — the form", () => {
  beforeEach(() => {
    api.list.mockResolvedValue(listOf([hall(1)]));
  });

  it("opens on Name and Close returns focus to the toggle", async () => {
    renderScreen();
    const form = await openAddForm();
    await waitFor(() => expect(within(form).getByLabelText("NAME")).toHaveFocus());
    expect(screen.getByRole("button", { name: HALL_COPY.addToggle })).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(within(form).getByRole("button", { name: HALL_COPY.close }));
    expect(screen.queryByRole("form", { name: HALL_COPY.addHeading })).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: HALL_COPY.addToggle })).toHaveFocus());
  });

  it("caps each field with maxLength", async () => {
    renderScreen();
    const form = await openAddForm();
    expect(within(form).getByLabelText("NAME")).toHaveAttribute("maxLength", "80");
    expect(within(form).getByLabelText("TOPIC LABEL")).toHaveAttribute("maxLength", "60");
    expect(within(form).getByLabelText("ADDRESS")).toHaveAttribute("maxLength", "50");
    expect(within(form).getByLabelText("DESCRIPTION")).toHaveAttribute("maxLength", "1000");
  });

  it("previews the permanent address live, with the warning", async () => {
    renderScreen();
    const form = await openAddForm();
    const preview = within(form).getByTestId("hall-address-preview");
    expect(preview).toHaveTextContent(/^\/communities\/$/);
    fireEvent.change(within(form).getByLabelText("ADDRESS"), { target: { value: " rust-builders " } });
    expect(preview).toHaveTextContent(/^\/communities\/rust-builders$/);
    expect(within(form).getByText(HALL_COPY.slugPermanent)).toBeInTheDocument();
    // The input is described by the preview and the warning.
    const describedBy = within(form).getByLabelText("ADDRESS").getAttribute("aria-describedby") ?? "";
    const previewBlock = preview.parentElement as HTMLElement;
    expect(describedBy.split(" ")).toContain(previewBlock.id);
  });

  it("checks presence only, focuses the first gap and sends nothing", async () => {
    renderScreen();
    const form = await openAddForm();
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "   " } });
    submitAdd(form);
    expect(within(form).getByText(HALL_COPY.nameRequired)).toBeInTheDocument();
    expect(within(form).getByText(HALL_COPY.topicLabelRequired)).toBeInTheDocument();
    expect(within(form).getByText(HALL_COPY.slugRequired)).toBeInTheDocument();
    expect(within(form).getByLabelText("NAME")).toHaveAttribute("aria-invalid", "true");
    expect(within(form).getByLabelText("NAME")).toHaveFocus();
    expect(api.create).not.toHaveBeenCalled();
  });

  it("sends the trimmed body, without an empty description", async () => {
    api.create.mockResolvedValue(created("created"));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form, { description: "   " });
    submitAdd(form);
    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(api.create).toHaveBeenCalledWith({
      name: "Rust Builders",
      topic_label: "Rust",
      topic_slug: "rust-builders",
    });
  });

  it("sends a trimmed description when there is one", async () => {
    api.create.mockResolvedValue(created("created"));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form, { description: "  For Rust people.  " });
    submitAdd(form);
    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(api.create.mock.calls[0]?.[0]).toEqual({
      name: "Rust Builders",
      topic_label: "Rust",
      topic_slug: "rust-builders",
      description: "For Rust people.",
    });
  });
});

describe("Add a Hall — outcomes", () => {
  beforeEach(() => {
    api.list.mockResolvedValue(listOf([hall(1)]));
  });

  it("created: 'Hall created.' with a link to it, the form clears, the list refreshes", async () => {
    api.create.mockResolvedValue(created("created"));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);

    const status = await screen.findByText(HALL_COPY.created);
    const line = status.closest('[role="status"]') as HTMLElement;
    expect(line).not.toBeNull();
    expect(within(line).getByRole("link", { name: "Open Rust Builders" })).toHaveAttribute(
      "href",
      "/communities/rust-builders",
    );
    expect(screen.queryByText(HALL_COPY.incomplete)).toBeNull();
    expect(screen.queryByText(HALL_COPY.auditDegraded)).toBeNull();
    expect(within(form).getByLabelText("NAME")).toHaveValue("");
    expect(within(form).getByLabelText("ADDRESS")).toHaveValue("");
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    noRawText();
  });

  it("incomplete: a distinct alert, never 'Hall created.', and the form keeps its values", async () => {
    api.create.mockResolvedValue(created("incomplete"));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(HALL_COPY.incomplete);
    expect(screen.queryByText(HALL_COPY.created)).toBeNull();
    expect(screen.queryByRole("link", { name: /Open Rust Builders/ })).toBeNull();
    expect(within(form).getByLabelText("NAME")).toHaveValue("  Rust Builders  ");
    expect(within(form).getByLabelText("TOPIC LABEL")).toHaveValue(" Rust ");
    expect(within(form).getByLabelText("ADDRESS")).toHaveValue(" rust-builders ");
    noRawText();

    // Resubmitting the same topic is the repair.
    api.create.mockResolvedValue(created("created"));
    submitAdd(form);
    await screen.findByText(HALL_COPY.created);
    expect(api.create).toHaveBeenCalledTimes(2);
    expect(api.create.mock.calls[1]?.[0]).toEqual(api.create.mock.calls[0]?.[0]);
  });

  it("a status that isn't exactly 'created' is not a success (fail closed)", async () => {
    api.create.mockResolvedValue(
      created("pending" as unknown as CreateAdminHallResponse["status"]),
    );
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    expect(await screen.findByText(HALL_COPY.incomplete)).toBeInTheDocument();
    expect(screen.queryByText(HALL_COPY.created)).toBeNull();
  });

  it.each([
    ["created", HALL_COPY.created],
    ["incomplete", HALL_COPY.incomplete],
  ] as const)("audit_degraded on %s adds the audit line", async (status, lineCopy) => {
    api.create.mockResolvedValue(created(status, { audit_degraded: true }));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    await screen.findByText(lineCopy, { exact: false });
    expect(screen.getByText(HALL_COPY.auditDegraded)).toBeInTheDocument();
  });
});

describe("Add a Hall — 400 field errors", () => {
  beforeEach(() => {
    api.list.mockResolvedValue(listOf([hall(1)]));
  });

  it.each([
    ["name", "NAME"],
    ["topic_label", "TOPIC LABEL"],
    ["topic_slug", "ADDRESS"],
    ["description", "DESCRIPTION"],
  ])("data.field %s lands on the %s input", async (field, label) => {
    api.create.mockRejectedValue(apiError("bcc_invalid_request", 400, { field }));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form, { description: "Some words" });
    submitAdd(form);

    const input = within(form).getByLabelText(label);
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    const errorId = (input.getAttribute("aria-describedby") ?? "").split(" ").find((id) => id.endsWith("-error"));
    expect(errorId).toBeDefined();
    expect(document.getElementById(errorId as string)).toHaveTextContent(HALL_COPY.fieldRejected);
    expect(input).toHaveFocus();
    // The other inputs stay valid.
    for (const other of ["NAME", "TOPIC LABEL", "ADDRESS", "DESCRIPTION"].filter((l) => l !== label)) {
      expect(within(form).getByLabelText(other)).toHaveAttribute("aria-invalid", "false");
    }
    noRawText();
  });

  it.each([
    ["empty", "topic_label", "TOPIC LABEL"],
    ["too_long", "name", "NAME"],
    ["markup", "description", "DESCRIPTION"],
    ["markup", "name", "NAME"],
    ["format", "topic_slug", "ADDRESS"],
    ["no_letter", "topic_slug", "ADDRESS"],
    ["ends_with_hall", "topic_slug", "ADDRESS"],
    ["reserved", "topic_slug", "ADDRESS"],
  ])("invalid_value rule %s has its own line (on %s)", async (rule, field, label) => {
    api.create.mockRejectedValue(
      apiError("bcc_invalid_request", 400, { reason: "invalid_value", field, rule }),
    );
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);

    const input = within(form).getByLabelText(label);
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    expect(within(form).getByText(HALL_RULE_COPY[rule] as string)).toBeInTheDocument();
    expect(within(form).queryByText(HALL_COPY.fieldRejected)).toBeNull();
    noRawText();
  });

  it.each([
    ["format", "name", "NAME"],
    ["format", "description", "DESCRIPTION"],
    ["format", "topic_label", "TOPIC LABEL"],
  ])("rule %s on %s (a non-string value) gets the general field line, not the address advice", async (rule, field, label) => {
    api.create.mockRejectedValue(
      apiError("bcc_invalid_request", 400, { reason: "invalid_value", field, rule }),
    );
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);

    const input = within(form).getByLabelText(label);
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    expect(within(form).getByText(HALL_COPY.fieldRejected)).toBeInTheDocument();
    expect(within(form).queryByText(HALL_RULE_COPY["format"] as string)).toBeNull();
    noRawText();
  });

  it("the markup and no_letter lines read as agreed", () => {
    expect(HALL_RULE_COPY["markup"]).toBe("No HTML or links in this field.");
    expect(HALL_RULE_COPY["no_letter"]).toBe("Use at least one letter.");
  });

  it("an unknown rule falls back to the general field line", async () => {
    api.create.mockRejectedValue(apiError("bcc_invalid_request", 400, { field: "name", rule: "toString" }));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    expect(await within(form).findByText(HALL_COPY.fieldRejected)).toBeInTheDocument();
  });

  it.each([
    ["no data.field", undefined],
    ["a field this form doesn't have", { reason: "invalid_value", field: "kind", rule: "format" }],
    ["unknown_field", { reason: "unknown_field", field: "name" }],
  ])("%s → a form-level line", async (_label, data) => {
    api.create.mockRejectedValue(apiError("bcc_invalid_request", 400, data));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    expect(await screen.findByRole("alert")).toHaveTextContent(HALL_COPY.formRejected);
    for (const label of ["NAME", "TOPIC LABEL", "ADDRESS", "DESCRIPTION"]) {
      expect(within(form).getByLabelText(label)).toHaveAttribute("aria-invalid", "false");
    }
    noRawText();
  });
});

describe("Add a Hall — 409 and other failures (never the server's text)", () => {
  beforeEach(() => {
    api.list.mockResolvedValue(listOf([hall(1)]));
  });

  it.each([
    ["with a group_id", { reason: "topic_exists", group_id: 31 }],
    ["without one", { reason: "topic_exists" }],
  ])("topic_exists %s: its own line, no search hint (q matches names, not topics), and the list refreshes", async (_label, data) => {
    nav.searchParams = new URLSearchParams("kind=chain");
    api.create.mockRejectedValue(apiError("bcc_conflict", 409, data));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(HALL_COPY.topicExists);
    expect(within(alert).queryByRole("button")).toBeNull();
    noRawText();
    // The filters are untouched: nothing rewrites q from the topic label.
    expect(nav.replace).not.toHaveBeenCalled();
    // A 409 refreshes the list.
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
  });

  it.each([
    ["address_taken", HALL_COPY.addressTaken],
    ["create_in_progress", HALL_COPY.createInProgress],
    ["something_new", HALL_COPY.conflictFallback],
    [undefined, HALL_COPY.conflictFallback],
  ])("409 reason %s → its own line", async (reason, copy) => {
    api.create.mockRejectedValue(apiError("bcc_conflict", 409, reason !== undefined ? { reason } : undefined));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy);
    noRawText();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
  });

  it.each([
    ["503", apiError("bcc_unavailable", 503), HALL_COPY.unavailable],
    ["401", apiError("bcc_unauthorized", 401), HALL_COPY.signIn],
    ["rest_no_route", apiError("rest_no_route", 404), HALL_COPY.toolUnavailable],
    ["429", apiError("bcc_rate_limited", 429), HALL_COPY.rateLimited],
    ["500", apiError("bcc_internal_error", 500), HALL_COPY.generic],
  ])("%s → its line", async (_label, err, copy) => {
    api.create.mockRejectedValue(err);
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy);
    expect(within(form).getByLabelText("NAME")).toHaveValue("  Rust Builders  ");
    noRawText();
  });

  it("403 → the Admin access required panel", async () => {
    api.create.mockRejectedValue(apiError("rest_forbidden", 403));
    renderScreen();
    const form = await openAddForm();
    fillAddForm(form);
    submitAdd(form);
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("ADMIN ACCESS REQUIRED")).toBeInTheDocument();
    expect(alert).toHaveTextContent("Managing Halls is restricted to platform admins.");
    noRawText();
  });
});

// ═════════════════════════════════════════════════════════════════════

describe("Edit — which inputs are enabled (server flag, exactly true)", () => {
  it("a topic Hall with every flag true: all three enabled, focus on Name", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    const form = await openEdit("Hall 1");
    for (const label of ["NAME", "TOPIC LABEL", "DESCRIPTION"]) {
      expect(within(form).getByLabelText(label)).toBeEnabled();
    }
    expect(within(form).getByLabelText("NAME")).toHaveValue("Hall 1");
    expect(within(form).getByLabelText("TOPIC LABEL")).toHaveValue("Topic 1");
    expect(within(form).getByLabelText("DESCRIPTION")).toHaveValue("About Hall 1");
    await waitFor(() => expect(within(form).getByLabelText("NAME")).toHaveFocus());
  });

  /** The reason line a disabled input points at. */
  const reasonOf = (el: HTMLElement) => {
    const id = (el.getAttribute("aria-describedby") ?? "").split(" ").find((v) => v.endsWith("-reason"));
    return id === undefined ? null : document.getElementById(id);
  };

  it.each<[string, AdminHall]>([
    ["a chain Hall", CHAIN_HALL(2)],
    [
      "a Hall with no kind",
      hall(3, {
        name: "Akash Hall",
        hall_kind: null,
        topic: null,
        editable: { name: false, description: true, topic_label: false },
      }),
    ],
  ])("%s: description only; name and topic say why; focus on Description", async (_label, h) => {
    api.list.mockResolvedValue(listOf([h]));
    renderScreen();
    const form = await openEdit("Akash Hall");
    const name = within(form).getByLabelText("NAME");
    const topic = within(form).getByLabelText("TOPIC LABEL");
    expect(name).toBeDisabled();
    expect(topic).toBeDisabled();
    expect(within(form).getByLabelText("DESCRIPTION")).toBeEnabled();
    expect(reasonOf(name)).toHaveTextContent(HALL_COPY.renameTopicOnly);
    expect(reasonOf(topic)).toHaveTextContent(HALL_COPY.topicOnly);
    expect(HALL_COPY.renameTopicOnly).toBe("Only topic Halls can be renamed.");
    expect(HALL_COPY.topicOnly).toBe("Only topic Halls have a topic label.");
    expect(reasonOf(within(form).getByLabelText("DESCRIPTION"))).toBeNull();
    await waitFor(() => expect(within(form).getByLabelText("DESCRIPTION")).toHaveFocus());
  });

  it("a topic Hall whose name flag is false: disabled, with the general reason", async () => {
    api.list.mockResolvedValue(
      listOf([hall(1, { editable: { name: false, description: true, topic_label: true } })]),
    );
    renderScreen();
    const form = await openEdit("Hall 1");
    expect(within(form).getByLabelText("NAME")).toBeDisabled();
    expect(reasonOf(within(form).getByLabelText("NAME"))).toHaveTextContent(HALL_COPY.notEditable);
  });

  it.each<[string, unknown]>([
    ['"true" (a string)', { name: "true", description: true, topic_label: true }],
    ["1", { name: 1, description: true, topic_label: true }],
    ["missing", { description: true, topic_label: true }],
    ["null", { name: null, description: true, topic_label: true }],
  ])("editable.name %s → Name disabled (fail closed)", async (_label, editable) => {
    api.list.mockResolvedValue(listOf([hall(1, { editable: editable as AdminHall["editable"] })]));
    renderScreen();
    const form = await openEdit("Hall 1");
    expect(within(form).getByLabelText("NAME")).toBeDisabled();
    expect(within(form).getByLabelText("TOPIC LABEL")).toBeEnabled();
  });

  it("no editable object at all: every input disabled, focus on Cancel", async () => {
    const bare = { ...hall(1) } as Partial<AdminHall>;
    delete bare.editable;
    api.list.mockResolvedValue(listOf([bare as AdminHall]));
    renderScreen();
    const form = await openEdit("Hall 1");
    for (const label of ["NAME", "TOPIC LABEL", "DESCRIPTION"]) {
      expect(within(form).getByLabelText(label)).toBeDisabled();
    }
    await waitFor(() => expect(within(form).getByRole("button", { name: HALL_COPY.cancel })).toHaveFocus());
  });
});

describe("Edit — what is sent", () => {
  it("sends ONLY the changed, enabled fields (trimmed)", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockResolvedValue({ hall: hall(1, { name: "Rustaceans" }), audit_degraded: false });
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "  Rustaceans " } });
    // Whitespace around an unchanged value is not a change.
    fireEvent.change(within(form).getByLabelText("TOPIC LABEL"), { target: { value: " Topic 1 " } });
    saveEdit(form);
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith(1, { name: "Rustaceans" });
  });

  it("a chain Hall sends only its description", async () => {
    api.list.mockResolvedValue(listOf([CHAIN_HALL(2)]));
    api.update.mockResolvedValue({ hall: CHAIN_HALL(2), audit_degraded: false });
    renderScreen();
    const form = await openEdit("Akash Hall");
    fireEvent.change(within(form).getByLabelText("DESCRIPTION"), { target: { value: "Akash people." } });
    saveEdit(form);
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith(2, { description: "Akash people." });
  });

  it("clearing the description sends an empty description", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockResolvedValue({ hall: hall(1, { description: "" }), audit_degraded: false });
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("DESCRIPTION"), { target: { value: "   " } });
    saveEdit(form);
    await waitFor(() => expect(api.update).toHaveBeenCalledWith(1, { description: "" }));
  });

  it("nothing changed: no request, and it says so", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    const form = await openEdit("Hall 1");
    saveEdit(form);
    expect(await within(form).findByText(HALL_COPY.nothingChanged)).toBeInTheDocument();
    expect(api.update).not.toHaveBeenCalled();
  });

  it("an emptied name is refused on the client", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "  " } });
    saveEdit(form);
    expect(within(form).getByText(HALL_COPY.nameRequired)).toBeInTheDocument();
    expect(api.update).not.toHaveBeenCalled();
  });
});

describe("Edit — outcomes and focus", () => {
  it("success: 'Hall updated.', the panel closes, focus on the row, the list refreshes", async () => {
    api.list.mockResolvedValue(listOf([hall(1), hall(2)]));
    api.update.mockResolvedValue({ hall: hall(1, { name: "Rustaceans" }), audit_degraded: false });
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Rustaceans" } });
    saveEdit(form);

    const status = await screen.findByText(HALL_COPY.updated);
    expect(status.closest('[role="status"]')).not.toBeNull();
    expect(screen.queryByRole("form", { name: HALL_COPY.editHeading })).toBeNull();
    await waitFor(() => expect(row("Hall 1")).toHaveFocus());
    expect(screen.queryByText(HALL_COPY.auditDegraded)).toBeNull();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
  });

  it("audit_degraded on an edit adds the audit line", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockResolvedValue({ hall: hall(1), audit_degraded: true });
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("DESCRIPTION"), { target: { value: "New words" } });
    saveEdit(form);
    await screen.findByText(HALL_COPY.updated);
    expect(screen.getByText(HALL_COPY.auditDegraded)).toBeInTheDocument();
  });

  it("Cancel closes the panel and returns focus to the Edit button", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.click(within(form).getByRole("button", { name: HALL_COPY.cancel }));
    expect(screen.queryByRole("form", { name: HALL_COPY.editHeading })).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: `${HALL_COPY.edit} Hall 1` })).toHaveFocus(),
    );
    expect(api.update).not.toHaveBeenCalled();
  });

  it("404: 'That Hall no longer exists.', the panel closes and the list refreshes", async () => {
    api.list.mockResolvedValueOnce(listOf([hall(1), hall(2)])).mockResolvedValue(listOf([hall(2)]));
    api.update.mockRejectedValue(apiError("bcc_not_found", 404));
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Gone" } });
    saveEdit(form);

    expect(await screen.findByRole("alert")).toHaveTextContent(HALL_COPY.gone);
    expect(screen.queryByRole("form", { name: HALL_COPY.editHeading })).toBeNull();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Hall 1" })).toBeNull());
    noRawText();
  });

  it.each([
    ["something_new", HALL_COPY.conflictFallback],
    ["address_taken", HALL_COPY.addressTaken],
  ])("409 %s: its line in the panel, never the server's text, and the list refreshes", async (reason, copy) => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockRejectedValue(apiError("bcc_conflict", 409, { reason }));
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Changed" } });
    saveEdit(form);

    expect(await within(form).findByRole("alert")).toHaveTextContent(copy);
    noRawText();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    // The panel stays, with the admin's edit.
    expect(within(row("Hall 1")).getByLabelText("NAME")).toHaveValue("Changed");
  });

  it("400 not_editable: a form line (not on the input), and the list refreshes", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockRejectedValue(
      apiError("bcc_invalid_request", 400, { reason: "not_editable", field: "name" }),
    );
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Renamed" } });
    saveEdit(form);

    expect(await within(form).findByRole("alert")).toHaveTextContent(
      "That field can't be changed on this Hall.",
    );
    expect(within(form).getByLabelText("NAME")).toHaveAttribute("aria-invalid", "false");
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    noRawText();
  });

  it("400 not_editable whose refresh disables the field: the input shows the Hall's name, not the unsaved one", async () => {
    api.list
      .mockResolvedValueOnce(listOf([hall(1)]))
      .mockResolvedValue(listOf([hall(1, { editable: { name: false, description: true, topic_label: true } })]));
    api.update.mockRejectedValue(
      apiError("bcc_invalid_request", 400, { reason: "not_editable", field: "name" }),
    );
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Renamed" } });
    saveEdit(form);

    expect(await within(form).findByRole("alert")).toHaveTextContent(HALL_COPY.fieldNotEditable);
    await waitFor(() => expect(within(form).getByLabelText("NAME")).toBeDisabled());
    expect(within(form).getByLabelText("NAME")).toHaveValue("Hall 1");
    // The fields that stay enabled keep the admin's drafts.
    expect(within(form).getByLabelText("TOPIC LABEL")).toBeEnabled();
  });

  it("400 nothing_to_change: 'Nothing to save.' as a status line, not an alert", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockRejectedValue(apiError("bcc_invalid_request", 400, { reason: "nothing_to_change" }));
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Hall 1 again" } });
    saveEdit(form);

    const line = await within(form).findByText("Nothing to save.");
    expect(line.closest('[role="status"]')).not.toBeNull();
    expect(within(form).queryByRole("alert")).toBeNull();
    noRawText();
  });

  it("400 unknown_field: the general form line", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockRejectedValue(apiError("bcc_invalid_request", 400, { reason: "unknown_field" }));
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Renamed" } });
    saveEdit(form);
    expect(await within(form).findByRole("alert")).toHaveTextContent(HALL_COPY.formRejected);
  });

  it("an edit's 503 says part of it may be saved (§4.34), keeps the panel and its values; Save again resends the same body", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update
      // §4.34: a PATCH 503 carries no data.
      .mockRejectedValueOnce(apiError("bcc_unavailable", 503))
      .mockResolvedValue({ hall: hall(1, { name: "Renamed" }), audit_degraded: false });
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Renamed" } });
    saveEdit(form);

    // The name/description write can land before the topic-label write
    // fails, so an edit's 503 never claims that nothing changed.
    expect(await within(form).findByRole("alert")).toHaveTextContent(HALL_COPY.editUnavailable);
    expect(within(form).queryByText(HALL_COPY.unavailable)).toBeNull();
    expect(within(form).getByLabelText("NAME")).toHaveValue("Renamed");
    noRawText();
    saveEdit(form);
    await screen.findByText(HALL_COPY.updated);
    expect(api.update).toHaveBeenCalledTimes(2);
    expect(api.update.mock.calls[1]).toEqual(api.update.mock.calls[0]);
  });

  it("a 400 naming an enabled field lands on that input, with the rule's line", async () => {
    api.list.mockResolvedValue(listOf([hall(1)]));
    api.update.mockRejectedValue(
      apiError("bcc_invalid_request", 400, { reason: "invalid_value", field: "name", rule: "too_long" }),
    );
    renderScreen();
    const form = await openEdit("Hall 1");
    fireEvent.change(within(form).getByLabelText("NAME"), { target: { value: "Longer name" } });
    saveEdit(form);
    const input = within(form).getByLabelText("NAME");
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    expect(within(form).getByText(HALL_RULE_COPY["too_long"] as string)).toBeInTheDocument();
    expect(input).toHaveFocus();
    noRawText();
  });

  it("a 400 naming a field that isn't enabled → a form-level line", async () => {
    api.list.mockResolvedValue(listOf([CHAIN_HALL(2)]));
    api.update.mockRejectedValue(apiError("bcc_invalid_request", 400, { field: "name" }));
    renderScreen();
    const form = await openEdit("Akash Hall");
    fireEvent.change(within(form).getByLabelText("DESCRIPTION"), { target: { value: "Words" } });
    saveEdit(form);
    expect(await within(form).findByRole("alert")).toHaveTextContent(HALL_COPY.formRejected);
    expect(within(form).getByLabelText("NAME")).toHaveAttribute("aria-invalid", "false");
  });
});
