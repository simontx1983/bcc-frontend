/**
 * Copy for the validator team screens.
 *
 * §γ: copy is keyed on `err.code`, never the server's message.
 */

import type { ValidatorTeamRole } from "@/lib/api/types";

export const TEAM_ERROR_COPY = {
  forbidden: "You don't have access to this team.",
  notFound: "This page or team wasn't found.",
  notOnServer: "This isn't available on the server yet.",
} as const;

const ROLE_LABEL: Readonly<Record<ValidatorTeamRole, string>> = {
  administrator: "Administrator",
  representative: "Representative",
};

/** The role's label; a role this build doesn't know renders raw. */
export function roleLabel(role: string): string {
  return (ROLE_LABEL as Readonly<Record<string, string>>)[role] ?? role;
}
