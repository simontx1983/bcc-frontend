/** The operator's editor: what is sent, what is shown back, and each state. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { OperatorDescriptionEditor } from "@/components/operator/OperatorDescriptionEditor";
import { BccApiError } from "@/lib/api/types";
import { __resetSessionBoundaryForTests, purgeViewerState, setSessionUnknown } from "@/lib/auth/session-boundary";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: (...a: unknown[]) => api(...a) }));
const viewer = vi.hoisted(() => ({ scope: "7" as string | null }));
vi.mock("@/hooks/useViewerScope", () => ({ useViewerScope: () => viewer.scope }));

const CAN = { can_edit: { allowed: true, unlock_hint: null, reason_code: null } };
const answer = (bio: string | null, more: Record<string, unknown> = {}, permissions: unknown = CAN) => ({
  profile: bio === null ? null : { brand_name: "", bio, ...more },
  permissions,
});

function show(pages = 3, qc = new QueryClient()) {
  const ui = () => (
    <QueryClientProvider client={qc}>
      <OperatorDescriptionEditor pageCount={pages} />
    </QueryClientProvider>
  );
  const view = render(ui());
  return { qc, leave: view.unmount, again: () => view.rerender(ui()) };
}

const box = () => screen.findByRole("textbox", { name: "Your description" });
const save = () => screen.getByRole("button", { name: /^Sav/ });
const cancel = () => screen.getByRole("button", { name: "Cancel" });
const type = async (value: string) => fireEvent.change(await box(), { target: { value } });
const failure = (code: string, status: number) => new BccApiError(code, "private server detail", status, null);

afterEach(cleanup);
beforeEach(() => {
  api.mockReset();
  viewer.scope = "7";
  window.sessionStorage.clear();
});

it("reads the profile, starts empty and offers nothing to save", async () => {
  api.mockResolvedValue(answer(null));
  show();
  expect(await box()).toHaveValue("");
  expect(api).toHaveBeenCalledWith("me/operator-profile", expect.objectContaining({ method: "GET" }));
  expect(save()).toBeDisabled();
  expect(cancel()).toBeDisabled();
  expect(screen.getByText("Shows on all 3 of your validator pages. Plain text.")).toBeInTheDocument();
  expect(screen.getByText("0 / 1000")).toBeInTheDocument();
});

it("says one page for one page", async () => {
  api.mockResolvedValue(answer(null));
  show(1);
  await box();
  expect(screen.getByText("Shows on your validator page. Plain text.")).toBeInTheDocument();
});

it("shows stored entities as characters", async () => {
  api.mockResolvedValue(answer("Fees &lt; 5% &amp; low"));
  show();
  expect(await box()).toHaveValue("Fees < 5% & low");
});

it("sends only the description and shows what the server kept", async () => {
  api.mockResolvedValueOnce(answer("")).mockResolvedValueOnce(answer("Hello"));
  show();
  await type("Hello <b></b>");
  fireEvent.click(save());
  expect(await screen.findByText(/^Saved\./)).toBeInTheDocument();
  expect(api).toHaveBeenLastCalledWith("me/operator-profile", { method: "PATCH", body: { bio: "Hello <b></b>" } });
  expect(await box()).toHaveValue("Hello");
  expect(save()).toBeDisabled();
});

it("clearing the text can be saved", async () => {
  api.mockResolvedValueOnce(answer("Old words")).mockResolvedValueOnce(answer(""));
  show();
  await type("");
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith("me/operator-profile", { method: "PATCH", body: { bio: "" } });
});

it("keeps what was typed when the save fails, without the server's words", async () => {
  api.mockResolvedValueOnce(answer("")).mockRejectedValueOnce(failure("bcc_profile_save_failed", 503));
  show();
  await type("My long explanation");
  fireEvent.click(save());
  expect(await screen.findByRole("alert")).toHaveTextContent("Your text is still here. Try again.");
  expect(screen.getByRole("alert")).not.toHaveTextContent("private server detail");
  expect(await box()).toHaveValue("My long explanation");
  expect(save()).toBeEnabled();
});

// fireEvent's click has detail 0, as Enter or Space on a button does; a mouse's has 1 or more.
it.each([
  ["a saved keyboard save", 0, true],
  ["a failed keyboard save", 0, false],
])("returns focus to the box after %s", async (_name, detail, succeeds) => {
  api.mockResolvedValueOnce(answer(""));
  if (succeeds) api.mockResolvedValueOnce(answer("Hello"));
  else api.mockRejectedValueOnce(failure("bcc_unavailable", 503));
  show();
  await type("Hello");
  save().focus();
  fireEvent.click(save(), { detail });
  const field = await box();
  await waitFor(() => expect(field).toHaveFocus());
});

it("leaves focus alone after a save by pointer", async () => {
  api.mockResolvedValueOnce(answer("")).mockResolvedValueOnce(answer("Hello"));
  show();
  await type("Hello");
  fireEvent.click(save(), { detail: 1 });
  await screen.findByText(/^Saved\./);
  expect(await box()).not.toHaveFocus();
});

it("Cancel puts back the saved text", async () => {
  api.mockResolvedValue(answer("Saved words"));
  show();
  await type("Half-written");
  fireEvent.click(cancel());
  expect(await box()).toHaveValue("Saved words");
  expect(api).toHaveBeenCalledTimes(1);
});

it.each([
  ["by keyboard puts the focus back in the box", 0, true],
  ["by pointer leaves it alone", 1, false],
])("Cancel %s", async (_name, detail, focused) => {
  api.mockResolvedValue(answer("Saved words"));
  show();
  await type("Half-written");
  cancel().focus();
  fireEvent.click(cancel(), { detail });
  const field = await box();
  if (focused) expect(field).toHaveFocus();
  else expect(field).not.toHaveFocus();
});

it("will not save more than 1,000 characters", async () => {
  api.mockResolvedValue(answer(""));
  show();
  await type("x".repeat(1001));
  expect(screen.getByText("1001 / 1000")).toHaveClass("text-bcc-text-error");
  expect(save()).toBeDisabled();
  await type("🚀".repeat(1000));
  expect(save()).toBeEnabled();
});

it("says up front when the server does not allow a change", async () => {
  api.mockResolvedValue(
    answer("Words", {}, { can_edit: { allowed: false, unlock_hint: "Your account is suspended.", reason_code: null } }),
  );
  show();
  expect(await box()).toBeDisabled();
  expect(screen.getByText("Your account is suspended.")).toBeInTheDocument();
  expect(save()).toBeDisabled();
});

const HIDDEN = { ...answer("Who we are"), hidden_at: "2026-12-10T12:00:00Z" };

it("says the description is hidden, and leaves it open to edit", async () => {
  api.mockResolvedValue(HIDDEN);
  show();
  expect(await box()).toHaveValue("Who we are");
  expect(await box()).toBeEnabled();
  expect(screen.getByText("Your description is hidden")).toBeInTheDocument();
  expect(screen.getByText(/^Staff hid it on .*2026.*Staff decide when it shows again\.$/)).toBeInTheDocument();
  // Nothing may promise it is on the pages.
  expect(screen.queryByText(/^Shows on/)).toBeNull();
});

// The server answers no profile for a saved row with no text and no logo.
it("still says it is hidden when there is no saved text", async () => {
  api.mockResolvedValue({ ...answer(null), hidden_at: "2026-12-10T12:00:00Z" });
  show();
  expect(await box()).toHaveValue("");
  expect(await box()).toBeEnabled();
  expect(screen.getByText("Your description is hidden")).toBeInTheDocument();
});

it("after a save while hidden, says it stays hidden and promises no update", async () => {
  api.mockResolvedValueOnce(HIDDEN).mockResolvedValueOnce({ ...HIDDEN, ...answer("New words") });
  show();
  await type("New words");
  fireEvent.click(save());
  expect(await screen.findByText("Saved. It stays hidden until staff show it again.")).toBeInTheDocument();
  expect(screen.queryByText(/public pages update/)).toBeNull();
  expect(screen.getByText("Your description is hidden")).toBeInTheDocument();
});

it("says nothing about hiding when nothing is hidden", async () => {
  api.mockResolvedValue({ ...answer("Who we are"), hidden_at: null });
  show();
  await box();
  expect(screen.queryByText(/hidden/i)).toBeNull();
});

it("offers a retry when the profile cannot be read", async () => {
  api.mockRejectedValueOnce(failure("bcc_unavailable", 503)).mockResolvedValueOnce(answer("Back"));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load your description.");
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(async () => expect(await box()).toHaveValue("Back"));
});

/* Leaving the page with unsaved text. */

