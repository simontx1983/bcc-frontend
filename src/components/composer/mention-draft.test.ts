import { describe, expect, it } from "vitest";

import {
  draftToProse,
  draftToWire,
  editDraft,
  EMPTY_DRAFT,
  insertMention,
  type MentionDraft,
} from "@/components/composer/mention-draft";
import { MENTION_TOKEN_RE } from "@/lib/api/types";

const MARA = { user_id: 42, handle: "mara", display_name: "Mara Quinn" };
const MARC = { user_id: 43, handle: "marc", display_name: "Marc (CEO) Duval" };

/** "Hi @Mara Quinn and @Marc (CEO) Duval bye" */
function sample(): MentionDraft {
  let { draft } = editDraft(EMPTY_DRAFT, "Hi @m", 5);
  let caret: number;
  ({ draft, caret } = insertMention(draft, 3, 5, MARA));
  ({ draft } = editDraft(draft, `${draft.text}and @ma`, caret + 7));
  ({ draft, caret } = insertMention(draft, draft.text.length - 3, draft.text.length, MARC));
  return editDraft(draft, `${draft.text}bye`, caret + 3).draft;
}
const labels = ({ text, mentions }: MentionDraft) => mentions.map((m) => text.slice(m.start, m.end));

/** The browser's own change: `[from, to)` replaced, the caret after it. */
function change(draft: MentionDraft, from: number, to: number, insert = "") {
  const next = draft.text.slice(0, from) + insert + draft.text.slice(to);
  return editDraft(draft, next, from + insert.length);
}

const HI = "Hi @Mara Quinn and @Marc (CEO) Duval bye";
const mara = HI.indexOf("@Mara");
const maraEnd = mara + "@Mara Quinn".length;
const marc = HI.indexOf("@Marc");

describe("writing", () => {
  it("the box shows names, the post carries the tokens", () => {
    const draft = sample();
    expect(draft.text).toBe(HI);
    expect(labels(draft)).toEqual(["@Mara Quinn", "@Marc (CEO) Duval"]);
    expect(draftToWire(draft)).toBe("Hi @peepso_user_42(Mara Quinn) and @peepso_user_43(Marc CEO Duval) bye");
    expect(draftToProse(draft)).toBe("Hi @mara and @marc bye");
  });

  it("a mention put before another one keeps both", () => {
    const { draft, caret } = insertMention(sample(), 0, 0, MARC);
    expect(labels(draft)).toEqual(["@Marc (CEO) Duval", "@Mara Quinn", "@Marc (CEO) Duval"]);
    expect(caret).toBe("@Marc (CEO) Duval ".length);
  });

  it("a member without a name is shown by handle, and a line break in a name is a space", () => {
    expect(insertMention(EMPTY_DRAFT, 0, 0, { ...MARA, display_name: " " }).draft.text).toBe("@mara ");
    expect(insertMention(EMPTY_DRAFT, 0, 0, { ...MARA, display_name: "Mara\nQuinn" }).draft.text).toBe("@Mara Quinn ");
  });

  it("a token pasted in as text is sent as it is, and reads as its name in an article", () => {
    const { draft } = editDraft(EMPTY_DRAFT, "yo @peepso_user_7(Ada)", 22);
    expect(draftToWire(draft)).toBe("yo @peepso_user_7(Ada)");
    expect(draftToProse(draft)).toBe("yo @Ada");
  });
});

describe("changing the text around a mention", () => {
  it.each([
    ["before both", 0, 0, "Oh. "],
    ["right before the first", mara, mara, "x"],
    ["right after the first", maraEnd, maraEnd, "’s"],
    ["between them", maraEnd + 1, maraEnd + 4, "with"],
    ["a deletion before both", 0, 3, ""],
    ["the space after the first", maraEnd, maraEnd + 1, ""],
    ["at the end", HI.length, HI.length, "!"],
  ])("%s: both stay", (_where, from, to, insert) => {
    const { draft, caret } = change(sample(), from, to, insert);
    expect(draft.text).toBe(HI.slice(0, from) + insert + HI.slice(to));
    expect(labels(draft)).toEqual(["@Mara Quinn", "@Marc (CEO) Duval"]);
    expect(caret).toBe(from + insert.length);
  });

  it("the caret decides which of two equal letters was typed", () => {
    // "@" typed right before "@Mara Quinn", and the same text typed after its "@".
    const before = change(sample(), mara, mara, "@").draft;
    expect(labels(before)[0]).toBe("@Mara Quinn");
    const inside = change(sample(), mara + 1, mara + 1, "@").draft;
    expect(inside.text).toBe(before.text);
    expect(labels(inside)).toEqual(["@Marc (CEO) Duval"]);
  });
});

describe("changing a mention itself", () => {
  it.each([
    ["Backspace at its end", maraEnd - 1, maraEnd],
    ["Delete at its start", mara, mara + 1],
    ["a letter inside", mara + 3, mara + 4],
    ["one of its two words", mara + 6, maraEnd],
  ])("%s deletes the whole of it", (_how, from, to) => {
    const { draft, caret } = change(sample(), from, to);
    expect(draft.text).toBe("Hi  and @Marc (CEO) Duval bye");
    expect(labels(draft)).toEqual(["@Marc (CEO) Duval"]);
    expect(caret).toBe(mara);
  });

  it("a selection that cuts into both takes both, and the text between", () => {
    const { draft, caret } = change(sample(), maraEnd - 2, marc + 2);
    expect(draft).toEqual({ text: "Hi  bye", mentions: [] });
    expect(caret).toBe(mara);
  });

  it("typing inside it, or over a part of it, leaves ordinary text", () => {
    const typed = change(sample(), mara + 3, mara + 3, "x").draft;
    expect(typed.text).toContain("@Maxra Quinn");
    expect(labels(typed)).toEqual(["@Marc (CEO) Duval"]);
    const over = change(sample(), mara + 6, maraEnd, "Z").draft;
    expect(over.text).toContain("@Mara Z and");
    expect(draftToWire(over).match(MENTION_TOKEN_RE)).toHaveLength(1);
  });

  it("clearing the box clears the mentions", () => {
    expect(editDraft(sample(), "", 0).draft).toEqual(EMPTY_DRAFT);
  });
});
