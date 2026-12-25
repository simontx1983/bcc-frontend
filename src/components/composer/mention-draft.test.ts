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

  it("a member whose shown name is the handle has one @, and is still a mention after cut and paste", () => {
    const { draft } = insertMention(EMPTY_DRAFT, 0, 0, { ...MARA, display_name: "@mara" });
    expect(draft.text).toBe("@mara ");
    expect(labels(draft)).toEqual(["@mara"]);
    const pasted = change(change(draft, 0, draft.text.length).draft, 0, 0, "hi @mara").draft;
    expect(labels(pasted)).toEqual(["@mara"]);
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
    ["one of two marks after the first", maraEnd, maraEnd + 1, " ("],
    ["at the end", HI.length, HI.length, "!"],
  ])("%s: both stay", (_where, from, to, insert) => {
    const { draft, caret } = change(sample(), from, to, insert);
    expect(draft.text).toBe(HI.slice(0, from) + insert + HI.slice(to));
    expect(labels(draft)).toEqual(["@Mara Quinn", "@Marc (CEO) Duval"]);
    expect(caret).toBe(from + insert.length);
  });

  it.each([
    ["the space", 1],
    ["the space and a letter", 2],
  ])("%s behind it deleted, so that letters follow: another name", (_what, count) => {
    const { draft, caret } = change(sample(), maraEnd, maraEnd + count);
    expect(draft.text).toBe(HI.slice(0, maraEnd) + HI.slice(maraEnd + count));
    expect(labels(draft)).toEqual(["@Marc (CEO) Duval"]);
    expect(caret).toBe(maraEnd);
  });

  it("everything up to the next mention, or to the end, deleted: it stays", () => {
    expect(labels(change(sample(), maraEnd, marc).draft)).toEqual(["@Mara Quinn", "@Marc (CEO) Duval"]);
    expect(labels(change(sample(), maraEnd, HI.length).draft)).toEqual(["@Mara Quinn"]);
  });

  it("the space put back brings the member back, another letter doesn't", () => {
    const joined = change(sample(), maraEnd, maraEnd + 1).draft;
    expect(draftToWire(change(joined, maraEnd, maraEnd, " ").draft)).toBe(draftToWire(sample()));
    expect(labels(change(joined, maraEnd, maraEnd, "s").draft)).toEqual(["@Marc (CEO) Duval"]);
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
    expect(draft).toMatchObject({ text: "Hi  bye", mentions: [] });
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
    expect(editDraft(sample(), "", 0).draft).toMatchObject({ text: "", mentions: [] });
  });
});

