/**
 * Pictures and links in an article's text, through the real markdown
 * pipeline: a BCC upload loads, any other picture is a link the reader can
 * choose to follow, and nothing is fetched from another site by reading.
 */

import { cleanup, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.bluecollarcrypto.io" } }));
vi.mock("@/lib/shiki", () => ({
  getShiki: () => null,
  shikiReady: new Promise(() => undefined),
  highlightCode: () => null,
}));

import { BlogMarkdownRenderer } from "@/components/blog/markdown/BlogMarkdownRenderer";

afterEach(cleanup);

const UPLOAD = "https://cms.bluecollarcrypto.io/wp-content/uploads/2026/12/x.png";
const REL = "ugc nofollow noopener noreferrer";
const show = (body: string) => render(<BlogMarkdownRenderer body={body} memberArticle />).container;

describe("a BCC upload", () => {
  it("loads lazily, no wider than the text, with its description", () => {
    const img = show(`![A rack of servers](${UPLOAD} "Our rack")`).querySelector("img");
    expect(img).toHaveAttribute("src", UPLOAD);
    expect(img).toHaveAttribute("alt", "A rack of servers");
    expect(img).toHaveAttribute("title", "Our rack");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).toHaveClass("max-w-full", "h-auto");
  });

  it("without a description is decorative (an empty alt, not a missing one)", () => {
    expect(show(`![](${UPLOAD})`).querySelector("img")).toHaveAttribute("alt", "");
  });

  it("renders the parsed address", () => {
    const img = show("![x](https://CMS.bluecollarcrypto.io:443/wp-content/uploads/a/../x.png)").querySelector("img");
    expect(img).toHaveAttribute("src", "https://cms.bluecollarcrypto.io/wp-content/uploads/x.png");
  });

  it("inside a link stays a picture in one link", () => {
    const container = show(`[![A rack](${UPLOAD})](https://example.com/rack)`);
    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(container.querySelector("a > img")).toHaveAttribute("src", UPLOAD);
  });
});

describe("any other picture is a link, never a picture", () => {
  it("with the description as its words", () => {
    const container = show("![A chart](https://example.com/chart.png)");
    expect(container.querySelector("img")).toBeNull();
    const link = within(container).getByRole("link", { name: "A chart" });
    expect(link).toHaveAttribute("href", "https://example.com/chart.png");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", REL);
  });

  it.each(["![](https://example.com/chart.png)", "![  ](https://example.com/chart.png)"])(
    "with the site's name when there is no description: %s",
    (body) => {
      expect(within(show(body)).getByRole("link", { name: "example.com" })).toBeInTheDocument();
    },
  );

  // Each with the host the link really goes to.
  it.each([
    ["https://cms.bluecollarcrypto.io.evil.com/wp-content/uploads/x.png", "cms.bluecollarcrypto.io.evil.com"],
    ["https://evil.com/cms.bluecollarcrypto.io/wp-content/uploads/x.png", "evil.com"],
    ["https://cms.bluecollarcrypto.io@evil.com/wp-content/uploads/x.png", "evil.com"],
    ["https://cms.bluecollarcrypto.io\\@evil.com/wp-content/uploads/x.png", "evil.com"],
    ["//evil.com/wp-content/uploads/x.png", "evil.com"],
    ["//cms.bluecollarcrypto.io/wp-content/uploads/x.png", "cms.bluecollarcrypto.io"],
    ["https://cms.bluecollarcrypto.io/wp-content/uploads/../../wp-admin/x.png", "cms.bluecollarcrypto.io"],
    ["https://cms.bluecollarcrypto.io/wp-content/uploads/x.svg", "cms.bluecollarcrypto.io"],
    ["https://cms.bluecollarcrypto.io:8443/wp-content/uploads/x.png", "cms.bluecollarcrypto.io"],
  ])("%s → a link named %s", (src, host) => {
    const container = show(`![](${src})`);
    expect(container.querySelector("img")).toBeNull();
    const link = within(container).getByRole("link", { name: host });
    expect(new URL(link.getAttribute("href") ?? "").hostname).toBe(host);
    expect(link).toHaveAttribute("rel", REL);
  });

  it("a tab typed into the address doesn't make it a picture", () => {
    expect(show("![x](<https://cms.bluecollarcrypto.io&#9;.evil.com/wp-content/uploads/x.png>)").querySelector("img")).toBeNull();
  });

  it.each(["data:image/png;base64,AAAA", "javascript:alert(1)"])("%s has no safe address: its words alone", (src) => {
    const container = show(`![A chart](${src})`);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container).toHaveTextContent("A chart");
  });

  it("inside a link it is the words of that link: no link in a link", () => {
    const container = show("[![A chart](https://evil.com/chart.png)](https://example.com/report)");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(within(container).getByRole("link", { name: "A chart" })).toHaveAttribute("href", "https://example.com/report");
  });

  it("inside a link to our own site, the same", () => {
    const container = show("[![](https://evil.com/chart.png)](/u/ada)");
    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(within(container).getByRole("link", { name: "evil.com" })).toHaveAttribute("href", "/u/ada");
  });
});

describe("links to other sites", () => {
  it.each([
    ["a written link", "[docs](https://example.com/docs)", "docs"],
    ["a bare address", "https://example.com/docs", "https://example.com/docs"],
  ])("%s carries ugc nofollow noopener noreferrer in a new tab", (_label, body, name) => {
    const link = within(show(body)).getByRole("link", { name });
    expect(link).toHaveAttribute("rel", REL);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("a link to our own site has neither", () => {
    const link = within(show("[me](/u/ada)")).getByRole("link", { name: "me" });
    expect(link).not.toHaveAttribute("rel");
    expect(link).not.toHaveAttribute("target");
  });
});

describe("an announcement", () => {
  it("loads no picture from another site either; its links carry no ugc nofollow", () => {
    const { container } = render(
      <BlogMarkdownRenderer
        body={`[docs](https://example.com/docs)\n\n![A chart](https://example.com/chart.png)\n\n![Ours](${UPLOAD})`}
      />,
    );
    expect([...container.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([UPLOAD]);
    for (const name of ["docs", "A chart"]) {
      expect(within(container).getByRole("link", { name })).toHaveAttribute("rel", "noopener noreferrer");
    }
  });
});

it("a # heading in the text is an h2: the page's one h1 is the article's title", () => {
  const container = show("# Part one\n\n## Part two");
  expect(container.querySelector("h1")).toBeNull();
  expect([...container.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["Part one", "Part two"]);
});
