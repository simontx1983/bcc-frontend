import { describe, expect, it } from "vitest";

import { buildMentionToken, MENTION_TOKEN_RE } from "@/lib/api/types";

/** The parser PeepSo and bcc-trust use (peepso/classes/tags.php, MentionExtractor.php). */
const SERVER_TOKEN_RE = /@peepso_user_([a-z]*\d+)(?:\(([^)]+)\))?/gi;

describe("buildMentionToken", () => {
  it.each([
    ["jane-doe_7", "jane-doe_7"],
    ["Jane Doe", "Jane Doe"],
    ["Jane (CEO) Doe", "Jane CEO Doe"],
    ["Jane(CEO)Doe", "Jane CEO Doe"],
    ["Jane Doe (CEO)", "Jane Doe CEO"],
    ["Jane :)", "Jane :"],
    ["(Jane", "Jane"],
    ["Zoë [Köln] 🚀", "Zoë [Köln] 🚀"],
    ["()", "member-42"],
    [" ( ) ", "member-42"],
    ["", "member-42"],
  ])("%j is read back whole, as %j", (handle, name) => {
    const text = `Thanks ${buildMentionToken(42, handle)} and see you (soon).`;

    for (const pattern of [MENTION_TOKEN_RE, SERVER_TOKEN_RE]) {
      expect([...text.matchAll(pattern)].map((match) => [match[1], match[2]])).toEqual([["42", name]]);
      expect(text.replace(pattern, "")).toBe("Thanks  and see you (soon).");
    }
  });
});
