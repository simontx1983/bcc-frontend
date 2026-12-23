import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { STATE_ACTION, StateBox } from "@/components/ui/PanelParts";

afterEach(cleanup);

describe("StateBox", () => {
  it("is the theme panel, centred, with the eyebrow, heading, hint and actions in order", () => {
    const { container } = render(
      <StateBox eyebrow="QUIET INBOX" heading="No conversations yet." hint="Start one.">
        <a href="/x" className={STATE_ACTION.primary}>
          GO
        </a>
      </StateBox>,
    );
    const box = container.firstElementChild as HTMLElement;
    expect(box.className).toContain("bcc-panel");
    expect(box.className).toContain("text-center");
    // The cream sheet and fixed ink colours are gone: it follows the theme.
    expect(box.className).not.toMatch(/bcc-paper|bg-cardstock/);
    expect(screen.getByRole("heading", { level: 2, name: "No conversations yet." })).toBeInTheDocument();
    expect(screen.getByRole("heading").className).toContain("text-bcc-text");
    expect(screen.getByText("QUIET INBOX")).toBeInTheDocument();
    expect(screen.getByText("Start one.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "GO" }).className).toContain("bcc-btn-primary");
  });

  it("takes a heading one level down, and needs no hint or actions", () => {
    render(<StateBox heading="Nothing here" headingAs="h3" />);
    expect(screen.getByRole("heading", { level: 3, name: "Nothing here" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
