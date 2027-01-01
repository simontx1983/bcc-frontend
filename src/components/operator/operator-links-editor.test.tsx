/** The operator's links form: what is sent, what is marked, and what is kept. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OperatorDescriptionEditor } from "@/components/operator/OperatorDescriptionEditor";
import { OperatorLinksEditor } from "@/components/operator/OperatorLinksEditor";
import { BccApiError, type OperatorLink } from "@/lib/api/types";
import type { OperatorLinkValues } from "@/lib/validators/operator-links";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: (...a: unknown[]) => api(...a) }));
const viewer = vi.hoisted(() => ({ scope: "7" as string | null }));
vi.mock("@/hooks/useViewerScope", () => ({ useViewerScope: () => viewer.scope }));

const CAN = { can_edit: { allowed: true, unlock_hint: null, reason_code: null } };
const NONE: OperatorLinkValues = { website_url: "", x_url: "", discord_url: "", telegram_url: "" };
const answer = (links: Partial<OperatorLinkValues> = {}, permissions: unknown = CAN) => ({
  profile: { brand_name: "", bio: "Our words", ...NONE, ...links },
  permissions,
});

function show(pages = 3, both = false, qc = new QueryClient()) {
  const view = render(
    <QueryClientProvider client={qc}>
      {both && <OperatorDescriptionEditor pageCount={pages} />}
      <OperatorLinksEditor pageCount={pages} />
    </QueryClientProvider>,
  );
  return { qc, leave: view.unmount };
}

const box = (name: string) => screen.findByRole("textbox", { name });
const save = () => screen.getByRole("button", { name: /^Sav/ });
const cancel = () => screen.getByRole("button", { name: "Cancel" });
const type = async (name: string, value: string) => fireEvent.change(await box(name), { target: { value } });
const patch = (body: Partial<OperatorLinkValues>) => ["me/operator-profile", { method: "PATCH", body }];
const kept = (): unknown => JSON.parse(window.sessionStorage.getItem("bcc.validator.links::7") ?? "null");
const keep = (draft: unknown) => window.sessionStorage.setItem("bcc.validator.links::7", JSON.stringify(draft));
const closingAsks = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
const later = () => {
  let reply: (value: unknown) => void = () => {};
  const promise = new Promise((resolve) => { reply = resolve; });
  return { promise, reply: (value: unknown) => reply(value) };
};
const BACK = "Your unsaved changes are back. Press Save to keep them.";
const NOTHING_SAVED = "Nothing was saved yet. Check the marked boxes.";

afterEach(cleanup);
beforeEach(() => {
  api.mockReset();
  viewer.scope = "7";
  window.sessionStorage.clear();
});

it("shows what is saved, and offers nothing to save", async () => {
  api.mockResolvedValue(answer({ website_url: "https://ironforge.example", x_url: "https://x.com/mara" }));
  show();
  expect(await box("Website")).toHaveValue("https://ironforge.example");
  expect(await box("X")).toHaveValue("https://x.com/mara");
  expect(await box("Discord")).toHaveValue("");
  expect(await box("Telegram")).toHaveValue("");
  expect(save()).toBeDisabled();
  expect(cancel()).toBeDisabled();
  expect(
    screen.getByText("Show on all 3 of your validator pages, under your description. Leave a box empty to show nothing."),
  ).toBeInTheDocument();
});

it("works before anything was ever saved, and says one page for one page", async () => {
  api.mockResolvedValueOnce({ profile: null, permissions: CAN }).mockResolvedValueOnce(answer({ x_url: "https://x.com/mara" }));
  show(1);
  await type("X", "x.com/mara");
  expect(screen.getByText(/^Show on your validator page, under/)).toBeInTheDocument();
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ x_url: "https://x.com/mara" }));
});

it("sends only what changed, written out in full", async () => {
  const before = { website_url: "https://ironforge.example", telegram_url: "https://t.me/mara" };
  api
    .mockResolvedValueOnce(answer(before))
    .mockResolvedValueOnce(answer({ website_url: "https://ironforge.example", x_url: "https://x.com/mara" }));
  show();
  await type("X", " x.com/mara ");
  await type("Telegram", "");
  fireEvent.click(save());
  expect(await screen.findByText("Saved. Your public pages update within about a minute.")).toBeInTheDocument();
  expect(api).toHaveBeenLastCalledWith(...patch({ x_url: "https://x.com/mara", telegram_url: "" }));
  expect(await box("X")).toHaveValue("https://x.com/mara");
  expect(await box("Telegram")).toHaveValue("");
  expect(save()).toBeDisabled();
  expect(kept()).toBeNull();
});

it("marks each mistake on Save, sends nothing, and goes to the first", async () => {
  api.mockResolvedValue(answer());
  show();
  await type("X", "https://elsewhere.example");
  await type("Discord", "nope");
  // Not while somebody is still typing.
  expect(await box("X")).toHaveAttribute("aria-invalid", "false");
  fireEvent.click(save());
  expect(screen.getByRole("alert")).toHaveTextContent(NOTHING_SAVED);
  expect(await box("X")).toHaveFocus();
  expect(await box("X")).toBeInvalid();
  expect(await box("X")).toHaveAccessibleDescription("Enter the address of a profile on X, such as https://x.com/yourname.");
  expect(await box("Discord")).toHaveAccessibleDescription("Enter a full address, such as https://example.com.");
  expect(await box("Website")).toBeValid();
  expect(api).toHaveBeenCalledTimes(1);

  // A mark goes as soon as its box is right.
  await type("X", "https://x.com/mara");
  expect(await box("X")).toBeValid();
  expect(screen.getByRole("alert")).toHaveTextContent(NOTHING_SAVED);
  await type("Discord", "");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("a saved address the pages don't show says why, and doesn't stop the others", async () => {
  api
    .mockResolvedValueOnce(answer({ x_url: "https://elsewhere.example/mara" }))
    .mockResolvedValueOnce(answer({ x_url: "https://elsewhere.example/mara", discord_url: "https://discord.gg/ab" }));
  show();
  expect(await box("X")).toHaveAccessibleDescription("Enter the address of a profile on X, such as https://x.com/yourname.");
  expect(screen.queryByRole("alert")).toBeNull();
  await type("Discord", "discord.gg/ab");
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ discord_url: "https://discord.gg/ab" }));
});

it("a saved http address is shown on the pages, so it isn't marked", async () => {
  api.mockResolvedValue(answer({ website_url: "http://ironforge.example" }));
  show();
  expect(await box("Website")).toBeValid();
});

it("sends nothing when the address only looks different", async () => {
  api.mockResolvedValue(answer({ website_url: "https://ironforge.example" }));
  show();
  await type("Website", "ironforge.example/");
  save().focus();
  fireEvent.click(save(), { detail: 0 });
  expect(await box("Website")).toHaveValue("https://ironforge.example");
  expect(await box("Website")).toHaveFocus();
  expect(api).toHaveBeenCalledTimes(1);
  expect(kept()).toBeNull();
});

it.each([
  ["bcc_profile_save_failed", 503, "Your links could not be saved. They are still here. Try again."],
  ["bcc_invalid_request", 400, "Your links could not be saved. They are still here. Try again."],
  ["bcc_unavailable", 503, "Your links may not have been saved. They are still here. Press Save again to make sure."],
  ["bcc_forbidden", 403, "Your account can't change these links. Your links are still here."],
  ["bcc_unauthorized", 401, "Your session expired. Sign in again, then save. Your links are still here."],
  ["bcc_rate_limited", 429, "Saving too fast. Wait a moment and try again."],
])("keeps the links when the save fails with %s", async (code, status, words) => {
  api.mockResolvedValueOnce(answer()).mockRejectedValueOnce(new BccApiError(code, "private server detail", status, null));
  show();
  await type("X", "x.com/mara");
  fireEvent.click(save());
  expect(await screen.findByText(words)).toHaveAttribute("role", "alert");
  expect(await box("X")).toHaveValue("https://x.com/mara");
  expect(kept()).toEqual({ x_url: "https://x.com/mara" });
  expect(save()).toBeEnabled();
});

it.each([["saved", true], ["failed", false]])("a %s keyboard save returns focus to the box used last", async (_name, succeeds) => {
  api.mockResolvedValueOnce(answer());
  if (succeeds) api.mockResolvedValueOnce(answer({ discord_url: "https://discord.gg/ab" }));
  else api.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "", 503, null));
  show();
  (await box("Discord")).focus();
  await type("Discord", "discord.gg/ab");
  save().focus();
  fireEvent.click(save(), { detail: 0 });
  const field = await box("Discord");
  await waitFor(() => expect(field).toHaveFocus());
});

it("Cancel puts back what is saved, and the marks go", async () => {
  api.mockResolvedValue(answer({ x_url: "https://x.com/mara" }));
  show();
  await type("X", "nope");
  fireEvent.click(save());
  expect(screen.getByRole("alert")).toBeInTheDocument();
  fireEvent.click(cancel(), { detail: 0 });
  expect(await box("X")).toHaveValue("https://x.com/mara");
  expect(await box("X")).toBeValid();
  expect(await box("X")).toHaveFocus();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(kept()).toBeNull();
  // New typing is not marked at once.
  await type("X", "n");
  expect(await box("X")).toBeValid();
});

it("while staff hide the profile, promises nothing and can still be saved", async () => {
  const hidden = { hidden_at: "2026-12-10T12:00:00Z" };
  api
    .mockResolvedValueOnce({ ...answer(), ...hidden })
    .mockResolvedValueOnce({ ...answer({ x_url: "https://x.com/mara" }), ...hidden });
  show();
  await type("X", "x.com/mara");
  expect(screen.getByText("Your links are hidden")).toBeInTheDocument();
  expect(screen.getByText(/^Staff hid your profile on .*2026.*Staff decide when they show again\.$/)).toBeInTheDocument();
  expect(screen.queryByText(/^Show on/)).toBeNull();
  fireEvent.click(save());
  expect(await screen.findByText("Saved. They stay hidden until staff show them again.")).toBeInTheDocument();
  expect(screen.queryByText(/public pages update/)).toBeNull();
});

it("shows only what is saved to an operator who may not change it, and keeps theirs", async () => {
  keep({ x_url: "https://x.com/new" });
  const blocked = { can_edit: { allowed: false, unlock_hint: "Not now.", reason_code: null } };
  api.mockResolvedValue(answer({ x_url: "https://elsewhere.example" }, blocked));
  show();
  expect(await box("X")).toHaveValue("https://elsewhere.example");
  expect(await box("X")).toBeDisabled();
  expect(await box("X")).toBeValid();
  expect(screen.getByText("Not now.")).toBeInTheDocument();
  expect(screen.queryByText(BACK)).toBeNull();
  expect(closingAsks()).toBe(false);
  expect(kept()).toEqual({ x_url: "https://x.com/new" });
});

it("offers a retry when the links cannot be read", async () => {
  api.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "", 503, null)).mockResolvedValueOnce(answer());
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load your links.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await box("X")).toBeInTheDocument();
});

/* Leaving the page with unsaved links. */

