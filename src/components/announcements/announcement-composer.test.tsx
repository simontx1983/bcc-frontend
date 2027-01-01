/**
 * The composer: three modes, a required summary, and a future-only date.
 *
 * Client-side checks here are UX. The server is the authority on every
 * one of them — it stamps publication time from its own clock, refuses
 * backdating, and re-resolves ownership before anything goes public. So
 * these tests assert the composer does not SEND obviously-invalid input,
 * never that it is the thing keeping bad input out.
 *
 * The summary assertions are the ones that matter most: summary is a
 * first-class product requirement, deliberately not derived from the
 * body, so "the form let it through empty" is a real regression.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Type-only: erased at compile time, so it is safe above the vi.mock calls.
import type {
  CreateAnnouncementRequest,
  UpdateAnnouncementRequest,
} from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

// The note about "Pages you run" has its own suite: pages-you-run-off.test.tsx.
vi.mock("@/components/announcements/PagesYouRunOff", () => ({ PagesYouRunOffNote: () => null }));

const { AnnouncementComposer } = await import(
  "@/components/announcements/AnnouncementComposer"
);

type SubmitMock = ReturnType<typeof vi.fn<(request: CreateAnnouncementRequest | UpdateAnnouncementRequest) => Promise<unknown>>>;

let onSubmit: SubmitMock;
let onClose: () => void;

beforeAll(() => {
  // jsdom has no matchMedia.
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
  onSubmit = vi.fn<(request: CreateAnnouncementRequest | UpdateAnnouncementRequest) => Promise<unknown>>(
    async () => undefined,
  );
  onClose = () => {};
});

afterEach(cleanup);

function renderComposer(
  pending = false,
  error: unknown = null,
  canReopenDrafts = true,
) {
  return render(
    <AnnouncementComposer
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      error={error}
      canReopenDrafts={canReopenDrafts}
    />,
  );
}

function fill(fields: { title?: string; summary?: string; body?: string }) {
  if (fields.title !== undefined) {
    fireEvent.change(screen.getByLabelText("TITLE"), { target: { value: fields.title } });
  }
  if (fields.summary !== undefined) {
    fireEvent.change(screen.getByLabelText("SUMMARY (REQUIRED)"), {
      target: { value: fields.summary },
    });
  }
  if (fields.body !== undefined) {
    fireEvent.change(screen.getByLabelText("BODY (MARKDOWN)"), {
      target: { value: fields.body },
    });
  }
}

function submitButton() {
  return screen.getByRole("button", { name: /SAVE DRAFT|PUBLISH|SCHEDULE/ });
}

describe("summary is required and independently validated", () => {
  it("blocks submission when the summary is empty but title and body are fine", () => {
    renderComposer();
    fill({ title: "Upgrade complete", summary: "", body: "Some body copy." });
    expect(submitButton()).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("blocks submission when the summary is only whitespace", () => {
    renderComposer();
    fill({ title: "Upgrade complete", summary: "   ", body: "Some body copy." });
    expect(submitButton()).toBeDisabled();
  });

  it("enables submission once a real summary is present", () => {
    renderComposer();
    fill({ title: "Upgrade complete", summary: "We upgraded.", body: "Some body copy." });
    expect(submitButton()).toBeEnabled();
  });

  it("caps the summary at the contract length", () => {
    renderComposer();
    expect(screen.getByLabelText("SUMMARY (REQUIRED)")).toHaveAttribute("maxlength", "300");
  });

  it("never derives the summary from the body", () => {
    renderComposer();
    fill({ title: "T", summary: "", body: "A long body that could be auto-summarised." });
    // If anything were deriving a summary, the field would be non-empty
    // and the button enabled. Both must stay put.
    expect(screen.getByLabelText("SUMMARY (REQUIRED)")).toHaveValue("");
    expect(submitButton()).toBeDisabled();
  });
});

describe("publication modes", () => {
  it("defaults to publish-now", () => {
    renderComposer();
    expect(screen.getByRole("radio", { name: "Publish now" })).toBeChecked();
    expect(screen.getByRole("button", { name: "PUBLISH" })).toBeInTheDocument();
  });

  /**
   * The stranding, and the shape of the mitigation.
   *
   * The server stores a draft perfectly well — the row is created and
   * `GET /me/validators/:pageId/announcements?status=draft` returns it.
   * What was missing was any surface that ASKS for it, so a saved draft
   * had no route back, and the composer simply closed: the operator could
   * not tell a save from a silent failure.
   *
   * So the mode is gated on retrieval existing, not on the server
   * accepting the write — which it always did.
   */
  describe("draft mode is gated on being able to reopen a draft", () => {
    it("disables the option and says why when nothing can reopen drafts", () => {
      renderComposer(false, null, false);
      const draft = screen.getByRole("radio", { name: "Save as draft" });
      expect(draft).toBeDisabled();
      expect(screen.getByTestId("announcement-draft-unavailable")).toHaveTextContent(
        /Drafts can.t be reopened yet/,
      );
    });

    it("describes the unavailable option to assistive tech, not just visually", () => {
      renderComposer(false, null, false);
      const draft = screen.getByRole("radio", { name: "Save as draft" });
      const describedBy = draft.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy ?? "")).toHaveTextContent(
        /Publish now or schedule it instead/,
      );
    });

    it("keeps every word already typed when the operator switches mode", () => {
      renderComposer(false, null, false);
      fill({ title: "Kept title", summary: "Kept summary", body: "Kept body" });
      fireEvent.click(screen.getByRole("radio", { name: "Publish now" }));
      // Nothing is discarded by the gate: the text fields are independent
      // of the mode, which is what makes this a safe mitigation rather
      // than one that costs the operator their work.
      expect(screen.getByLabelText("TITLE")).toHaveValue("Kept title");
      expect(screen.getByLabelText("SUMMARY (REQUIRED)")).toHaveValue("Kept summary");
      expect(screen.getByLabelText("BODY (MARKDOWN)")).toHaveValue("Kept body");
    });

    it("never reports a save it did not make", () => {
      renderComposer(false, null, false);
      fill({ title: "T", summary: "S", body: "B" });
      // Publish now is selected by default, so the only draft-shaped
      // submit is one forced past the disabled radio.
      expect(screen.queryByRole("button", { name: "SAVE DRAFT" })).toBeNull();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("offers the option normally once drafts can be reopened", () => {
      renderComposer(false, null, true);
      expect(screen.getByRole("radio", { name: "Save as draft" })).toBeEnabled();
      expect(screen.queryByTestId("announcement-draft-unavailable")).toBeNull();
    });
  });

  it("sends mode=draft with no publish_at", () => {
    renderComposer(false, null, true);
    fill({ title: "T", summary: "S", body: "B" });
    fireEvent.click(screen.getByRole("radio", { name: "Save as draft" }));
    fireEvent.click(screen.getByRole("button", { name: "SAVE DRAFT" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ mode: "draft", title: "T", summary: "S", body: "B" }),
    );
    expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty("publish_at");
  });

  it("sends mode=publish with no publish_at", () => {
    renderComposer();
    fill({ title: "T", summary: "S", body: "B" });
    fireEvent.click(screen.getByRole("button", { name: "PUBLISH" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ mode: "publish" }));
    expect(onSubmit.mock.calls[0]?.[0]).not.toHaveProperty("publish_at");
  });

  it("reveals the date field only in schedule mode", () => {
    renderComposer();
    expect(screen.queryByLabelText("PUBLICATION TIME")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));
    expect(screen.getByLabelText("PUBLICATION TIME")).toBeInTheDocument();
  });
});