const BACK = "Your unsaved changes are back. Press Save to keep them.";
const kept = (scope = "7") => window.sessionStorage.getItem(`bcc.validator.description::${scope}`);
/** Would closing the tab ask first? */
const closingAsks = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

it("brings unsaved text back after another page, says so, and saves it", async () => {
  api.mockResolvedValue(answer("Old words"));
  const first = show();
  await type("Half a description");
  expect(screen.queryByText(BACK)).toBeNull();
  first.leave();

  show();
  await waitFor(async () => expect(await box()).toHaveValue("Half a description"));
  expect(screen.getByText(BACK).closest('[role="status"]')).not.toBeNull();

  api.mockResolvedValueOnce(answer("Half a description"));
  fireEvent.click(save());
  await screen.findByText(/^Saved\./);
  expect(api).toHaveBeenLastCalledWith("me/operator-profile", { method: "PATCH", body: { bio: "Half a description" } });
  expect(screen.queryByText(BACK)).toBeNull();
  expect(kept()).toBeNull();
  // What is typed next is new, and didn't come back from anywhere.
  await type("Half a description, and more");
  expect(save()).toBeEnabled();
  expect(screen.queryByText(BACK)).toBeNull();
});

it("brings back that the text was taken out", async () => {
  api.mockResolvedValue(answer("Old words"));
  const first = show();
  await type("");
  first.leave();
  show();
  await waitFor(async () => expect(await box()).toHaveValue(""));
  expect(screen.getByText(BACK)).toBeInTheDocument();
});

