/**
 * Tags and tickers pasted several at once: one chip each, not one long word.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { DisclosureBlock } from "@/components/blog/DisclosureBlock";
import { TagsInput } from "@/components/blog/TagsInput";
import type { BlogDisclosure } from "@/lib/api/types";

afterEach(cleanup);

let changes = 0;
function Tags({ start = [] }: { start?: string[] }) {
  const [value, setValue] = useState(start);
  return <TagsInput value={value} onChange={(next) => { changes += 1; setValue(next); }} />;
}
function Tickers() {
  const [value, setValue] = useState<BlogDisclosure | null>({ tickers: [], note: "" });
  return <DisclosureBlock value={value} onChange={setValue} />;
}
const chips = (kind: "tag" | "ticker") =>
  screen
    .queryAllByRole("button", { name: new RegExp(`^Remove ${kind} `) })
    .map((b) => b.getAttribute("aria-label")?.replace(`Remove ${kind} `, ""));
const tagField = () => screen.getByRole("textbox", { name: /^TAGS/ }) as HTMLInputElement;
const tickerField = () => screen.getByRole("textbox", { name: /^TICKERS/ }) as HTMLInputElement;
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

describe("tags", () => {
  it("become one chip each when pasted with commas, spaces and #", () => {
    render(<Tags />);
    type(tagField(), "Staking, nodes  #governance");
    expect(chips("tag")).toEqual(["staking", "nodes", "governance"]);
    expect(tagField()).toHaveValue("");
  });

  it("stop at five, and repeats and empty parts are left out", () => {
    render(<Tags start={["nodes"]} />);
    type(tagField(), "nodes, , a, b, a, c, d, e");
    expect(chips("tag")).toEqual(["nodes", "a", "b", "c", "d"]);
  });

  it("typing goes on as before: a word stays in the field until a comma, a space or Enter", () => {
    render(<Tags />);
    type(tagField(), "stak");
    expect(chips("tag")).toEqual([]);
    expect(tagField()).toHaveValue("stak");
    type(tagField(), "stak ");
    expect(chips("tag")).toEqual(["stak"]);
    type(tagField(), "node");
    fireEvent.keyDown(tagField(), { key: "Enter" });
    expect(chips("tag")).toEqual(["stak", "node"]);
  });

  it("a tag that is there already empties the field and changes nothing", () => {
    changes = 0;
    render(<Tags start={["nodes"]} />);
    type(tagField(), "nodes,");
    expect(tagField()).toHaveValue("");
    expect(chips("tag")).toEqual(["nodes"]);
    expect(changes).toBe(0);
  });
});

it("tickers become one chip each too", () => {
  render(<Tickers />);
  type(tickerField(), "btc, $eth akt");
  expect(chips("ticker")).toEqual(["BTC", "ETH", "AKT"]);
  expect(tickerField()).toHaveValue("");
});
