/**
 * A team post's body: plain text, only the server's `body_links`
 * clickable.
 *
 * Pinned:
 *   - markup stays literal text (no markdown, no HTML);
 *   - only complete occurrences of `body_links` URLs link; a URL outside the list
 *     stays text, and a non-http(s) entry in the list stays text;
 *   - relative paths stay text; http(s) with `interstitial:false`
 *     opens a new tab with no opener; `interstitial:true` (or anything but
 *     an explicit false) goes through "You're leaving BCC" first, whose
 *     Continue opens the destination and whose Cancel goes nowhere;
 *   - inside a host that is itself a link, nothing links.
 */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { TeamPostBody } from "@/components/common/TeamPostBody";
import { ExternalLinkInterstitial, INTERSTITIAL_COPY } from "@/components/ui/ExternalLinkInterstitial";
import { segmentTeamPostBody } from "@/lib/validators/team-posts";

beforeAll(() => {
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

afterEach(cleanup);

function renderBody(body: string, links: unknown, linkable = true) {
  return render(
    <p data-testid="host">
      <TeamPostBody body={body} links={links} linkable={linkable} />
    </p>,
  );
}

describe("TeamPostBody", () => {
  it("the shared interstitial itself never offers an unsafe destination", () => {
    render(<ExternalLinkInterstitial url="javascript:alert(1)" onClose={() => {}} />);
    expect(screen.queryByRole("link", { name: INTERSTITIAL_COPY.continue })).toBeNull();
    expect(screen.getByRole("button", { name: INTERSTITIAL_COPY.cancel })).toBeInTheDocument();
  });
  it("renders markup as literal text", () => {
    const body = "**bold** <b>tag</b> [md](https://md.example) # heading";
    const { getByTestId } = renderBody(body, []);
    const host = getByTestId("host");
    expect(host.textContent).toBe(body);
    expect(host.querySelector("strong, b, h1, a, button")).toBeNull();
  });

  it("links only the URLs in links[]; any other URL stays text", () => {
    renderBody("Docs at https://a.example and also https://b.example today.", [
      { url: "https://a.example", interstitial: false },
    ]);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "https://a.example");
    expect(links[0]).toHaveAttribute("target", "_blank");
    expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByTestId("host").textContent).toBe(
      "Docs at https://a.example and also https://b.example today.",
    );
  });

  it("wraps every exact occurrence, and the longer URL keeps its own", () => {
    renderBody("https://a.example/x then https://a.example again https://a.example", [
      { url: "https://a.example", interstitial: false },
      { url: "https://a.example/x", interstitial: false },
    ]);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "https://a.example/x",
      "https://a.example",
      "https://a.example",
    ]);
  });

  it("leaves a non-http(s) entry in links[] as plain text", () => {
    const body = "javascript:alert(1) mailto:ops@a.example ftp://f.example data:text/html,x";
    renderBody(body, [
      { url: "javascript:alert(1)", interstitial: false },
      { url: "mailto:ops@a.example", interstitial: false },
      { url: "ftp://f.example", interstitial: false },
      { url: "data:text/html,x", interstitial: true },
    ]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("host").textContent).toBe(body);
  });

  it("keeps non-HTTP metadata paths as plain text", () => {
    renderBody("See /v/anvil for details", [{ url: "/v/anvil", interstitial: true }]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("host")).toHaveTextContent("See /v/anvil for details");
  });

  it("does not link an approved prefix or an embedded URL inside an unlisted URL", () => {
    const body = "https://a.example/other https://else.example/?next=https://a.example https://a.example.evil";
    renderBody(body, [{ url: "https://a.example", interstitial: false }]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("host").textContent).toBe(body);
  });

  it("conflicting duplicate entries keep the interstitial in either order", () => {
    renderBody("https://a.example", [{ url: "https://a.example", interstitial: false }, { url: "https://a.example", interstitial: true }]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "https://a.example" })).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("puts the interstitial in front of interstitial:true, with Continue and Cancel", () => {
    renderBody("Vote at https://gov.example/p/7 now", [
      { url: "https://gov.example/p/7", interstitial: true },
    ]);
    // Not a link before the reader chooses: nothing navigates on click.
    expect(screen.queryByRole("link")).toBeNull();
    const trigger = screen.getByRole("button", { name: "https://gov.example/p/7" });

    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: INTERSTITIAL_COPY.title });
    expect(within(dialog).getByRole("heading", { name: INTERSTITIAL_COPY.title })).toBeInTheDocument();
    expect(within(dialog).getByTestId("interstitial-destination").textContent).toBe(
      "https://gov.example/p/7",
    );
    const go = within(dialog).getByRole("link", { name: INTERSTITIAL_COPY.continue });
    expect(go).toHaveAttribute("href", "https://gov.example/p/7");
    expect(go).toHaveAttribute("target", "_blank");
    expect(go).toHaveAttribute("rel", "noopener noreferrer");

    fireEvent.click(within(dialog).getByRole("button", { name: INTERSTITIAL_COPY.cancel }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("link", { name: INTERSTITIAL_COPY.continue }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["missing", { url: "https://gov.example" }],
    ["a string", { url: "https://gov.example", interstitial: "false" }],
    ["null", { url: "https://gov.example", interstitial: null }],
  ])("keeps the interstitial when the flag is %s", (_name, link) => {
    renderBody("https://gov.example", [link]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "https://gov.example" })).toBeInTheDocument();
  });

  it.each([
    ["absent", undefined],
    ["null", null],
    ["not an array", { url: "https://a.example", interstitial: false }],
    ["malformed entries", [null, "https://a.example", { url: 7 }, { url: "" }]],
  ])("links nothing when links[] is %s", (_name, links) => {
    renderBody("https://a.example", links);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("links nothing when the host is itself a link", () => {
    renderBody(
      "https://a.example https://gov.example /v/anvil",
      [
        { url: "https://a.example", interstitial: false },
        { url: "https://gov.example", interstitial: true },
        { url: "/v/anvil", interstitial: false },
      ],
      false,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("host").textContent).toBe("https://a.example https://gov.example /v/anvil");
  });
});

describe("segmentTeamPostBody", () => {
  it("keeps every character, in order", () => {
    const body = "a https://x.example b https://y.example c";
    const segments = segmentTeamPostBody(body, [
      { url: "https://x.example", interstitial: false },
      { url: "https://y.example", interstitial: true },
    ]);
    expect(segments.map((s) => s.text).join("")).toBe(body);
    expect(segments.map((s) => s.kind)).toEqual(["text", "external", "text", "external", "text"]);
  });

  it("refuses a protocol-relative path as internal", () => {
    expect(segmentTeamPostBody("//evil.example", [{ url: "//evil.example", interstitial: false }])).toEqual([
      { kind: "text", text: "//evil.example" },
    ]);
  });
});