it("brings unsaved links back, an emptied box too", async () => {
  api.mockResolvedValue(answer({ website_url: "https://ironforge.example" }));
  const first = show();
  await type("Website", "");
  await type("X", "x.com/ma");
  expect(closingAsks()).toBe(true);
  first.leave();
  expect(closingAsks()).toBe(false);
  show();
  expect(await screen.findByText(BACK)).toBeInTheDocument();
  expect(await box("Website")).toHaveValue("");
  expect(await box("X")).toHaveValue("x.com/ma");
});

it("forgets a kept link that has been saved somewhere else since, and only that one", async () => {
  keep({ x_url: "https://x.com/mara", discord_url: "discord.gg/ab" });
  api.mockResolvedValue(answer({ x_url: "https://x.com/mara" }));
  show();
  await waitFor(() => expect(kept()).toEqual({ discord_url: "discord.gg/ab" }));
  expect(screen.getByText(BACK)).toBeInTheDocument();
});

it("compares kept links with the server's of now, not with an old copy", async () => {
  keep({ x_url: "https://x.com/first" });
  const qc = new QueryClient();
  qc.setQueryData(["me", "operator-profile"], answer({ x_url: "https://x.com/first" }));
  const { promise, reply } = later();
  api.mockReturnValue(promise);
  show(3, false, qc);
  expect(await box("X")).toHaveValue("https://x.com/first");
  expect(kept()).toEqual({ x_url: "https://x.com/first" });
  reply(answer({ x_url: "https://x.com/second" }));
  expect(await screen.findByText(BACK)).toBeInTheDocument();
  expect(await box("X")).toHaveValue("https://x.com/first");
});

