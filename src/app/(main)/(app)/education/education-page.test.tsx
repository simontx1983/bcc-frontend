import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

const { default: EducationPage, metadata } = await import("./page");

afterEach(cleanup);

const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

describe("/education", () => {
  it("has the approved heading once, as the page heading and the search title", () => {
    render(<EducationPage />);
    const heading = "Crypto guides: wallets and staking in plain English";
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(heading);
    expect(metadata.title).toEqual({ absolute: heading });
    expect(metadata.alternates?.canonical).toBe("/education");
  });

  it("groups the guides under second-level headings, each whole name a link", () => {
    render(<EducationPage />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Start here",
      "Wallets",
      "Before you stake",
      "Staking on each chain",
      "For operators",
    ]);
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    expect(href("What is staking?")).toBe("/what-is-staking");
    expect(href("What is a validator?")).toBe("/what-is-a-validator");
    expect(href("How to choose a validator")).toBe("/how-to-choose-a-validator");
    expect(href("What is a crypto wallet?")).toBe("/what-is-a-crypto-wallet");
    expect(href("How to keep your crypto wallet safe")).toBe("/keep-your-wallet-safe");
    expect(href("What is your wallet asking you to agree to?")).toBe("/what-your-wallet-asks");
    expect(href("Which wallet works with which chain?")).toBe("/which-wallet-for-which-chain");
    expect(href("Staking ATOM on Cosmos Hub")).toBe("/staking/cosmos");
    expect(href("Staking OSMO on Osmosis")).toBe("/staking/osmosis");
    expect(href("Staking AKT on Akash")).toBe("/staking/akash");
    expect(href("Staking CRO on Cronos POS")).toBe("/staking/cronos-pos");
    expect(href("Staking DOT on Polkadot")).toBe("/staking/polkadot");
    expect(href("Staking INJ on Injective")).toBe("/staking/injective");
    expect(href("Staking SOL on Solana")).toBe("/staking/solana");
    expect(screen.getByText("Getting your SOL back, and the second commission to look for.")).toBeInTheDocument();
    expect(href("Staking on NEAR")).toBe("/staking/near");
    expect(screen.getByText("Getting your NEAR back, and moving to another validator.")).toBeInTheDocument();
    expect(href("How long does unstaking take?")).toBe("/unstaking-times");
    expect(href("Can you lose crypto by staking?")).toBe("/staking-risks");
    expect(href("Do you run a validator?")).toBe("/for-validators");
    expect(href("See all validators")).toBe("/explore/validators");
  });

  it("is as wide as Explore, not held to the app shell's narrow column", () => {
    const { container } = render(<EducationPage />);
    expect(container.querySelector(".bcc-page-wide")).not.toBeNull();
  });

  it("shows the breadcrumb Home / Education, and no other structured data", () => {
    const { container } = render(<EducationPage />);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(within(crumbs).getByText("Education")).toHaveAttribute("aria-current", "page");
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    const data = JSON.parse(scripts[0]!.textContent ?? "") as { "@type": string; itemListElement: { name: string }[] };
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement.map((c) => c.name)).toEqual(["Home", "Education"]);
  });
});
