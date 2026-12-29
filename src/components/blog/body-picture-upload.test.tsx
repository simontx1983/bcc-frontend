/**
 * "Add picture" in the article editor, through the real composer: where the
 * picture lands, what survives a slow or failed upload, and that it can't
 * publish or lose anything by accident. Only the requests are stand-ins.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upload = vi.hoisted(() => vi.fn());
const createBlog = vi.hoisted(() => vi.fn(async () => ({ id: 1 })));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "42", handle: "ada" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.bluecollarcrypto.io" } }));
vi.mock("@/lib/api/posts-endpoints", () => ({ createBlog, updateBlog: vi.fn() }));
vi.mock("@/lib/api/blog-endpoints", () => ({ uploadBlogCoverImage: upload }));
vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({ data: [], isLoading: false, error: null }),
}));

import { BlogComposer } from "@/components/blog/BlogComposer";
import { BccApiError } from "@/lib/api/types";

const SAVED = "https://cms.bluecollarcrypto.io/wp-content/uploads/2026/12/rack.png";
const text = () => screen.getByPlaceholderText(/write your article/i) as HTMLTextAreaElement;
const publish = () => screen.getByRole("button", { name: "PUBLISH ARTICLE" });

function open(content: string): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BlogComposer initialValues={{ title: "T", excerpt: "x".repeat(120), content, category: "news" }} />
    </QueryClientProvider>,
  );
}
async function pick(): Promise<void> {
  const input = screen.getByLabelText("Choose a picture for the article text");
  fireEvent.change(input, { target: { files: [new File(["x"], "rack.gif", { type: "image/gif" })] } });
  await screen.findByRole("button", { name: "Add to article" });
}
const describeAs = (words: string) =>
  fireEvent.change(screen.getByLabelText("Describe the picture"), { target: { value: words } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "Add to article" }));

beforeEach(() => {
  upload.mockReset().mockResolvedValue({ attachment_id: 9, url: SAVED, width: 10, height: 10 });
  createBlog.mockClear();
  window.localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe("where the picture lands", () => {
  it("at the cursor the writer left in the text, as its own paragraph, and the cursor follows it", async () => {
    open("Before. After.");
    text().focus();
    text().setSelectionRange(7, 7);
    text().blur();
    await pick();
    describeAs("A rack");
    send();
    await waitFor(() => expect(text().value).toBe(`Before.\n\n![A rack](${SAVED})\n\n After.`));
    await waitFor(() => expect(text()).toHaveFocus());
    expect(text().selectionStart).toBe(text().value.indexOf(" After."));
    expect(screen.getByText("Picture added to the text.")).toHaveAttribute("aria-live", "polite");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });

  it("after the code block when the cursor was left inside one, before it when left in front", async () => {
    const block = "```\none\ntwo\n```";
    open(`Before.\n\n${block}\n\nAfter.`);
    const leaveAt = (at: number) => {
      text().focus();
      text().setSelectionRange(at, at);
      text().blur();
    };
    leaveAt(text().value.indexOf("two"));
    await pick();
    send();
    await waitFor(() => expect(text().value).toBe(`Before.\n\n${block}\n\n![](${SAVED})\n\nAfter.`));

    leaveAt(text().value.indexOf(block));
    await pick();
    send();
    await waitFor(() =>
      expect(text().value).toBe(`Before.\n\n![](${SAVED})\n\n${block}\n\n![](${SAVED})\n\nAfter.`),
    );
  });

  it("at the end when the writer never went into the text", async () => {
    open("Text");
    await pick();
    send();
    await waitFor(() => expect(text().value).toBe(`Text\n\n![](${SAVED})\n\n`));
  });

  it("keeps the place in preview mode, where the text field is gone", async () => {
    open("Before. After.");
    text().focus();
    text().setSelectionRange(7, 7);
    text().blur();
    fireEvent.click(screen.getByRole("tab", { name: "PREVIEW" }));
    await pick();
    send();
    await screen.findByText("Picture added to the text.");
    fireEvent.click(screen.getByRole("tab", { name: "COMPOSE" }));
    expect(text().value).toBe(`Before.\n\n![](${SAVED})\n\n After.`);
  });

  it("keeps what was typed while the picture was uploading", async () => {
    let finish: (value: unknown) => void = () => {};
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    open("Old");
    await pick();
    send();
    expect(await screen.findByText("Uploading the picture…")).toBeInTheDocument();
    fireEvent.change(text(), { target: { value: "Old and new" } });
    await act(async () => finish({ attachment_id: 9, url: SAVED, width: 1, height: 1 }));
    expect(text().value).toBe(`Old and new\n\n![](${SAVED})\n\n`);
  });
});

describe("a writer who went on writing while the picture uploaded", () => {
  /** Sends a picture and gives back what makes it land. */
  async function sending(): Promise<() => Promise<void>> {
    let finish: (value: unknown) => void = () => {};
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await pick();
    send();
    await screen.findByText("Uploading the picture…");
    return () => act(async () => finish({ attachment_id: 9, url: SAVED, width: 1, height: 1 }));
  }

  it("stays in the title, and the picture still goes to the place left in the text", async () => {
    open("Before. After.");
    text().focus();
    text().setSelectionRange(7, 7);
    const land = await sending();
    const title = screen.getByDisplayValue("T");
    title.focus();
    await land();
    expect(text().value).toBe(`Before.\n\n![](${SAVED})\n\n After.`);
    // Long enough for a focus moved a frame later to show.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(title).toHaveFocus();
  });

  it("keeps their place in the text, and the picture goes after the paragraph", async () => {
    open("A sentence here.\n\nThe next one.");
    const land = await sending();
    text().focus();
    text().setSelectionRange(5, 8);
    await land();
    expect(text().value).toBe(`A sentence here.\n\n![](${SAVED})\n\nThe next one.`);
    expect(text()).toHaveFocus();
    expect([text().selectionStart, text().selectionEnd]).toEqual([5, 8]);
  });

  it("goes on after the picture when they were on an empty line", async () => {
    open("A sentence here.\n\n");
    const land = await sending();
    text().focus();
    text().setSelectionRange(18, 18);
    await land();
    expect(text().value).toBe(`A sentence here.\n\n![](${SAVED})\n\n`);
    expect(text().selectionStart).toBe(text().value.length);
  });
});