describe("scheduling is future-only", () => {
  it("blocks a schedule with no date chosen", () => {
    renderComposer();
    fill({ title: "T", summary: "S", body: "B" });
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));
    expect(screen.getByRole("button", { name: "SCHEDULE" })).toBeDisabled();
  });

  it("blocks a past date — announcements cannot be backdated", () => {
    renderComposer();
    fill({ title: "T", summary: "S", body: "B" });
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));
    fireEvent.change(screen.getByLabelText("PUBLICATION TIME"), {
      target: { value: "2020-01-01T09:00" },
    });
    expect(screen.getByRole("button", { name: "SCHEDULE" })).toBeDisabled();
  });

  it("accepts a future date and sends it in the route's UTC wire format", () => {
    renderComposer();
    fill({ title: "T", summary: "S", body: "B" });
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));

    const future = new Date(Date.now() + 86_400_000);
    // datetime-local wants local wall-clock with no zone.
    const pad = (n: number) => String(n).padStart(2, "0");
    const local =
      `${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}` +
      `T${pad(future.getHours())}:${pad(future.getMinutes())}`;
    fireEvent.change(screen.getByLabelText("PUBLICATION TIME"), {
      target: { value: local },
    });

    const button = screen.getByRole("button", { name: "SCHEDULE" });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    const sent = onSubmit.mock.calls[0]?.[0] as { mode: string; publish_at?: string };
    expect(sent.mode).toBe("schedule");

    // ⚠ This asserted `/Z$/` — it pinned ISO-8601, which the route refuses
    // outright, so the composer's Schedule mode could never have worked.
    // The wire format is `Y-m-d H:i:s`: a space, no `T`, no `Z`, no
    // fractional seconds. Measured against the real backend, the ISO form
    // comes back 400 and this form comes back 200.
    expect(sent.publish_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(sent.publish_at).not.toContain("T");
    expect(sent.publish_at).not.toContain("Z");

    // Still a strictly future UTC instant. Parsed by appending the zone
    // the string deliberately omits — reading it back without one would
    // be interpreted as LOCAL time and drift by the viewer's offset,
    // which is the trap the component itself avoids by never re-parsing.
    expect(Date.parse(`${sent.publish_at}Z`)).toBeGreaterThan(Date.now());
  });

  /**
   * The guard that `blocked` applies is computed during RENDER, against
   * `Date.now()` at that moment, and React does not re-render on a timer.
   * So an operator who picks a time a minute out and then spends longer
   * than that writing would submit against a stale pass.
   *
   * The server refuses it correctly and cannot say why: its
   * `publish_at_not_future` and `backdating_not_allowed` reason codes are
   * declared in the contract but have NO producer, so the refusal arrives
   * as a bare `bcc_invalid_request` and the composer could only fall back
   * to naming every field. Catching it here is what lets the operator be
   * told it was the time.
   */
  it("refuses a schedule whose instant went past while the form was open", () => {
    vi.useFakeTimers();
    try {
      renderComposer();
      fill({ title: "T", summary: "S", body: "B" });
      fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));

      // Two minutes out, entered as local wall-clock.
      const future = new Date(Date.now() + 2 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, "0");
      const local =
        `${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}` +
        `T${pad(future.getHours())}:${pad(future.getMinutes())}`;
      fireEvent.change(screen.getByLabelText("PUBLICATION TIME"), {
        target: { value: local },
      });
      expect(screen.getByRole("button", { name: "SCHEDULE" })).toBeEnabled();

      // The operator keeps typing for five minutes. No re-render happens,
      // so the button is still enabled and `blocked` is still stale.
      vi.advanceTimersByTime(5 * 60 * 1000);
      fireEvent.click(screen.getByRole("button", { name: "SCHEDULE" }));

      // Nothing is sent, and the operator is told WHICH field is wrong.
      expect(onSubmit).not.toHaveBeenCalled();
      expect(
        screen.getByText(/Pick a time in the future/),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("converts the operator's local wall-clock to the UTC instant they picked", () => {
    renderComposer();
    fill({ title: "T", summary: "S", body: "B" });
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));

    const future = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const local =
      `${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}` +
      `T${pad(future.getHours())}:${pad(future.getMinutes())}`;
    fireEvent.change(screen.getByLabelText("PUBLICATION TIME"), {
      target: { value: local },
    });
    fireEvent.click(screen.getByRole("button", { name: "SCHEDULE" }));

    const sent = onSubmit.mock.calls[0]?.[0] as { publish_at?: string };
    // The INSTANT must survive the reformat, not just the shape: the
    // field is wall-clock in the viewer's zone, and what goes on the wire
    // is that same moment expressed in UTC.
    const expected = new Date(local).toISOString().slice(0, 19).replace("T", " ");
    expect(sent.publish_at).toBe(expected);
  });
});

