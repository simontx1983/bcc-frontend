/**
 * "Rather not sign?": the by-hand way on /for-validators, and the sentence
 * on /who-we-are that leads to it.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));

import WhoWeArePage from "@/app/(main)/(app)/(info)/who-we-are/page";
import { ForValidators } from "@/components/landing/ForValidators";

afterEach(cleanup);

function byHandSection(): HTMLElement {
  render(<ForValidators />);
  return screen.getByRole("heading", { level: 2, name: "Rather not sign?" }).closest("section")!;
}

describe("linking a page by hand", () => {
  it("says exactly these words", () => {
    expect([...byHandSection().querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "Our team can link your page by hand. Create your free account, then contact us with your handle, a link to your validator’s page, and something public that shows you run it, like a note with your handle on your validator’s website or Keybase. We check it and link the page to your account.",
      "We’ll never message you first about this.",
    ]);
  });

  it("leads to the contact page only: no address and no form", () => {
    const section = byHandSection();
    const links = within(section).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["contact us", "/contact"]]);
    expect(section.querySelector("form, input, button")).toBeNull();
    expect(section.textContent).not.toContain("@");
  });

  it("comes right after How to claim your page, in the server's HTML", () => {
    const html = renderToStaticMarkup(<ForValidators />);
    const headings = [...html.matchAll(/<h2[^>]*>([^<]*)/g)].map((m) => m[1]);
    expect(headings[headings.indexOf("How to claim your page") + 1]).toBe("Rather not sign?");
  });

  it("is where the sentence on /who-we-are leads", () => {
    render(<WhoWeArePage />);
    const link = screen.getByRole("link", { name: "our team can link the page by hand" });
    expect(link.closest("li")).toHaveTextContent(
      "by signing one free message with that wallet. If you’d rather not sign, our team can link the page by hand.",
    );
    const [path, id] = (link.getAttribute("href") ?? "").split("#");
    expect(path).toBe("/for-validators");
    expect(renderToStaticMarkup(<ForValidators />)).toContain(`<h2 id="${id}"`);
  });
});
