/** The operator's links form: what is sent, what is marked, and what is kept. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { OperatorDescriptionEditor } from "@/components/operator/OperatorDescriptionEditor";
import { OperatorLinksEditor } from "@/components/operator/OperatorLinksEditor";
import { BccApiError } from "@/lib/api/types";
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
const patch = (body: Partial<OperatorLinkValues>) => ["me/operator-profile", { method: "PATCH", body, onlyAsShownMember: true }];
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
  ["bcc_unavailable", 503, "Your links could not be saved. They are still here. Try again."],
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
  expect(api).toHaveBeenNthCalledWith(3, "me/operator-profile", { method: "PATCH", body: { bio: "New words" }, onlyAsShownMember: true });
  expect(text).toHaveValue("New words");
  expect(await box("X")).toHaveValue("https://x.com/mara");
});
