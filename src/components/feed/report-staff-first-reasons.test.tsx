/**
 * The three reasons staff look at first stand on top in both report windows,
 * with the same words, and are sent under the server's names. They need no
 * text. The reasons below them stay as they were.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const sent = vi.hoisted(() => ({
  content: vi.fn(),
  member: vi.fn(),
  onSuccess: null as ((data: { status: "created" | "existing" }) => void) | null,
}));
vi.mock("@/hooks/useReportContent", () => ({
  useReportContent: (o: { onSuccess: typeof sent.onSuccess }) => {
    sent.onSuccess = o.onSuccess;
    return { mutate: sent.content, isPending: false };
  },
}));
vi.mock("@/hooks/useReportUser", () => ({
  useReportUser: (o: { onSuccess: typeof sent.onSuccess }) => {
    sent.onSuccess = o.onSuccess;
    return { mutate: sent.member, isPending: false };
  },
}));

import { ReportModal } from "@/components/feed/ReportButton";
import { ReportMemberModal } from "@/components/profile/ReportMemberModal";

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  sent.content.mockReset();
  sent.member.mockReset();
});
afterEach(cleanup);

const THREE = [
  ["child_abuse", "Child abuse materialDon't copy or share it. Our team is told at once."],
  ["intimate_picture", "Intimate picturePosted without the person's consent."],
  ["under_18", "May be under 18Members have to be 18 or older."],
] as const;

const WINDOWS = [
  [
    "a post",
    () => <ReportModal targetKind="feed_item" targetId={501} onClose={() => {}} />,
    sent.content,
    (code: string) => ({ target_kind: "feed_item", target_id: 501, reason_code: code }),
    ["spam", "harassment", "hate", "violence", "misinformation", "other"],
  ],
  [
    "an announcement",
    () => <ReportModal targetKind="announcement" targetId={31} subjectLabel="announcement" onClose={() => {}} />,
    sent.content,
    (code: string) => ({ target_kind: "announcement", target_id: 31, reason_code: code }),
    ["spam", "harassment", "hate", "violence", "misinformation", "other"],
  ],
  [
    "a member",
    () => <ReportMemberModal reportedUserId={7} onClose={() => {}} />,
    sent.member,
    (code: string) => ({ reported_user_id: 7, reason_key: code }),
    ["spam", "harassment", "fraud", "misinformation", "inappropriate", "impersonation", "other"],
  ],
] as const;

describe.each(WINDOWS)("reporting %s", (_what, modal, mutate, body, rest) => {
  const radios = () => screen.getAllByRole("radio") as HTMLInputElement[];

  it("the three stand first, the others follow unchanged, and none is chosen beforehand", () => {
    render(modal());
    expect(radios().map((r) => r.value)).toEqual([...THREE.map(([code]) => code), ...rest]);
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(radios().slice(0, 3).map((r) => r.closest("label")?.textContent)).toEqual(THREE.map(([, words]) => words));
  });

  it.each(THREE)("%s goes out under that name, without a text", (code) => {
    render(modal());
    fireEvent.click(radios().find((r) => r.value === code)!);
    fireEvent.click(screen.getByRole("button", { name: "SUBMIT REPORT" }));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith(body(code));
    act(() => sent.onSuccess!({ status: "created" }));
    expect(screen.getByRole("button", { name: "CLOSE" })).toHaveAccessibleDescription("Thank you. REPORT SUBMITTED");
  });
});