it("Cancel drops the kept text for good", async () => {
  api.mockResolvedValue(answer("Old words"));
  const first = show();
  await type("Half a description");
  first.leave();
  const second = show();
  await screen.findByText(BACK);
  fireEvent.click(cancel());
  expect(await box()).toHaveValue("Old words");
  expect(screen.queryByText(BACK)).toBeNull();
  // What is typed next is new, and didn't come back from anywhere.
  await type("Something else");
  expect(screen.queryByText(BACK)).toBeNull();
  fireEvent.click(cancel());
  second.leave();
  show();
  expect(await box()).toHaveValue("Old words");
  expect(screen.queryByText(BACK)).toBeNull();
});

it("keeps nothing once the text is what it was", async () => {
  api.mockResolvedValue(answer("Old words"));
  show();
  await type("Old words, and more");
  expect(kept()).toBe("Old words, and more");
  await type("Old words");
  await waitFor(() => expect(kept()).toBeNull());
  expect(closingAsks()).toBe(false);
});

it("forgets kept text that has been saved somewhere else since", async () => {
  window.sessionStorage.setItem("bcc.validator.description::7", "New words");
  api.mockResolvedValue(answer("New words"));
  show();
  expect(await box()).toHaveValue("New words");
  await waitFor(() => expect(kept()).toBeNull());
  expect(screen.queryByText(BACK)).toBeNull();
});

it("compares kept text with the server's words of now, not with an old copy", async () => {
  window.sessionStorage.setItem("bcc.validator.description::7", "First words");
  const qc = new QueryClient();
  qc.setQueryData(["me", "operator-profile"], answer("First words"));
  let reply: (value: unknown) => void = () => {};
  api.mockReturnValue(new Promise((resolve) => { reply = resolve; }));
  show(3, qc);
  expect(await box()).toHaveValue("First words");
  expect(kept()).toBe("First words");
  reply(answer("Second words"));
  expect(await screen.findByText(BACK)).toBeInTheDocument();
  expect(await box()).toHaveValue("First words");
});

