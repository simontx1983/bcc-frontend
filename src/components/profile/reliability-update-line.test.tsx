/** How often the reliability page changes: bcc-trust recomputes it once a day. */
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { ReliabilityMirrorBody } from "@/components/profile/ReliabilityMirrorBody";
import type { MeReliabilityResponse } from "@/lib/api/types";

const reliability: MeReliabilityResponse = {
  operator_reliability: 0,
  reliability_standing: "newly_active",
  since_attestation_count: 0,
  stand_behind_allocation: { slots_total: 1, slots_used: 0, slots_recyclable_count: 0, next_slot_unlocks_at: null },
  track_record: {
    total_attestations: 0,
    outcomes: {
      targets_disputed_and_upheld: 0,
      targets_disputed_and_dismissed: 0,
      targets_received_further_attestations: 0,
      targets_clean_and_active: 0,
    },
  },
  trends: { reliability_30d_ago: 0, reliability_90d_ago: 0, direction: "steady" },
  divergence_state: "untested",
  explainer: { state: "untested", headline: "", body: "" },
};

it("says that the page updates every night; the rest of the paragraph stays", () => {
  render(<ReliabilityMirrorBody reliability={reliability} />);
  const line = screen.getByText(/^This page updates every night\. There is no real-time ticker/);
  expect(line).toHaveTextContent("Reliability is earned over months of observed behavior, not keystrokes.");
  expect(document.body).not.toHaveTextContent("updates weekly");
});
