/**
 * The small pictures in a Hall's Validators and NFT Collections lists: our own
 * uploads go through next/image, which refuses every other host, so outside
 * pictures load directly and give way to the letter when they fail.
 */
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { HallCollectionsPanel, HallValidatorsPanel } = await import("@/components/halls/HallChainContent");

const OUTSIDE = "https://i2c.seadn.io/ethereum/0xabc/cover.png";
const OTHER_WORDPRESS = "https://news.example/wp-content/uploads/cover.png";
const OWN = "https://cms.bluecollarcrypto.io/wp-content/uploads/2026/12/logo.png";
const OWN_SVG = "https://cms.bluecollarcrypto.io/wp-content/uploads/2026/12/logo.svg";
const GATEWAY = "https://gateway.example/ipfs/bafyimage";
const IPFS_IO = "https://ipfs.io/ipfs/bafyimage";

function showCollection(url: string | null, fallback: string | null = null) {
  render(
    <HallCollectionsPanel
      chain="ethereum"
      allLink={null}
      collections={[
        { id: 1, name: "Bad Kids", image_url: url, image_fallback_url: fallback, contract_address: "0xabc" },
      ]}
    />,
  );
}

function showValidator(url: string | null) {
  render(
    <HallValidatorsPanel
      chain="ethereum"
      validatorCount={1}
      validators={[
        {
          id: 1, moniker: "Bold Anchor", logo_url: url, total_stake: null, delegator_count: null,
          uptime_30d: null, voting_power_rank: null, commission_rate: null,
        },
      ]}
    />,
  );
}

const img = () => document.querySelector("img");
const src = () => img()?.getAttribute("src");
const letter = () => document.querySelector("span[aria-hidden='true'].h-10")?.textContent ?? null;

afterEach(cleanup);

describe.each([
  ["a collection's cover", showCollection],
  ["a validator's logo", showValidator],
])("%s", (_what, show) => {
  it.each([OUTSIDE, OTHER_WORDPRESS])("from outside (%s) loads directly, and becomes the letter when it fails", (url) => {
    show(url);
    expect(src()).toBe(url);
    expect(img()).not.toHaveAttribute("crossorigin");
    expect(letter()).toBeNull();
    fireEvent.error(img()!);
    expect(img()).toBeNull();
    expect(letter()).toBe("B");
  });

  it("from our own uploads goes through next/image", () => {
    show(OWN);
    expect(src()).toContain("/_next/image");
    expect(src()).toContain(encodeURIComponent(OWN));
  });

  it("that is our own SVG loads directly, because next/image refuses those", () => {
    show(OWN_SVG);
    expect(src()).toBe(OWN_SVG);
  });

  it.each([null, ""])("that is missing (%j) is the letter", (url) => {
    show(url);
    expect(img()).toBeNull();
    expect(letter()).toBe("B");
  });
});

it("an IPFS cover tries its second copy before the letter", () => {
  showCollection(GATEWAY, IPFS_IO);
  expect(src()).toBe(GATEWAY);
  fireEvent.error(img()!);
  expect(src()).toBe(IPFS_IO);
  fireEvent.error(img()!);
  expect(img()).toBeNull();
  expect(letter()).toBe("B");
});