it.each([["not JSON", "{"], ["a list", "[1]"], ["other things", '{"x_url":5,"bio":"a"}']])("ignores kept links that are %s", async (_name, raw) => {
  window.sessionStorage.setItem("bcc.validator.links::7", raw);
  api.mockResolvedValue(answer());
  show();
  expect(await box("X")).toHaveValue("");
  expect(screen.queryByText(BACK)).toBeNull();
});

it("a save that lands after leaving forgets only what it saved", async () => {
  const { promise, reply } = later();
  api.mockResolvedValueOnce(answer()).mockReturnValueOnce(promise);
  const { qc, leave } = show();
  await type("X", "x.com/mara");
  fireEvent.click(save());
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  leave();
  keep({ x_url: "https://x.com/mara", discord_url: "discord.gg/since" });
  const after = answer({ x_url: "https://x.com/mara" });
  reply(after);
  await waitFor(() => expect(qc.getQueryData(["me", "operator-profile"])).toEqual(after));
  expect(kept()).toEqual({ discord_url: "discord.gg/since" });
});

/* Beside the description. */

it("saving links leaves a half-written description alone, and the two saves go one after the other", async () => {
  const first = later();
  api
    .mockResolvedValueOnce(answer())
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce({ ...answer({ x_url: "https://x.com/mara" }), profile: { ...answer({ x_url: "https://x.com/mara" }).profile, bio: "New words" } });
  show(3, true);
  const text = await screen.findByRole("textbox", { name: "Your description" });
  await type("X", "x.com/mara");
  fireEvent.change(text, { target: { value: "New words" } });
  const [saveText, saveLinks] = screen.getAllByRole("button", { name: "Save" });
  if (saveText === undefined || saveLinks === undefined) throw new Error("two forms");
  fireEvent.click(saveLinks);
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  fireEvent.click(saveText);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(api).toHaveBeenCalledTimes(2);
  expect(text).toHaveValue("New words");
  first.reply(answer({ x_url: "https://x.com/mara" }));
  await waitFor(() => expect(screen.getAllByText(/^Saved\./)).toHaveLength(2));
  expect(api).toHaveBeenNthCalledWith(2, ...patch({ x_url: "https://x.com/mara" }));
  expect(api).toHaveBeenNthCalledWith(3, "me/operator-profile", { method: "PATCH", body: { bio: "New words" } });
  expect(text).toHaveValue("New words");
  expect(await box("X")).toHaveValue("https://x.com/mara");
});