it("a failed save keeps the text for later too", async () => {
  api.mockResolvedValueOnce(answer("")).mockRejectedValueOnce(failure("bcc_unavailable", 503));
  show();
  await type("My long explanation");
  fireEvent.click(save());
  // The server may have saved it, and only not been able to read it back.
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your description may not have been saved. Your text is still here. Press Save again to make sure.",
  );
  expect(kept()).toBe("My long explanation");
});

it.each([
  ["forgets the text it saved", undefined, null],
  ["leaves what was written since", "Written since", "Written since"],
])("a save that lands after leaving %s", async (_name, since, left) => {
  let reply: (value: unknown) => void = () => {};
  api.mockResolvedValueOnce(answer("")).mockReturnValueOnce(new Promise((resolve) => { reply = resolve; }));
  const { qc, leave } = show();
  await type("Hello");
  fireEvent.click(save());
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  leave();
  if (since !== undefined) window.sessionStorage.setItem("bcc.validator.description::7", since);
  reply(answer("Hello"));
  await waitFor(() => expect(qc.getQueryData(["me", "operator-profile"])).toEqual(answer("Hello")));
  expect(kept()).toBe(left);
});

it("never shows one account's text to another, also when the account changes on the page", async () => {
  api.mockResolvedValue(answer("Old words"));
  const { again } = show();
  await type("Mine alone");
  viewer.scope = "8";
  again();
  await waitFor(async () => expect(await box()).toHaveValue("Old words"));
  expect(kept("8")).toBeNull();
  expect(kept("7")).toBe("Mine alone");
});

it("keeps typed text on the page while the account can't be told, and stores nothing", async () => {
  viewer.scope = null;
  api.mockResolvedValue(answer("Old words"));
  const { again } = show();
  await type("Typed early");
  expect(window.sessionStorage).toHaveLength(0);
  viewer.scope = "7";
  again();
  expect(await box()).toHaveValue("Typed early");
});

it("stores nothing under the name every signed-out visitor shares", async () => {
  viewer.scope = "anon";
  api.mockResolvedValue(answer("Old words"));
  show();
  await type("Half a description");
  expect(window.sessionStorage).toHaveLength(0);
});

it("shows the saved text to an operator who may not change it, and keeps theirs", async () => {
  window.sessionStorage.setItem("bcc.validator.description::7", "Half a description");
  api.mockResolvedValue(answer("Old words", {}, { can_edit: { allowed: false, unlock_hint: "Not now.", reason_code: null } }));
  show();
  expect(await box()).toHaveValue("Old words");
  expect(screen.queryByText(BACK)).toBeNull();
  expect(closingAsks()).toBe(false);
  expect(kept()).toBe("Half a description");
});

it("closing the tab asks first while there is something to lose", async () => {
  let reply: (value: unknown) => void = () => {};
  api.mockResolvedValueOnce(answer("")).mockReturnValueOnce(new Promise((resolve) => { reply = resolve; }));
  const { leave } = show();
  await box();
  expect(closingAsks()).toBe(false);
  await type("Hello");
  expect(closingAsks()).toBe(true);
  fireEvent.click(save());
  await screen.findByRole("button", { name: "Saving…" });
  expect(closingAsks()).toBe(true);
  reply(answer("Hello"));
  await screen.findByText(/^Saved\./);
  expect(closingAsks()).toBe(false);
  await type("Hello again");
  leave();
  expect(closingAsks()).toBe(false);
});

it("a page that reloads because the session ended doesn't ask", async () => {
  api.mockResolvedValue(answer("Old words"));
  show();
  await type("Half a description");
  expect(closingAsks()).toBe(true);
  // Only in doubt, the page is hidden but still holds the text.
  setSessionUnknown(true);
  expect(closingAsks()).toBe(true);
  // What a sign-out in another tab does just before it reloads this one.
  purgeViewerState();
  expect(closingAsks()).toBe(false);
  __resetSessionBoundaryForTests();
});

it("still works when the browser refuses storage", async () => {
  const refuse = () => { throw new Error("blocked"); };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
  api.mockResolvedValue(answer("Old words"));
  show();
  await type("Half a description");
  expect(await box()).toHaveValue("Half a description");
  expect(save()).toBeEnabled();
  vi.restoreAllMocks();
});
