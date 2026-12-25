/**
 * For the tests of the dispute room: answers in the shape the server sends
 * them, and a render with a fresh query client, so that the real hooks run.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";

import {
  BccApiError,
  type Dispute,
  type DisputeCase,
  type DisputePage,
  type DisputeVoteViewer,
  type DisputeVoteViewerState,
  type PointsPermissionEntry,
} from "@/lib/api/types";

/** The server's own sentence: it must never reach the screen. */
export const RAW = "RAW SERVER TEXT";
const DAY = 86_400_000;
/** In the server's form, `days` from now. */
export const at = (days: number) => new Date(Date.now() + days * DAY).toISOString().replace(/\.\d+Z$/, "Z");

export const gate = (over: Partial<PointsPermissionEntry> = {}): PointsPermissionEntry => ({
  allowed: false, unlock_hint: RAW, reason_code: null, points: null, minimum: null, ...over,
});
export const MAY_VOTE = gate({ allowed: true, unlock_hint: null, points: 4.5, minimum: 4 });
export const TOO_FEW = gate({ reason_code: "points_required", points: 1.2, minimum: 4, vouch_min_days: 7 });

export const PAGE: DisputePage = { kind: "validator", title: "Harbor Node", url: "/v/harbor-node" };
export const MEMBER: DisputePage = { kind: "member", title: "A member's profile", url: "/u/sample-cole" };

export const theCase = (over: Partial<DisputeCase> = {}): DisputeCase => ({
  page: PAGE,
  reason: "This happened on another validator.",
  evidence_url: "https://example.org/uptime",
  filed_at: at(-5),
  downvote: { text: "Offline for two days." },
  ...over,
});

export function openVote(viewer: Partial<DisputeVoteViewer> = {}, text: DisputeCase | null = theCase()): DisputeVoteViewerState {
  return {
    dispute_id: 12,
    status: "open",
    opened_at: at(-5),
    binding_earliest_at: at(2),
    expires_at: at(85),
    viewer: {
      my_choice: null, my_effective_weight: null, can_change: false, can_withdraw: false,
      changes_left: 2, next_action_at: null, can_vote: MAY_VOTE, ...viewer,
    },
    case: text,
  };
}

/** Closed, with nothing but the end: what a member without a part in it gets. */
export function endedVote(
  over: Partial<DisputeVoteViewerState> = {},
  viewer: Partial<DisputeVoteViewer> = {},
): DisputeVoteViewerState {
  return {
    ...openVote({ changes_left: 0, can_vote: gate({ reason_code: "poll_closed" }), ...viewer }),
    status: "closed",
    closed_at: at(-1),
    awaiting_staff: false,
    ...over,
  };
}

export const filed = (over: Partial<Dispute> = {}): Dispute => ({
  id: 12, vote_id: 3, page_id: 40, page_title: "Atlas", voter_name: "voter", reporter_name: "reporter",
  reason: "The downvote cites the wrong epoch.", evidence_url: "", status: "reviewing",
  created_at: "2026-11-01 00:00:00", resolved_at: null, awaiting_staff: false, downvote_gone: false, ...over,
});

export const refusal = (code: string, status: number, data: unknown = null) =>
  new BccApiError(code, RAW, status, { error: { code, message: RAW, status, data } } as never);

export function show(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

/** jsdom has none, and the dialogs ask it about reduced motion. */
export function stubMatchMedia(): void {
  window.matchMedia = ((media: string) => ({
    matches: false, media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}
