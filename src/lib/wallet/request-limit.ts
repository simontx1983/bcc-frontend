/**
 * How long we wait for a wallet. Some wallets leave a request open when
 * their window is dismissed instead of refusing it, so the promise never
 * settles and the button that asked would wait until a reload.
 *
 * The shared connect and sign functions (lib/wallet/dispatch) use this, so
 * every screen has the limit. A caller that got the error has moved on: what
 * the wallet answers later is never awaited, so nothing follows from it.
 */

const WALLET_TIMEOUT_MS = 90_000;

export const WALLET_TIMEOUT_COPY = "Your wallet didn't respond. Check its window, then try again.";

export class WalletTimeoutError extends Error {
  override readonly name = "WalletTimeoutError";
  constructor() {
    super(WALLET_TIMEOUT_COPY);
  }
}

/**
 * Run a wallet call for at most 90 seconds. `ended` aborts when the time is
 * up; a call that asks the wallet more than once checks it before asking
 * again, so a late yes to the first question opens no second one.
 */
export function withWalletTimeout<T>(call: (ended: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new WalletTimeoutError());
    }, WALLET_TIMEOUT_MS);
  });
  return Promise.race([call(controller.signal), timeout]).finally(() => clearTimeout(timer));
}
