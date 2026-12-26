/**
 * The validator header's buttons, as the one set the visitor sees (project
 * owner, 2026-12-17: "these buttons do not line up"). The real Share, Watch,
 * Message and Vouch / Back / Report, in the real header, in each state that
 * brings a note with it:
 *   - every button carries the roles' one size (height, lettering, padding)
 *     and adds no size, margin or column of its own;
 *   - every note is a `<p>` the row puts under itself, and stays tied to its
 *     button, so no note can push a button out of line.
 * jsdom has no layout: the pictures in the pull request show the result.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BUTTON_SIZE } from "@/components/ui/button-roles";
import type { Card, CardMessaging, CardPermissions } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ usePathname: () => "/v/anvil", useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/hooks/useViewerWatch", () => ({
  useViewerWatch: () => ({ watching: false, unknown: false, pending: false, error: null, toggle: vi.fn() }),
  WATCH_UNKNOWN_COPY: "Couldn't check whether you're watching this. Reload to try again.",
}));
vi.mock("@/hooks/useAttestations", () => ({
  useCastAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
  useRevokeAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
}));
vi.mock("@/components/profile/SlotHoldersPicker", () => ({ SlotHoldersPicker: () => null }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));

const { ShareButton } = await import("@/components/common/ShareButton");
const { DetailHeader } = await import("@/components/detail/DetailLayout");
const { EntityWatchButton } = await import("@/components/entity/EntityWatchButton");
const { MessageValidatorButton } = await import("@/components/messages/MessageValidatorButton");
const { AttestationActionCluster } = await import("@/components/profile/AttestationActionCluster");

afterEach(cleanup);

const ALLOW = { allowed: true, unlock_hint: null, reason_code: null };
const deny = (unlock_hint: string, reason_code: string) => ({ allowed: false, unlock_hint, reason_code });

function mountHeader(permissions: Partial<Record<keyof CardPermissions, unknown>>, withCluster: boolean) {
  const card = { id: 77, name: "Anvil", card_kind: "validator", permissions } as unknown as Card;
  render(
    <DetailHeader
      avatar={null}
      kind="VALIDATOR"
      kindColor="x"
      name="Anvil"
      handle="anvil"
      share={<ShareButton path="/v/anvil" title="Anvil" ariaLabel="Share Anvil" />}
      actions={
        <>
          <EntityWatchButton card={card} />
          <MessageValidatorButton
            pageId={77}
            permissions={card.permissions}
            messaging={{ destination: withCluster ? "operator" : "queue" } as CardMessaging}
          />
          {withCluster && (
            <AttestationActionCluster
              targetKind="validator_card"
              targetId={77}
              canVouch={card.permissions.can_vouch}
              canStandBehind={card.permissions.can_stand_behind}
              canReport={card.permissions.can_report}
            />
          )}
        </>
      }
    />,
  );
  const row = document.querySelector("[data-header-actions]") as HTMLElement;
  return { row, buttons: [...row.querySelectorAll<HTMLElement>(".bcc-btn")] };
}

const CASES: [string, Partial<Record<keyof CardPermissions, unknown>>, boolean, string[]][] = [
  [
    "signed out, unclaimed",
    {
      can_watch: deny("Sign in to watch.", "auth_required"),
      can_message: deny("Sign in to send a message.", "auth_required"),
    },
    false,
    ["SHARE", "Watch", "Message Validator"],
  ],
  [
    "signed in, everything allowed",
    { can_watch: ALLOW, can_message: ALLOW, can_vouch: ALLOW, can_stand_behind: ALLOW, can_report: ALLOW },
    true,
    ["SHARE", "Watch", "Message Operator", "VOUCH", "BACK", "REPORT"],
  ],
  [
    "signed in, everything locked",
    {
      can_watch: deny("You can't watch your own page.", "own_card"),
      can_message: deny("Turn messages on in Settings.", "sender_chat_disabled"),
      can_vouch: deny("Reach level 2 to vouch.", "level"),
      can_stand_behind: deny("Reach Trusted to back.", "tier"),
      can_report: deny("Reach level 2 to report.", "level"),
    },
    true,
    ["SHARE", "Watch", "Message Operator", "VOUCH", "BACK", "REPORT"],
  ],
];

describe.each(CASES)("the header's row of buttons: %s", (_state, permissions, withCluster, labels) => {
  it("is one set: the same size and lettering on every button", () => {
    const { buttons } = mountHeader(permissions, withCluster);
    expect(buttons.map((b) => b.textContent?.trim().toUpperCase())).toEqual(labels.map((l) => l.toUpperCase()));
    for (const button of buttons) {
      const classes = button.className.split(" ");
      expect(classes, button.textContent ?? "").toEqual(expect.arrayContaining(BUTTON_SIZE.split(" ")));
      // Exactly one height, one lettering and one padding; no margin, no
      // text size and no corner of its own.
      for (const kind of [/^min-h-/, /^tracking-/, /^px-/]) {
        expect(classes.filter((c) => kind.test(c)), button.textContent ?? "").toHaveLength(1);
      }
      expect(classes.filter((c) => /^(m[tbylrx]?-|text-\[\d|rounded|w-full|self-|bcc-btn-sm)/.test(c))).toEqual([]);
    }
  });

  it("no button shares a column with its note", () => {
    const { row, buttons } = mountHeader(permissions, withCluster);
    for (const button of buttons) {
      // Up to the row: nothing but Share's own anchor and the cluster's
      // `contents` group, which draws no box.
      for (let el = button.parentElement as HTMLElement; el !== row; el = el.parentElement as HTMLElement) {
        const isContents = el.classList.contains("contents");
        expect(isContents || el.querySelector("p") === null).toBe(true);
      }
    }
    // Only a `<p>` is moved under the row, so every note must be one.
    const loose = [...row.querySelectorAll("span, div")].filter(
      (el) => el.closest(".bcc-btn, p") === null && el.textContent !== "" && el.querySelector(".bcc-btn") === null,
    );
    expect(loose).toEqual([]);
  });

  it("every note belongs to a button", () => {
    const { row, buttons } = mountHeader(permissions, withCluster);
    const described = new Set(buttons.map((b) => b.getAttribute("aria-describedby")));
    for (const note of row.querySelectorAll("p")) {
      expect(described.has(note.id), note.textContent ?? "").toBe(true);
    }
  });
});

it("at most one primary button in the row", () => {
  const { row } = mountHeader(CASES[1]![1], true);
  expect(row.querySelectorAll(".bcc-btn-primary").length).toBeLessThanOrEqual(1);
  expect(screen.getByRole("button", { name: "Share Anvil" })).toBeInTheDocument();
});