describe("comments toggle", () => {
  it("defaults to allowing comments and sends the operator's choice", () => {
    renderComposer();
    fill({ title: "T", summary: "S", body: "B" });
    const toggle = screen.getByRole("checkbox", { name: "Allow comments" });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "PUBLISH" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ comments_enabled: false }),
    );
  });
});

describe("accessibility and in-flight behaviour", () => {
  it("is a named form in the page, not a window over it", () => {
    renderComposer();
    expect(screen.getByRole("form", { name: "New announcement" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("disables every input while a submission is in flight", () => {
    renderComposer(true);
    expect(screen.getByLabelText("TITLE")).toBeDisabled();
    expect(screen.getByLabelText("SUMMARY (REQUIRED)")).toBeDisabled();
    expect(screen.getByLabelText("BODY (MARKDOWN)")).toBeDisabled();
    expect(screen.getByRole("button", { name: /CANCEL/ })).toBeDisabled();
  });

  it("surfaces a failure as an alert, keyed on code and not server prose", async () => {
    const { BccApiError } = await import("@/lib/api/types");
    renderComposer(
      false,
      new BccApiError("bcc_forbidden", "raw server prose", 403, null),
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/not the verified operator/);
    expect(alert).not.toHaveTextContent(/raw server prose/);
  });
});

describe("Enter never sends the announcement", () => {
  it("holds for every field but the long ones, which keep their new lines", () => {
    const { container } = renderComposer();
    fill({ title: "Upgrade complete", summary: "All nodes are done.", body: "Some body copy." });
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));
    const fields = [...container.querySelectorAll("input")];
    // The title, three times to send it, the moment, and the comments box.
    expect(fields).toHaveLength(6);
    // False = the browser's own answer to the key, sending the form, is off.
    for (const field of fields) expect(fireEvent.keyDown(field, { key: "Enter" }), field.outerHTML).toBe(false);
    for (const box of container.querySelectorAll("textarea")) expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(true);
    // A space still ticks a box.
    expect(fireEvent.keyDown(screen.getByLabelText("Allow comments"), { key: " " })).toBe(true);
  });
});

describe("a refused text names what to check", () => {
  it.each([
    ["create", true],
    ["edit-scheduled", true],
    ["edit-draft", false],
    ["edit-published", false],
  ] as const)("%s: the publication time only where the box has it", async (variant, hasTime) => {
    const { BccApiError } = await import("@/lib/api/types");
    render(
      <AnnouncementComposer
        onClose={onClose}
        onSubmit={onSubmit}
        pending={false}
        error={new BccApiError("bcc_invalid_request", "RAW", 400, null)}
        variant={variant}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      hasTime ? "Check the title, summary, body and publication time." : "Check the title, summary and body.",
    );
  });
});