/* YouTube and links of their own: only on a server that can store them. */

const LIMITS = { link_limits: { max: 5, label_max: 30, url_max: 255 } };
const DOCS = { label: "Docs", url: "https://docs.example" };
const STATUS = { label: "Status page", url: "https://status.example" };
const full = (own: OperatorLink[] = [], links: Partial<OperatorLinkValues> = {}) => ({
  ...answer({ youtube_url: "", links: own, ...links }),
  ...LIMITS,
});
const row = (number: number) => screen.findByRole("group", { name: `Link ${number}` });
const rowBox = async (number: number, name: "Name" | "Address") => within(await row(number)).getByRole("textbox", { name });
const typeRow = async (number: number, name: "Name" | "Address", value: string) =>
  fireEvent.change(await rowBox(number, name), { target: { value } });
const addLink = () => screen.queryByRole("button", { name: "Add a link" });
const press = (button: HTMLElement | null) => {
  if (button === null) throw new Error("no button");
  button.focus();
  fireEvent.click(button);
};
const remove = async (number: number) => press(within(await row(number)).getByRole("button", { name: "Remove" }));
const rowCount = () => screen.queryAllByRole("group", { name: /^Link \d$/ }).length;
const refusal = (field?: string) =>
  new BccApiError("bcc_invalid_request", "private server detail", 400, {
    error: { code: "bcc_invalid_request", message: "", status: 400, ...(field !== undefined && { data: { field } }) },
  } as never);

