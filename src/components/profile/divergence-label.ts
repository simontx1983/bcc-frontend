/**
 * The words for the server's five-state `divergence_state`. One table for
 * every surface that prints it (the reputation panel's headline, the entity
 * cards' back): presentation only, a label table and not a derivation.
 */
import type { DivergenceState } from "@/lib/api/types";

export const DIVERGENCE_LABEL: Record<DivergenceState, string> = {
  untested: "Untested",
  well_regarded: "Well Regarded",
  poorly_regarded: "Poorly Regarded",
  polarizing: "Polarizing",
  disputed: "Disputed",
};
