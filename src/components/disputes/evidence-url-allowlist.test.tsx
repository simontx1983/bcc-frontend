/**
 * A dispute's evidence_url is user-supplied, so it only becomes a link
 * when its scheme passes the blog markdown allowlist (http, https,
 * mailto, or relative). Anything else (javascript:, data:, …) renders as
 * text. Also pins two small fixes in the same change: the login page
 * never puts the 2FA challenge token in the URL, and Crest invalidates
 * the real useUser key.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CaseBody } from "@/components/disputes/CaseBody";
import type { DisputeCase } from "@/lib/api/types";

const text = (evidence_url: string | null): DisputeCase => ({
  page: { kind: "validator", title: "Atlas", url: "/v/atlas" },
  reason: "The downvote cites the wrong epoch.",
  evidence_url,
  filed_at: "2026-11-10T12:00:00Z",
  downvote: { text: "Missed an epoch." },
});

afterEach(cleanup);

describe("CaseBody — evidence link scheme allowlist", () => {
  it("an https evidence URL is a link", () => {
    render(<CaseBody text={text("https://example.com/proof")} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "https://example.com/proof");
  });

  for (const bad of ["javascript:alert(1)", "data:text/html,<b>x</b>", "vbscript:msgbox(1)"]) {
    it(`"${bad.split(":")[0]}:" is shown as text, never as a link`, () => {
      render(<CaseBody text={text(bad)} />);
      expect(screen.queryByRole("link")).toBeNull();
      expect(screen.getByText((t) => t.includes(bad))).toBeInTheDocument();
    });
  }

  it.each([
    ["https://example.com/proof", "example.com"],
    ["http://sub.example.com:8080/a?u=https://bluecollarcrypto.io", "sub.example.com"],
    ["https://bluecollarcrypto.io@example.com/", "example.com"],
    ["//example.com/proof", "example.com"],
    ["https://bücher.example/", "xn--bcher-kva.example"],
  ])("%s: names the website it opens", (url, site) => {
    render(<CaseBody text={text(url)} />);
    expect(screen.getByRole("link").nextElementSibling).toHaveTextContent(new RegExp(`^This opens ${site}\\.$`));
  });

  it.each(["/v/atlas", "proof", "mailto:proof@example.com", `${window.location.origin}/v/atlas`])(
    "%s: no other website, so no line about one",
    (url) => {
      render(<CaseBody text={text(url)} />);
      expect(screen.getByRole("link")).toHaveAttribute("href", url);
      expect(screen.queryByText(/This opens/)).toBeNull();
    },
  );

  it("no evidence says that no link was added", () => {
    render(<CaseBody text={text(null)} />);
    expect(screen.getByText("No link was added.")).toBeInTheDocument();
  });
});

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("source guards", () => {
  it("MyDisputesList links evidence only through the allowlist", () => {
    const src = read("src/components/disputes/MyDisputesList.tsx");
    expect(src).toContain("safeUrlTransform(dispute.evidence_url)");
    expect(src).not.toMatch(/href=\{dispute\.evidence_url\}/);
  });

  it("the login page never builds a ?ct= URL", () => {
    const src = read("src/app/(auth)/login/LoginPageClient.tsx");
    expect(src).toContain("stashChallengeToken(resp.challenge_token)");
    expect(src).not.toMatch(/\bct:\s*resp\.challenge_token/);
  });

  it("NextAuth has no email/password provider driving /auth/login server-side (F-132)", () => {
    const src = read("src/lib/auth.ts");
    expect(src).not.toMatch(/name:\s*"credentials"/);
    expect(src).not.toMatch(/\/wp-json\/bcc\/v1\/auth\/login`/);
    // The two providers that remain.
    expect(src).toMatch(/id:\s*"bcc-verified"/);
    expect(src).toMatch(/id:\s*"wallet"/);
  });

  it("Crest has no member-avatar upload, and never a key nothing uses", () => {
    // The card crest's member upload (and its ["user"] invalidation) was
    // deleted with the dead card edit path (D2 follow-up): a member's avatar
    // is edited in settings. Crest keeps only the page image editor.
    const crest = read("src/components/cards/Crest.tsx");
    expect(crest).not.toContain("useUploadAvatar");
    expect(crest).not.toContain('"user-by-handle"');
  });
});
