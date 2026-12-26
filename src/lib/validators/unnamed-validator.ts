/**
 * The server's name for a validator without one: "Unnamed validator" and its
 * short address (contract §3.2, "The name a validator is shown under").
 * Where there is one line for a name, the address goes first: it is the only
 * part that tells two of them apart.
 */

export const UNNAMED_VALIDATOR = "Unnamed validator";

/** The short address behind the words, or null for every other name. */
export function unnamedValidatorAddress(name: string): string | null {
  return /^Unnamed validator ([0-9A-Za-z]{4,10}\.{3}[0-9A-Za-z]{4})$/u.exec(name)?.[1] ?? null;
}
