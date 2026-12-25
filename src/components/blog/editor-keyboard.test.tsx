/**
 * The article editor by keyboard: the cover picture can be picked and removed
 * without a mouse, focus never falls out of the form, and Tab leaves the text
 * field.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upload = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/blog-endpoints", () => ({ uploadBlogCoverImage: upload }));

import { BodyEditor } from "@/components/blog/BodyEditor";
import { CoverImageUpload, type CoverImageValue } from "@/components/blog/CoverImageUpload";
import { HIT_AREA_44 } from "@/components/feed/hitArea";

const SAVED = { attachment_id: 9, url: "https://wp.example/wp-content/uploads/cover.png", width: 1600, height: 900 };
const gif = () => new File(["x"], "cover.gif", { type: "image/gif" });

function Cover({ start = null }: { start?: CoverImageValue | null }) {
  const [value, setValue] = useState<CoverImageValue | null>(start);
  return (
    <>
      <CoverImageUpload value={value} onChange={setValue} />
      <input aria-label="Next field" />
    </>
  );
}
const input = () => screen.getByLabelText(/DROP A COVER OR CLICK TO PICK/);
const remove = () => screen.getByRole("button", { name: "REMOVE COVER" });
const pick = () => fireEvent.change(input(), { target: { files: [gif()] } });

beforeEach(() => {
  upload.mockReset().mockResolvedValue(SAVED);
});
afterEach(cleanup);

describe("the cover picture", () => {
  it("Tab reaches the control, and the drop area shows the focus ring for it", () => {
    render(<Cover />);
    expect(input()).toHaveAttribute("type", "file");
    // `hidden` (display: none) takes a control out of the tab order; `sr-only` doesn't.
    expect(input()).toHaveClass("sr-only");
    expect(input()).not.toHaveClass("hidden");
    expect(input().closest("label")).toHaveClass("relative", "has-[:focus-visible]:outline");
  });

  it("after the upload focus is on REMOVE COVER, and after removing it's back on the control", async () => {
    render(<Cover />);
    input().focus();
    pick();
    await waitFor(() => expect(remove()).toHaveFocus());
    fireEvent.click(remove());
    await waitFor(() => expect(input()).toHaveFocus());
  });

  it("after a failed upload the control has focus again, beside the message", async () => {
    upload.mockRejectedValue(new Error("x"));
    render(<Cover />);
    pick();
    expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
    // The focus follows the message, in an effect of its own.
    await waitFor(() => expect(input()).toHaveFocus());
  });

  it("a writer who went on to another field meanwhile stays there", async () => {
    let finish: (value: typeof SAVED) => void = () => {};
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<Cover />);
    pick();
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    screen.getByLabelText("Next field").focus();
    await act(async () => finish(SAVED));
    expect(remove()).toBeInTheDocument();
    expect(screen.getByLabelText("Next field")).toHaveFocus();
  });

  it("a cover that was there from the start doesn't take the focus", () => {
    render(<Cover start={SAVED} />);
    expect(document.body).toHaveFocus();
    expect(remove()).toHaveClass(...HIT_AREA_44.split(" "));
  });

  it("a second picture dropped while the first uploads isn't sent", async () => {
    upload.mockReturnValue(new Promise(() => {}));
    render(<Cover />);
    const area = input().closest("label")!;
    fireEvent.drop(area, { dataTransfer: { files: [gif()] } });
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    fireEvent.drop(area, { dataTransfer: { files: [gif()] } });
    await act(async () => {});
    expect(upload).toHaveBeenCalledTimes(1);
  });
});

describe("the text field", () => {
  it("lets Tab go on to the next field and leaves the text alone", () => {
    const onChange = vi.fn();
    render(<BodyEditor value="- one" onChange={onChange} />);
    const field = screen.getByRole("textbox", { name: /^BODY · MARKDOWN/ });
    field.focus();
    // `fireEvent` answers false when a handler stops the key's normal work.
    expect(fireEvent.keyDown(field, { key: "Tab" })).toBe(true);
    expect(fireEvent.keyDown(field, { key: "Tab", shiftKey: true })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });
});
