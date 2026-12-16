/**
 * Dead-TypeScript-symbol cleanup — the removal set, pinned so it cannot
 * creep back.
 *
 * 13 unreferenced exports were deleted, plus a two-symbol cascade they
 * were holding alive, plus the `rehype-pretty-code` dependency. The
 * revalidation that authorised this walked 5,830 files repo-wide
 * (TS/TSX, JS, JSON, MD, PHP, HTML, YAML, SQL, SH), comment-stripped and
 * token-exact, and found each symbol referenced only by its own
 * declaration.
 *
 * ## Three findings that shaped what was deleted, and what was not
 *
 *   - **`getUnreadCount` is a cross-language name collision.** Seven
 *     references existed, but the PHP ones are a service method
 *     (`$this->service()->getUnreadCount($viewerId)` in
 *     `MessagesEndpoint.php`, `NotificationsEndpoint.php`,
 *     `BadgesService.php`) that shares nothing with the TS client but a
 *     name. This guard therefore scans `bcc-frontend/src` ONLY — a
 *     repo-wide assertion would fail on unrelated, living PHP.
 *
 *   - **`getGroupMembers` was a duplicate, not merely unused.**
 *     `useGroupMembers` reaches the same endpoint through
 *     `bccFetchAsClient` directly. Deleting the wrapper removes a second
 *     way to call one route; it does not remove the capability.
 *
 *   - **The reaffirm chain was three levels deep.** Deleting
 *     `useReaffirmAttestation` orphaned `reaffirmAttestation`, which
 *     orphaned `AttestationReaffirmResponse`. All three are gone. This
 *     was an owner-approved expansion beyond the audited 13, recorded
 *     here so the next reader knows it was deliberate.
 *
 *   - **`ViewsIcon` came back, with the consumer it was reserved for.**
 *     The registry held `Eye as ViewsIcon` for "a real view count later",
 *     so it was unused when this cleanup ran. F-324's public view count
 *     (`PostActionBar`) is that consumer. It left the removal set below
 *     and joined the registry's pinned live set, whose consumer check
 *     keeps it honest.
 *
 * ## What was NOT deleted, and is asserted present below
 *
 * Two response types looked orphaned because their *endpoint file* no
 * longer imports them — but both are still consumed by hooks, so only
 * the import specifiers went. A future cleanup that reads "unused
 * import" as "unused type" would break the build; these assertions say
 * so first.
 *
 * `STATUS_POST_MAX_LENGTH` survives its two deleted aliases
 * (`PHOTO_CAPTION_MAX_LENGTH`, `GIF_CAPTION_MAX_LENGTH`). The server
 * still enforces 500 chars on captions and `docs/api-contract-v1.md`
 * still documents it — the contract is unchanged; only an unused
 * TypeScript mirror of it is gone.
 *
 * ## Why the scan proves itself before it concludes
 *
 * A regex that matches nothing reports universal absence and looks like
 * a pass. So this file asserts a non-zero file count, asserts a floor on
 * it, and requires the matcher to find control symbols that ARE present
 * before any absence claim is trusted.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { baseName, isScript, sourceFiles } from "@/app/source-tree.testing";

/** This file necessarily names every deleted symbol; it must not scan itself. */
const SELF = "dead-symbol-removal.test.ts";

/**
 * Every .ts/.tsx file but this one, from the shared walk (F-449). Test
 * files are included on purpose: a symbol a test still imports is live.
 */
const FILES = sourceFiles().filter((f) => isScript(f.rel) && baseName(f.rel) !== SELF);

/** Comments stripped: a symbol named only in prose is not a reference. */
const SOURCES = FILES.map((f) => ({
  path: f.rel,
  code: stripComments(f.code, f.rel),
}));

/**
 * Token-exact. `\b` treats `-` as a boundary, which is how the dead-CSS
 * slice nearly kept four live selectors; the same trap applies to `$`
 * and `_` in identifiers.
 */
const refs = (name: string) =>
  SOURCES.filter((s) => new RegExp(`(?<![\\w$])${name}(?![\\w$])`).test(s.code)).map(
    (s) => s.path,
  );

/** The audited symbols still gone: 12 of the 13 (ViewsIcon returned, see above). */
const DELETED_AUDITED: readonly string[] = [
  "GIF_CAPTION_MAX_LENGTH",
  "OAuthCallbackHandler",
  "PHOTO_CAPTION_MAX_LENGTH",
  "UNREAD_MESSAGE_COUNT_QUERY_KEY",
  "VouchedByIcon",
  "formatJoinedAge",
  "getGroupMembers",
  "getUnreadCount",
  "getUnreadMessageCount",
  "markConversationRead",
  "revokePushSubscription",
  "useReaffirmAttestation",
];

/** The cascade the 13 were holding alive. */
const DELETED_CASCADE: readonly string[] = [
  "AttestationReaffirmResponse",
  "reaffirmAttestation",
];

const DELETED = [...DELETED_AUDITED, ...DELETED_CASCADE];

