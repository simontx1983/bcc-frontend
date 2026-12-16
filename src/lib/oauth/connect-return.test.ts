import { describe, expect, it, vi } from "vitest";

import { takeLinkArrival } from "@/lib/oauth/connect-return";

const TICKET = "0123456789abcdef".repeat(4);
const take = (path: string) => {
  const replace = vi.fn();
  const arrival = takeLinkArrival(new URL(path, "https://x.test"), replace);
  return { arrival, replace };
};

describe("takeLinkArrival", () => {
  it("reads a ready arrival with its ticket and removes everything from the address", () => {
    const { arrival, replace } = take(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    expect(arrival).toEqual({ kind: "ready", provider: "github", ticket: TICKET });
    expect(replace).toHaveBeenCalledWith("/connect/return");
  });

  it("reads X the same way", () => {
    expect(take(`/connect/return?x_link=ready#bcc_link=${TICKET}`).arrival).toEqual({
      kind: "ready",
      provider: "x",
      ticket: TICKET,
    });
  });

  it("a ready arrival without a ticket, or with a malformed one, has no ticket", () => {
    expect(take("/connect/return?github_link=ready").arrival).toEqual({
      kind: "ready",
      provider: "github",
      ticket: null,
    });
    const bad = take("/connect/return?github_link=ready#bcc_link=NOT-HEX");
    expect(bad.arrival).toEqual({ kind: "ready", provider: "github", ticket: null });
    expect(bad.replace).toHaveBeenCalledWith("/connect/return");
  });

  it("a ticket in the QUERY is never accepted", () => {
    const { arrival, replace } = take(`/connect/return?github_link=ready&bcc_link=${TICKET}`);
    expect(arrival).toEqual({ kind: "ready", provider: "github", ticket: null });
    expect(replace).toHaveBeenCalled();
  });

  it("reads a failure with a known reason, and falls back to a generic one for an unknown reason", () => {
    expect(take("/connect/return?x_link=error&reason=invalid_state").arrival).toEqual({
      kind: "failed",
      provider: "x",
      reason: "invalid_state",
    });
    expect(take("/connect/return?x_link=error&reason=<script>").arrival).toEqual({
      kind: "failed",
      provider: "x",
      reason: "error",
    });
  });

  it("reads only the legacy ERROR outcome; a legacy success is nothing to finish", () => {
    expect(take("/connect/return?github_verified=error").arrival).toEqual({
      kind: "legacy-error",
      provider: "github",
    });
    expect(take("/connect/return?x_verified=error").arrival).toEqual({ kind: "legacy-error", provider: "x" });
    for (const q of ["github_verified=success", "x_verified=success", "x_verified=anything"]) {
      expect(take(`/connect/return?${q}`).arrival).toEqual({ kind: "none" });
    }
  });

  it("a fragment with no query is still scrubbed from the address", () => {
    const { arrival, replace } = take(`/connect/return#bcc_link=${TICKET}`);
    expect(arrival).toEqual({ kind: "none" });
    expect(replace).toHaveBeenCalledWith("/connect/return");
  });

  it("no parameters: nothing to finish, and the address is left alone", () => {
    const { arrival, replace } = take("/connect/return");
    expect(arrival).toEqual({ kind: "none" });
    expect(replace).not.toHaveBeenCalled();
  });
});
