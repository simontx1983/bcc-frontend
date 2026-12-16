/**
 * Whether a validator's uptime figure is shown anywhere.
 *
 * It is not. The figure the server stores is not reliable enough to show
 * yet, so every surface that rendered it (the card's front strip and the
 * On-chain tab's "Recent uptime" cell) leaves it out, whatever the chain.
 * The client holds no chain logic: it hides the figure for every chain.
 *
 * `OnchainSignals.uptime_30d` stays in `lib/api/types.ts` as the server
 * sends it, and every renderer still reads it behind this switch. To show it
 * again once the server's figure is fixed, set this to `true`: the cell, the
 * strip segment and the tests that pin the hidden state (they name this
 * constant) are the only places to touch.
 *
 * The type is `boolean`, not `false`, so the guarded branches stay
 * type-checked while the switch is off.
 */
export const SHOW_VALIDATOR_UPTIME: boolean = false;
