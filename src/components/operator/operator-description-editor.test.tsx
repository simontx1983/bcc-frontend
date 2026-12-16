/** The operator's editor: what is sent, what is shown back, and each state. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { OperatorDescriptionEditor } from "@/components/operator/OperatorDescriptionEditor";
import { BccApiError } from "@/lib/api/types";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: (...a: unknown[]) => api(...a) }));

const CAN = { can_edit: { allowed: true, unlock_hint: null, reason_code: null } };
const answer = (bio: string | null, more: Record<string, unknown> = {}, permissions: unknown = CAN) => ({
  profile: bio === null ? null : { brand_name: "", bio, ...more },
  permissions,
});

function show(pages = 3) {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <OperatorDescriptionEditor pageCount={pages} />
    </QueryClientProvider>,
  );
}

const box = () => screen.findByRole("textbox", { name: "Your description" });
const save = () => screen.getByRole("button", { name: /^Sav/ });
const cancel = () => screen.getByRole("button", { name: "Cancel" });
const type = async (value: string) => fireEvent.change(await box(), { target: { value } });
const failure = (code: string, status: number) => new BccApiError(code, "private server detail", status, null);

afterEach(cleanup);
beforeEach(() => api.mockReset());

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