describe("dead symbols — the scan is honest before it concludes", () => {
  it("read a non-zero number of real source files", () => {
    expect(FILES.length).toBeGreaterThan(0);
    expect(FILES.length).toBeGreaterThan(400); // 560 at the time of removal
    expect(SOURCES.some((s) => s.code.includes("export"))).toBe(true);
  });

  it("the matcher finds control symbols that ARE present", () => {
    // If these ever come back empty the matcher is broken, and every
    // absence assertion below is worthless.
    expect(refs("STATUS_POST_MAX_LENGTH").length).toBeGreaterThan(0);
    expect(refs("castAttestation").length).toBeGreaterThan(0);
    expect(refs("WatchIcon").length).toBeGreaterThan(0);
  });

  it("comment stripping does not blank the corpus", () => {
    const nonEmpty = SOURCES.filter((s) => s.code.trim().length > 0);
    expect(nonEmpty.length).toBe(SOURCES.length);
  });

  it("the removal set is 14 unique names", () => {
    expect(DELETED).toHaveLength(14);
    expect(new Set(DELETED).size).toBe(14);
  });
});

describe("dead symbols — all 14 stay gone", () => {
  it("none has come back anywhere in src", () => {
    const back = DELETED.filter((s) => refs(s).length > 0);
    expect(back, `resurrected: ${back.join(", ")}`).toEqual([]);
  });

  for (const symbol of DELETED) {
    it(`${symbol} absent`, () => {
      expect(refs(symbol)).toEqual([]);
    });
  }
});

describe("dead symbols — the survivors were not collateral damage", () => {
  it("both response types the endpoint files stopped importing are still live", () => {
    // Deleted from `messages-endpoints` / `notifications-endpoints`
    // imports only. The interfaces, and their hook consumers, remain.
    expect(refs("UnreadMessageCountResponse")).toContain("hooks/useUnreadMessageCount.ts");
    expect(refs("NotificationsUnreadCountResponse")).toContain("hooks/useNotifications.ts");
    expect(refs("GroupMembersResponse")).toContain("hooks/useGroupMembers.ts");
  });

  it("the caption cap survives as the one canonical constant", () => {
    expect(refs("STATUS_POST_MAX_LENGTH").length).toBeGreaterThan(0);
  });

  it("the icon registry keeps its six live exports", () => {
    const registry = SOURCES.find((s) => s.path === "components/icons/registry.ts");
    expect(registry).toBeDefined();
    const exported = [...(registry?.code ?? "").matchAll(/as (\w+Icon)\b/g)].map((m) => m[1]);
    expect(new Set(exported)).toEqual(
      new Set([
        "WatchIcon",
        "VouchIcon",
        "JoinIcon",
        "FlipIcon",
        // Added with the profile card's Message action. Listed here for the
        // same reason as the other four: the set is pinned so a dead-code
        // sweep cannot quietly drop a live icon.
        "MessageIcon",
        // The public view count on a post (F-324): the use it was reserved for.
        "ViewsIcon",
      ]),
    );
  });

  it("every registry icon has at least one consumer", () => {
    // The point of the pinned set above is that each entry is LIVE. Assert
    // that directly, so adding a name to the list can never be a way to
    // smuggle in an unused export.
    for (const icon of ["WatchIcon", "VouchIcon", "JoinIcon", "FlipIcon", "MessageIcon", "ViewsIcon"]) {
      expect(refs(icon).length, `${icon} has no consumer`).toBeGreaterThan(0);
    }
  });

  it("the surviving attestation verbs still have clients", () => {
    expect(refs("castAttestation").length).toBeGreaterThan(0);
    expect(refs("revokeAttestation").length).toBeGreaterThan(0);
    expect(refs("getAttestationRoster").length).toBeGreaterThan(0);
  });

  it("the surviving push verbs still have clients", () => {
    expect(refs("getVapidPublicKey").length).toBeGreaterThan(0);
    expect(refs("registerPushSubscription").length).toBeGreaterThan(0);
  });
});

describe("rehype-pretty-code is gone from the dependency tree", () => {
  const pkg = readFileSync(resolve(process.cwd(), "package.json"), "utf-8");

  it("is not a declared dependency", () => {
    expect(pkg).not.toContain("rehype-pretty-code");
  });

  it("the package.json read actually found dependencies", () => {
    // Same anti-empty-room rule: prove the file was read before trusting
    // an absence claim about it.
    expect(pkg).toContain("react-markdown");
    expect(pkg).toContain("shiki");
  });

  it("no source file imports it", () => {
    expect(refs("rehype")).toEqual([]);
  });

  it("the real highlighter is still wired", () => {
    // Shiki runs through a module-level singleton in the `pre` override,
    // NOT a rehype plugin — react-markdown 10.x calls the pipeline via
    // `runSync`, which a Shiki rehype plugin cannot satisfy.
    expect(refs("highlightCode").length).toBeGreaterThan(0);
    expect(refs("shikiReady").length).toBeGreaterThan(0);
  });
});