describe("a name that comes back whole", () => {
  const BO = { user_id: 7, handle: "bo", display_name: "Bo" };
  const wire = (draft: MentionDraft) => draftToWire(draft);
  const typeAll = (draft: MentionDraft, text: string) =>
    [...text].reduce((d, letter) => change(d, d.text.length, d.text.length, letter).draft, draft);
  const pickInto = (draft: MentionDraft, member: typeof MARA) =>
    insertMention(draft, draft.text.length, draft.text.length, member).draft;

  it("everything cut and pasted, or deleted and undone, keeps both mentions", () => {
    const empty = change(sample(), 0, HI.length).draft;
    expect(wire(change(empty, 0, 0, HI).draft)).toBe(wire(sample()));
  });

  it("one mention cut and pasted somewhere else is still that member", () => {
    const cut = change(sample(), mara, maraEnd).draft;
    const pasted = change(cut, cut.text.length, cut.text.length, " @Mara Quinn").draft;
    expect(wire(pasted)).toBe("Hi  and @peepso_user_43(Marc CEO Duval) bye @peepso_user_42(Mara Quinn)");
  });

  it("copied twice, both are mentions, and the first one stays", () => {
    const twice = change(sample(), 0, 0, "@Mara Quinn ").draft;
    expect(labels(twice)).toEqual(["@Mara Quinn", "@Mara Quinn", "@Marc (CEO) Duval"]);
  });

  it("letters typed inside a name and deleted again, one by one", () => {
    let draft = sample();
    for (const [i, letter] of [..."Big "].entries()) draft = change(draft, marc + 6 + i, marc + 6 + i, letter).draft;
    expect(draft.text).toContain("@Marc Big (CEO) Duval");
    expect(labels(draft)).toEqual(["@Mara Quinn"]);
    for (let i = 3; i >= 0; i -= 1) draft = change(draft, marc + 6 + i, marc + 7 + i).draft;
    expect(wire(draft)).toBe(wire(sample()));
  });

  it.each(["b", "bby", "1", "_x", "é"])("%s right behind a name makes it another name, and taking it away brings the member back", (letters) => {
    const bo = change(pickInto(EMPTY_DRAFT, BO), 3, 4).draft;
    expect(wire(bo)).toBe("@peepso_user_7(Bo)");
    const longer = typeAll(bo, letters);
    expect(wire(longer)).toBe(`@Bo${letters}`);
    expect(wire(change(bo, 3, 3, letters).draft)).toBe(`@Bo${letters}`);
    const back = [...letters].reduce((d) => change(d, d.text.length - 1, d.text.length).draft, longer);
    expect(wire(back)).toBe("@peepso_user_7(Bo)");
  });

  it("typing a name by hand never makes a mention, nor does shortening a longer one", () => {
    const picked = change(pickInto(EMPTY_DRAFT, BO), 0, 4).draft;
    expect(picked.text).toBe("");
    expect(typeAll(picked, "@Bo").mentions).toEqual([]);
    const longer = typeAll(picked, "@Bob");
    expect(change(longer, 3, 4).draft).toMatchObject({ text: "@Bo", mentions: [] });
  });

  it("nor does the space behind it, or an @ put in front of it later", () => {
    const picked = pickInto(EMPTY_DRAFT, BO);
    expect(typeAll(change(change(picked, 0, 3).draft, 0, 1).draft, "@Bo ")).toMatchObject({ text: "@Bo ", mentions: [] });
    const gone = change(typeAll(picked, "ok"), 0, 3).draft;
    const typed = change(change(gone, 0, 0, "B").draft, 1, 1, "o").draft;
    expect(change(typed, 0, 0, "@").draft).toMatchObject({ text: "@Bo ok", mentions: [] });
  });

  it("nor where a mention of the same length used to end", () => {
    // "Me " is as long as "@Bo", so the "@" goes in where "@Bo" used to end.
    const cleared = change(pickInto(EMPTY_DRAFT, BO), 0, 4).draft;
    expect(change(typeAll(cleared, "Me Bo"), 3, 3, "@").draft).toMatchObject({ text: "Me @Bo", mentions: [] });
  });

  it.each(["@Bob", "@Bo_1", "me@Bo.example", "Bo"])("%s pasted in is not Bo", (text) => {
    const cleared = change(pickInto(EMPTY_DRAFT, BO), 0, 4).draft;
    expect(change(cleared, 0, 0, text).draft.mentions).toEqual([]);
  });

  it("the longest name wins", () => {
    const both = pickInto(pickInto(EMPTY_DRAFT, BO), { user_id: 8, handle: "bod", display_name: "Bo Diddley" });
    const cleared = change(both, 0, both.text.length).draft;
    expect(wire(change(cleared, 0, 0, "yo @Bo Diddley, @Bo").draft)).toBe("yo @peepso_user_8(Bo Diddley), @peepso_user_7(Bo)");
  });

  it("a mention that is there stays, whatever is pasted behind it", () => {
    const both = pickInto(pickInto(EMPTY_DRAFT, { user_id: 8, handle: "bod", display_name: "Bo Diddley" }), BO);
    const onlyBo = change(both, 0, "@Bo Diddley ".length).draft;
    expect(wire(change(onlyBo, 3, 4, " Diddley").draft)).toBe("@peepso_user_7(Bo) Diddley");
  });

  it("a name typed by hand further on stays text when something is pasted before it", () => {
    const typed = typeAll(change(pickInto(EMPTY_DRAFT, BO), 0, 4).draft, "@Bo");
    expect(change(typed, 0, 0, "with ").draft).toMatchObject({ text: "with @Bo", mentions: [] });
  });

  it("a member picked twice is still one member", () => {
    const twice = pickInto(pickInto(EMPTY_DRAFT, BO), BO);
    const cut = change(twice, 0, 4).draft;
    expect(wire(change(cut, 4, 4, "and @Bo").draft)).toBe("@peepso_user_7(Bo) and @peepso_user_7(Bo)");
  });

  describe("two members with the same name", () => {
    const twins = pickInto(pickInto(EMPTY_DRAFT, BO), { ...BO, user_id: 9, handle: "bo2" });
    const TOKENS = "@peepso_user_7(Bo) @peepso_user_9(Bo) ";

    it("are told apart when exactly the same text comes back", () => {
      expect(wire(change(change(twins, 0, 8).draft, 0, 0, "@Bo @Bo ").draft)).toBe(TOKENS);
      expect(wire(change(change(twins, 0, 4).draft, 0, 0, "@Bo ").draft)).toBe(TOKENS);
    });

    it("also after something else was typed and taken out in between", () => {
      const empty = change(twins, 0, 8).draft;
      const between = change(change(empty, 0, 0, "x").draft, 0, 1).draft;
      expect(wire(change(between, 0, 0, "@Bo @Bo ").draft)).toBe(TOKENS);
    });

    it("a new pick is never swapped for the one that was there before", () => {
      let draft = typeAll(pickInto(EMPTY_DRAFT, BO), "ok");
      draft = change(draft, 0, 3).draft;
      draft = insertMention(draft, 0, 1, { ...BO, user_id: 9, handle: "bo2" }).draft;
      expect(draft.text).toBe("@Bo ok");
      const cut = change(draft, 3, 6).draft;
      expect(wire(change(cut, 3, 3, " ok").draft)).toBe("@peepso_user_9(Bo) ok");
    });

    it("are not guessed at when it is another text", () => {
      expect(wire(change(change(twins, 0, 8).draft, 0, 0, "yo @Bo").draft)).toBe("yo @Bo");
    });
  });
});