it("a server that can't store them gets neither the boxes nor the fields", async () => {
  api.mockResolvedValueOnce(answer()).mockResolvedValueOnce(answer({ x_url: "https://x.com/mara" }));
  show();
  await type("X", "x.com/mara");
  expect(screen.queryByRole("textbox", { name: "YouTube" })).toBeNull();
  expect(screen.queryByText("Links of your own")).toBeNull();
  expect(addLink()).toBeNull();
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ x_url: "https://x.com/mara" }));
});

it("works before anything was ever saved, with own links too", async () => {
  api.mockResolvedValueOnce({ profile: null, permissions: CAN, ...LIMITS }).mockResolvedValueOnce(full([DOCS]));
  show();
  await type("YouTube", "");
  expect(screen.getByText("Up to 5, each with a name and an address. Visitors see the name and the site it leads to.")).toBeInTheDocument();
  expect(screen.getByText("0 / 5")).toBeInTheDocument();
  press(addLink());
  await typeRow(1, "Name", " Docs ");
  await typeRow(1, "Address", "docs.example");
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ links: [DOCS] }));
  expect(await rowBox(1, "Address")).toHaveValue("https://docs.example");
  expect(kept()).toBeNull();
});

it("YouTube is saved like the other addresses, without the links beside it", async () => {
  api.mockResolvedValueOnce(full([DOCS])).mockResolvedValueOnce(full([DOCS], { youtube_url: "https://youtube.com/@mara" }));
  show();
  await type("YouTube", "https://vimeo.example/mara");
  fireEvent.click(save());
  expect(await box("YouTube")).toHaveAccessibleDescription("Enter an address on youtube.com or youtu.be.");
  await type("YouTube", "youtube.com/@mara");
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ youtube_url: "https://youtube.com/@mara" }));
});

it("sends the whole list in its order, without the empty ones", async () => {
  const after = [DOCS, { label: "Our code", url: "https://code.example/us" }];
  api.mockResolvedValueOnce(full([DOCS, STATUS])).mockResolvedValueOnce(full(after));
  show();
  await remove(2);
  press(addLink());
  press(addLink());
  expect(screen.getByText("3 / 5")).toBeInTheDocument();
  await typeRow(3, "Name", "Our code");
  await typeRow(3, "Address", "code.example/us");
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ links: after }));
  expect(rowCount()).toBe(2);
});

it("the last one removed sends an empty list", async () => {
  api.mockResolvedValueOnce(full([DOCS])).mockResolvedValueOnce(full());
  show();
  await remove(1);
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ links: [] }));
});

