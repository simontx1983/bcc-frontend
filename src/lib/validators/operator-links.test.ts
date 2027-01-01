import { describe, expect, it } from "vitest";

import CASES from "@/lib/validators/operator-link-cases.json";
import {
  checkOperatorLink,
  checkOwnLink,
  isBlankOwnLink,
  OPERATOR_LINKS,
  shownOperatorLink,
  shownOperatorLinks,
  type OperatorLinkField,
} from "@/lib/validators/operator-links";

const kind = (field: OperatorLinkField) => {
  const found = OPERATOR_LINKS.find((k) => k.field === field);
  if (found === undefined) throw new Error(field);
  return found;
};
const check = (field: OperatorLinkField, typed: string) => checkOperatorLink(kind(field), typed);
const FULL = { error: "Enter a full address, such as https://example.com." };
const LIMITS = { max: 5, label_max: 30, url_max: 255 };
const HTTPS = { error: "Enter an address that starts with https://." };

describe("what is sent for a typed address", () => {
  it.each<[OperatorLinkField, string, string]>([
    ["website_url", "", ""],
    ["website_url", "   ", ""],
    ["website_url", "ironforge.example", "https://ironforge.example"],
    ["website_url", " https://ironforge.example/ ", "https://ironforge.example"],
    ["website_url", "HTTPS://IronForge.example/About", "https://ironforge.example/About"],
    ["website_url", "ironforge.example:443/a?b=1#c", "https://ironforge.example/a?b=1#c"],
    ["website_url", "ironforge.example/ü", "https://ironforge.example/%C3%BC"],
    ["website_url", "https://bücher.example", "https://xn--bcher-kva.example"],
    ["x_url", "x.com/mara", "https://x.com/mara"],
    ["x_url", "https://www.twitter.com/mara", "https://www.twitter.com/mara"],
    ["x_url", "https://m.x.com/mara", "https://m.x.com/mara"],
    ["discord_url", "discord.gg/abc", "https://discord.gg/abc"],
    ["discord_url", "https://discord.com/invite/abc", "https://discord.com/invite/abc"],
    ["telegram_url", "t.me/mara", "https://t.me/mara"],
    ["telegram_url", "https://telegram.me/mara", "https://telegram.me/mara"],
    ["youtube_url", "youtube.com/@mara", "https://youtube.com/@mara"],
    ["youtube_url", "youtube.com/@übermara", "https://youtube.com/@%C3%BCbermara"],
  ])("%s: %j", (field, typed, url) => {
    expect(check(field, typed)).toEqual({ url });
  });

  it.each(["@mara", "ironforge", "localhost", "two words.example", "https://", "ftp://ironforge.example", "javascript:alert(1)", "mailto:a@ironforge.example", "https://mara:pw@ironforge.example", "https://127.0.0.1", "https://ironforge.example.", "https://iron_forge.example", "https://-ironforge.example", "https://ironforge.example/?a={b}", "https://ironforge.example/?a=b^c", "https://ironforge.example/#a`b|{", "ironforge.example:8443", "https://[::1]"])(
    "refuses %j as no address",
    (typed) => {
      expect(check("website_url", typed)).toEqual(FULL);
    },
  );

  it("refuses http, and says so before anything about the site", () => {
    expect(check("website_url", "http://ironforge.example")).toEqual(HTTPS);
    expect(check("x_url", "http://elsewhere.example")).toEqual(HTTPS);
  });

  it.each<[OperatorLinkField, string, string]>([
    ["x_url", "https://t.me/mara", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["x_url", "https://x.com.evil.example/mara", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["x_url", "https://notx.com/mara", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["x_url", "https://x.com:8443/mara", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["x_url", "https://evil.example/x.com", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["x_url", "https://evil.example/https://x.com/mara", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["telegram_url", "https://t.me/confirmphone", "Enter the address of a Telegram channel, group or profile, such as https://t.me/yourname."],
    ["x_url", "https://help.x.com/mara", "Enter the address of a profile on X, such as https://x.com/yourname."],
    ["discord_url", "https://discord.evil.example", "Enter an invite to your Discord server, such as https://discord.gg/invite."],
    ["telegram_url", "https://telegram.org", "Enter the address of a Telegram channel, group or profile, such as https://t.me/yourname."],
    ["youtube_url", "https://youtube.com.evil.example/@mara", "Enter an address on youtube.com or youtu.be."],
    ["youtube_url", "https://youtube.com", "Enter an address on youtube.com or youtu.be."],
  ])("%s may not lead to %s", (field, typed, error) => {
    expect(check(field, typed)).toEqual({ error });
  });

  it("counts the length of what is sent", () => {
    const base = "https://ironforge.example/";
    expect(check("website_url", base + "a".repeat(255 - base.length))).toHaveProperty("url");
    const tooLong = { error: "This address is too long. Use up to 255 characters." };
    expect(check("website_url", base + "a".repeat(256 - base.length))).toEqual(tooLong);
    // The https:// that is put in front counts too.
    expect(check("website_url", `ironforge.example/${"a".repeat(229)}`)).toHaveProperty("url");
    expect(check("website_url", `ironforge.example/${"a".repeat(230)}`)).toEqual(tooLong);
  });

  it("what it sends is accepted and shown again", () => {
    for (const typed of ["ironforge.example", "https://bücher.example/ü?q=ü"]) {
      const first = check("website_url", typed);
      if (!("url" in first)) throw new Error(typed);
      expect(check("website_url", first.url)).toEqual(first);
      expect(shownOperatorLink(kind("website_url"), first.url)).not.toBeNull();
    }
  });
});

describe("the addresses the server is tested with too", () => {
  const fixed = CASES.addresses.flatMap((row) => {
    const found = OPERATOR_LINKS.find((k) => k.field === row.field);
    return found === undefined ? [] : [{ ...row, kind: found }];
  });
  const own = CASES.addresses.filter((row) => row.field === "links");

  it("are all looked at", () => {
    expect(fixed.length + own.length).toBe(CASES.addresses.length);
    expect(fixed.length).toBeGreaterThan(90);
    expect(own.length).toBeGreaterThan(2);
  });

  it.each(own)("own link $url: $ok", ({ url, ok }) => {
    const result = checkOwnLink({ label: "Docs", url }, LIMITS);
    if (ok) expect(result).toEqual({ link: { label: "Docs", url } });
    else expect(result).toEqual({ errors: { url: expect.any(String) } });
  });

  it.each(fixed)("$field $url: $ok", ({ kind: of, url, ok }) => {
    const result = checkOperatorLink(of, url);
    // What is taken is sent as it stands.
    if (ok) expect(result).toEqual({ url });
    else expect(result).toHaveProperty("error");
    // One for a service that isn't taken isn't shown either.
    if (ok || of.shape !== null) expect(shownOperatorLink(of, url) !== null).toBe(ok);
  });
});

describe("a link of their own", () => {
  const ADDRESS = "https://docs.example";
  const named = (label: string) => checkOwnLink({ label, url: ADDRESS }, LIMITS);

  it.each(CASES.names)("the server's name case: $why", ({ name, ok }) => {
    const result = named(name);
    if (ok) {
      expect(result).toEqual({ link: { label: name.trim(), url: ADDRESS } });
      return;
    }
    // Refused here too, or sent without the characters the server refuses.
    if ("errors" in result) expect(result.errors.url).toBeUndefined();
    else expect(["Do cs", "Docs"]).toContain(result.link.label);
  });

  it("says which of its boxes is wrong", () => {
    expect(named("")).toEqual({ errors: { label: "Enter a name for this link." } });
    expect(named("\u200b")).toEqual({ errors: { label: "Enter a name for this link." } });
    expect(named("a".repeat(31))).toEqual({ errors: { label: "This name is too long. Use up to 30 characters." } });
    expect(checkOwnLink({ label: "Docs", url: " " }, LIMITS)).toEqual({ errors: { url: "Enter the address for this link." } });
    expect(checkOwnLink({ label: "", url: "http://docs.example" }, LIMITS)).toEqual({
      errors: { label: "Enter a name for this link.", ...{ url: HTTPS.error } },
    });
    expect(checkOwnLink({ label: "Docs", url: "javascript:alert(1)" }, LIMITS)).toEqual({ errors: { url: FULL.error } });
  });

  it("counts a character that takes two places once", () => {
    expect(named("🚀".repeat(30))).toHaveProperty("link");
    expect(named("🚀".repeat(31))).toHaveProperty("errors");
  });

  it("goes by the limits the server sends", () => {
    const small = { max: 1, label_max: 4, url_max: 20 };
    expect(checkOwnLink({ label: "Guide", url: "docs.example/a/long/way" }, small)).toEqual({
      errors: {
        label: "This name is too long. Use up to 4 characters.",
        url: "This address is too long. Use up to 20 characters.",
      },
    });
  });

  it("is blank only when nobody can see anything in both boxes", () => {
    expect(isBlankOwnLink({ label: " \u200b", url: " " })).toBe(true);
    expect(isBlankOwnLink({ label: "a", url: "" })).toBe(false);
    expect(isBlankOwnLink({ label: "", url: "a" })).toBe(false);
  });
});

describe("what the page shows", () => {
  it("one saved with http is still shown", () => {
    expect(shownOperatorLink(kind("x_url"), "http://twitter.com/mara")?.href).toBe("http://twitter.com/mara");
  });

  it("the site beside a website is where it really goes", () => {
    const site = (saved: string) => shownOperatorLink(kind("website_url"), saved)?.site;
    expect(site("https://ironforge.example/a")).toBe("ironforge.example");
    expect(site("https://www.example/a")).toBe("www.example");
    expect(site("https://ironforge.example:8443")).toBe("ironforge.example:8443");
    // Letters that only look like others are written out.
    expect(site("https://irоnforge.example")).toMatch(/^xn--/);
    expect(site("https://ironforge.example@evil.example")).toBeUndefined();
  });

  it("nothing without a profile", () => {
    expect(shownOperatorLinks(null)).toEqual([]);
    expect(shownOperatorLinks(undefined)).toEqual([]);
  });
});