describe("nothing happens by accident", () => {
  it("picking sends nothing, and the article can't be published until the picture is added or cancelled", async () => {
    open("Text");
    expect(publish()).toBeEnabled();
    await pick();
    expect(upload).not.toHaveBeenCalled();
    expect(publish()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(/A picture is waiting above the text/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(publish()).toBeEnabled();
    expect(upload).not.toHaveBeenCalled();
    expect(text().value).toBe("Text");
    await waitFor(() => expect(screen.getByRole("button", { name: "Add picture" })).toHaveFocus());
  });

  it("Enter in the description adds the picture and doesn't publish", async () => {
    open("Text");
    await pick();
    const field = screen.getByLabelText("Describe the picture");
    await waitFor(() => expect(field).toHaveFocus());
    // false: the default action, submitting the form, was prevented.
    expect(fireEvent.keyDown(field, { key: "Enter" })).toBe(false);
    await waitFor(() => expect(text().value).toContain(SAVED));
    expect(createBlog).not.toHaveBeenCalled();
  });

  it("a cancelled upload adds nothing when it lands", async () => {
    let finish: (value: unknown) => void = () => {};
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    open("Text");
    await pick();
    send();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await act(async () => finish({ attachment_id: 9, url: SAVED, width: 1, height: 1 }));
    expect(text().value).toBe("Text");
  });
});

it.each([
  ["bcc_rate_limited", 429, "Too many uploads at once. Wait a minute, then try again."],
  ["bcc_unavailable", 503, "Uploads are temporarily unavailable. Try again shortly."],
])("%s says so and keeps the picture and its description for another try", async (code, status, copy) => {
  upload.mockRejectedValueOnce(new BccApiError(code, "x", status, null));
  open("Text");
  await pick();
  describeAs("A rack");
  send();
  expect(await screen.findByRole("alert")).toHaveTextContent(copy);
  expect(screen.getByLabelText("Describe the picture")).toHaveValue("A rack");
  expect(text().value).toBe("Text");
  send();
  await waitFor(() => expect(text().value).toContain(`![A rack](${SAVED})`));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("a picture isn't counted in the words or the reading time", () => {
  open(`one two ![three four](${SAVED})`);
  expect(screen.getByText(/2 words/)).toBeInTheDocument();
});

it("the preview shows a picture from another site as a link, like the published article", () => {
  open("![A chart](https://example.com/chart.png)");
  expect(document.querySelector('img[src*="example.com"]')).toBeNull();
  expect(screen.getByRole("link", { name: "A chart" })).toHaveAttribute("href", "https://example.com/chart.png");
});
