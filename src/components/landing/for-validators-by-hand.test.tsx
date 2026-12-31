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
  it("says exactly these words, under these headings in this order", () => {
    // The step numbers are decoration: the list itself carries the order.
    const parts = [...byHandSection().querySelectorAll("h1, h2, h3, h4, p, li")].filter(
      (el) => !el.matches("li p, [aria-hidden]"),
    );
    const words = (el: Element) => (el.querySelector("p:not([aria-hidden])") ?? el).textContent?.replace(/\s+/g, " ").trim();
    expect(parts.map((el) => `${el.tagName} ${words(el)}`)).toEqual([
      "H2 Rather not sign?",
      "P Signing a message with your wallet can feel scary, even when it’s free. You don’t know us yet, and trust has to be earned. So our team can link the page to your account by hand. No wallet connection, no signature, no transaction, no cost.",
      "H3 How it works",
      "LI Create a free account with your email address, and confirm the email.",
      "LI Contact us with your handle, a link to your validator’s page, and something public that shows you run it. The best proof is a short note with your handle on your validator’s website or Keybase.",
      "LI A person on our team checks it. If it’s clear you run the validator, we link the page to your account.",
      "H3 What you get",
      "LI Describe your validator in your own words",
      "LI Post announcements on your page",
      "LI Your page shows “Verified by BCC”, so people know we checked",
      "H3 Good to know",
      "LI This also works if your chain isn’t ready for wallet claims yet.",
      "LI This is for validator pages. Linking a personal wallet to your profile still takes a signature.",
      "LI You don’t have to do anything. Your page stays up either way.",
      "H3 Stay safe",
      "P We may say hello, but we will never ask you to sign, pay or share a recovery phrase or private key in a DM.",
    ]);
  });

  it("numbers the three steps in an ordered list", () => {
    const steps = byHandSection().querySelector("ol")!;
    expect([...steps.querySelectorAll("li > p[aria-hidden]")].map((p) => p.textContent)).toEqual(["1", "2", "3"]);
  });

  it("leads to the contact page only: no address and no form", () => {
    const section = byHandSection();
    const links = within(section).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Contact us", "/contact"]]);
    expect(section.querySelector("form, input, button")).toBeNull();
    expect(section.textContent).not.toContain("@");
  });

  it("comes right after How to claim your page, in the server's HTML", () => {
    const html = renderToStaticMarkup(<ForValidators />);
    const headings = [...html.matchAll(/<h2[^>]*>([^<]*)/g)].map((m) => m[1]);
    expect(headings[headings.indexOf("How to claim your page") + 1]).toBe("Rather not sign?");
  });

  it("is where a chain that isn't ready is sent, on the same page", () => {
    render(<ForValidators />);
    const section = screen.getByRole("heading", { level: 2, name: "Can my page be claimed?" }).closest("section")!;
    expect(section.querySelector("p")?.textContent).toBe(
      "Your validator’s page shows whether it can be claimed today, and why not if it can’t. If your chain isn’t ready, your page stays visible, and our team can link it by hand.",
    );
    const link = within(section).getByRole("link", { name: "link it by hand" });
    expect(link).toHaveAttribute("href", "#by-hand");
    expect(document.getElementById("by-hand")).toHaveTextContent("Rather not sign?");
  });

  it("is where the wallet step leads", () => {
    render(<ForValidators />);
    const link = screen.getByRole("link", { name: "our team can link the page by hand" });
    expect(link.closest("li")).toHaveTextContent("If you’d rather not use it, our team can link the page by hand.");
    expect(link).toHaveAttribute("href", "#by-hand");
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
