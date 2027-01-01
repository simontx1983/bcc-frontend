/** The shared introduction box: what it draws from plain values. */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PageIntroduction, type PageIntroductionProps } from "./PageIntroduction";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PROPS: PageIntroductionProps = {
  id: "some-introduction",
  heading: "About Some Page",
  paragraphs: ["First.", "Second."],
  questions: [{ question: "Why?", answer: "Because." }],
  links: [
    { lead: "Its own site: ", links: [{ href: "https://example.org/", text: "example.org" }] },
    { links: [{ href: "/education", text: "Education" }] },
  ],
  byline: "Written by someone, 25 December 2026.",
};

describe("PageIntroduction", () => {
  it("draws every part, in a box named by its heading", () => {
    render(<PageIntroduction {...PROPS} />);
    const box = screen.getByRole("region", { name: "About Some Page" });
    expect(box).toHaveAttribute("aria-labelledby", "some-introduction");
    expect(within(box).getByRole("heading", { level: 2 })).toHaveAttribute("id", "some-introduction");
    expect(box.textContent).toBe(
      "About Some PageFirst.Second.Why?Because.Its own site: example.org ↗EducationRead moreWritten by someone, 25 December 2026.",
    );
  });

  it("opens another site in a new tab, and a page of ours in this one", () => {
    render(<PageIntroduction {...PROPS} />);
    const outside = screen.getByRole("link", { name: "example.org ↗" });
    expect(outside).toHaveAttribute("href", "https://example.org/");
    expect(outside).toHaveAttribute("target", "_blank");
    expect(outside).toHaveAttribute("rel", "noopener noreferrer");
    const ours = screen.getByRole("link", { name: "Education" });
    expect(ours).toHaveAttribute("href", "/education");
    expect(ours).not.toHaveAttribute("target");
  });

  it("draws no empty list or question when there are none", () => {
    render(<PageIntroduction {...PROPS} questions={[]} links={[]} />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("Read more", () => {
  const folded = () => document.getElementById(screen.getByRole("button").getAttribute("aria-controls") ?? "");

  it("folds the questions and links only, and all of them are in what the server sends", () => {
    const html = renderToString(<PageIntroduction {...PROPS} />);
    for (const part of ["First.", "Second.", "Why?", "Because.", "https://example.org/", "/education"]) expect(html).toContain(part);
    render(<PageIntroduction {...PROPS} />);
    expect(screen.getByRole("button", { name: "Read more" })).toHaveAttribute("aria-expanded", "false");
    // "hidden" shuts it away; without JavaScript it stays open and the button goes.
    expect(folded()).toHaveClass("hidden", "[@media(scripting:none)]:block");
    expect(screen.getByRole("button")).toHaveClass("[@media(scripting:none)]:hidden");
    expect(folded()?.textContent).toBe("Why?Because.Its own site: example.org ↗Education");
  });

  it.each([
    ["questions only", { links: [] }],
    ["links only", { questions: [] }],
  ])("is there with %s", (_name, props) => {
    render(<PageIntroduction {...PROPS} {...props} />);
    expect(screen.getByRole("button", { name: "Read more" })).toBeInTheDocument();
  });

  it("opens and closes with one button, which stays where it is on the screen", () => {
    render(<><main id="main" /><PageIntroduction {...PROPS} /></>);
    const button = screen.getByRole("button");
    button.focus();
    // At 600 while open, at 200 once closed: the column takes back 300, the window the rest.
    let top = 200;
    const rect = vi.spyOn(button, "getBoundingClientRect").mockImplementation(() => ({ top }) as DOMRect);
    const column = vi.fn(() => { top += 300; });
    const page = vi.fn();
    document.getElementById("main")!.scrollBy = column as never;
    window.scrollBy = page as never;

    fireEvent.click(button);
    expect(button).toHaveAccessibleName("Show less");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(folded()).not.toHaveClass("hidden");
    expect(column).not.toHaveBeenCalled();

    rect.mockImplementationOnce(() => ({ top: 600 }) as DOMRect);
    fireEvent.click(button);
    expect(column).toHaveBeenCalledWith({ top: -400, behavior: "instant" });
    expect(page).toHaveBeenCalledWith({ top: -100, behavior: "instant" });
    expect(button).toHaveAccessibleName("Read more");
    expect(button).toHaveFocus();
    expect(folded()).toHaveClass("hidden");

    // Opening again scrolls nothing.
    fireEvent.click(button);
    expect(button).toHaveAccessibleName("Show less");
    expect(column).toHaveBeenCalledTimes(1);
  });
});