it("the button to add goes at the server's limit, and comes back below it", async () => {
  api.mockResolvedValue({ ...full([DOCS]), link_limits: { ...LIMITS.link_limits, max: 2 } });
  show();
  await row(1);
  press(addLink());
  expect(screen.getByText("2 / 2")).toBeInTheDocument();
  expect(addLink()).toBeNull();
  await remove(2);
  expect(addLink()).toBeInTheDocument();
});

it("an empty link alone is nothing to save, and closing the tab asks nothing", async () => {
  api.mockResolvedValue(full([DOCS]));
  show();
  await row(1);
  press(addLink());
  expect(rowCount()).toBe(2);
  expect(save()).toBeDisabled();
  expect(closingAsks()).toBe(false);
});

it("marks what an own link misses, sends nothing, and goes to the first", async () => {
  api.mockResolvedValue(full([DOCS]));
  show();
  await row(1);
  press(addLink());
  press(addLink());
  await typeRow(2, "Address", "status.example");
  await typeRow(3, "Name", "Our code");
  expect(await rowBox(2, "Name")).toBeValid();
  fireEvent.click(save());
  expect(await rowBox(2, "Name")).toHaveFocus();
  expect(await rowBox(2, "Name")).toHaveAccessibleDescription("Enter a name for this link.");
  expect(await rowBox(2, "Address")).toBeValid();
  expect(await rowBox(3, "Address")).toHaveAccessibleDescription("Enter the address for this link.");
  expect(await rowBox(1, "Name")).toBeValid();
  expect(screen.getByRole("alert")).toHaveTextContent(NOTHING_SAVED);
  expect(api).toHaveBeenCalledTimes(1);
  // A mark goes with its link.
  await remove(3);
  await remove(2);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("a saved link stays as the server keeps it when another one is added", async () => {
  // A browser would write this address in small letters.
  const saved = { label: "Docs", url: "https://Docs.example/" };
  api.mockResolvedValueOnce(full([saved])).mockResolvedValueOnce(full([saved, STATUS]));
  show();
  await row(1);
  press(addLink());
  await typeRow(2, "Name", "Status page");
  await typeRow(2, "Address", "https://status.example");
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith(...patch({ links: [saved, STATUS] }));
});

it("the focus goes to the new link, and after Remove to the button that took its place", async () => {
  api.mockResolvedValue(full([DOCS, STATUS]));
  show();
  await row(1);
  press(addLink());
  expect(await rowBox(3, "Name")).toHaveFocus();
  const button = async (number: number) => within(await row(number)).getByRole("button", { name: "Remove" });
  await remove(1);
  expect(await button(1)).toHaveFocus();
  await remove(2);
  expect(await button(1)).toHaveFocus();
  await remove(1);
  expect(addLink()).toHaveFocus();
});

it.each([
  ["youtube_url", () => box("YouTube"), "Enter an address on youtube.com or youtu.be."],
  ["links[1].url", () => rowBox(2, "Address"), "Enter a full address, such as https://example.com."],
  ["links[1].label", () => rowBox(2, "Name"), "Enter a name for this link."],
])("marks and goes to the box the server refuses: %s", async (field, find, words) => {
  api.mockResolvedValueOnce(full([DOCS])).mockRejectedValueOnce(refusal(field));
  show();
  await type("YouTube", "youtube.com/@mara");
  press(addLink());
  press(addLink());
  // The empty one in between isn't sent, so the second is the one the server counts as the second.
  await typeRow(3, "Name", "Status page");
  await typeRow(3, "Address", "status.example");
  fireEvent.click(save());
  await waitFor(async () => expect(await find()).toHaveFocus());
  expect(await find()).toHaveAccessibleDescription(words);
  expect(screen.getByRole("alert")).toHaveTextContent(NOTHING_SAVED);
  expect(screen.queryByText(/private server detail/)).toBeNull();
  // Typing takes the mark away.
  fireEvent.change(await find(), { target: { value: "x" } });
  expect(await find()).toBeValid();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("a refusal of the whole list says that nothing could be saved", async () => {
  api.mockResolvedValueOnce(full([DOCS])).mockRejectedValueOnce(refusal("links"));
  show();
  await remove(1);
  fireEvent.click(save());
  expect(await screen.findByRole("alert")).toHaveTextContent("Your links could not be saved. They are still here. Try again.");
});

it("Cancel takes the new links away, and the keyboard goes to a box that is there", async () => {
  api.mockResolvedValue(full([DOCS]));
  show();
  await row(1);
  press(addLink());
  fireEvent.focus(await rowBox(2, "Name"));
  await typeRow(2, "Name", "Our code");
  fireEvent.click(cancel(), { detail: 0 });
  expect(rowCount()).toBe(1);
  expect(await box("Website")).toHaveFocus();
  fireEvent.focus(await rowBox(1, "Name"));
  await typeRow(1, "Name", "Guide");
  fireEvent.click(cancel(), { detail: 0 });
  expect(await rowBox(1, "Name")).toHaveValue("Docs");
  expect(await rowBox(1, "Name")).toHaveFocus();
});

it("brings unsaved own links back, and forgets them once the server has the same", async () => {
  api.mockResolvedValue(full([DOCS]));
  const first = show();
  await row(1);
  press(addLink());
  await typeRow(2, "Name", "Status page");
  first.leave();
  show();
  expect(await screen.findByText(BACK)).toBeInTheDocument();
  expect(await rowBox(2, "Name")).toHaveValue("Status page");
  cleanup();
  keep({ links: [DOCS], x_url: "x.com/ma" });
  show();
  await waitFor(() => expect(kept()).toEqual({ x_url: "x.com/ma" }));
});

it.each([["no list", '{"links":{"0":{}}}'], ["a list of other things", '{"links":[{"label":"a"}]}']])("ignores kept own links that are %s", async (_name, raw) => {
  window.sessionStorage.setItem("bcc.validator.links::7", raw);
  api.mockResolvedValue(full([DOCS]));
  show();
  expect(await rowBox(1, "Name")).toHaveValue("Docs");
  expect(screen.queryByText(BACK)).toBeNull();
});

it("an operator who may not change them sees the saved links, switched off", async () => {
  api.mockResolvedValue({ ...full([DOCS]), permissions: { can_edit: { allowed: false, unlock_hint: "Not now.", reason_code: null } } });
  show();
  expect(await rowBox(1, "Name")).toBeDisabled();
  expect(within(await row(1)).getByRole("button", { name: "Remove" })).toBeDisabled();
  expect(addLink()).toBeDisabled();
});

/* A link to this form is followed before the forms are there. */

describe("the form keeps its place when the answer comes late", () => {
  const scrolled = vi.fn();
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  beforeEach(() => {
    scrolled.mockReset();
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled(this.id);
    };
  });
  afterEach(() => {
    window.location.hash = "";
  });

  async function arrive(hash: string, meanwhile?: () => void) {
    window.location.hash = hash;
    const { promise, reply } = later();
    api.mockReturnValue(promise);
    show(3, true);
    expect(screen.getByText("Loading your links…")).toBeInTheDocument();
    meanwhile?.();
    await frame();
    expect(scrolled).not.toHaveBeenCalled();
    reply(full([DOCS]));
    await row(1);
    await frame();
    await frame();
  }

  it("is put back once", async () => {
    await arrive("#your-links");
    expect(scrolled.mock.calls).toEqual([["your-links"]]);
    await typeRow(1, "Name", "Guide");
    await frame();
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it("not without a link to it", async () => {
    await arrive("");
    expect(scrolled).not.toHaveBeenCalled();
  });

  it.each(["wheel", "touchstart", "pointerdown", "keydown"])("not once the reader has moved on (%s)", async (move) => {
    await arrive("#your-links", () => window.dispatchEvent(new Event(move)));
    expect(scrolled).not.toHaveBeenCalled();
  });
});
