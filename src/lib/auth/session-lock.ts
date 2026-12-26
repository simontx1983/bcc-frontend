/**
 * session-lock: one writer of the sign-in cookie at a time, in the whole
 * browser.
 *
 * A renewal, a changed password, a re-read of the member's standing and a
 * sign-out all write the same cookie. Two at once, in one tab or in two,
 * could leave it with the older token, or bring a session back that has
 * just been signed out. Whoever writes on purpose therefore takes this
 * lock first.
 *
 * The browser's Web Locks reach across tabs, and a lock goes when its page
 * does. In a browser without them the lock holds within this tab only.
 *
 * Not reentrant: code that already holds it must not ask for it again.
 */

const LOCK_NAME = "bcc-session-write";

let heldHere = false;
let queue: (() => void)[] = [];

/** The lock, as the function that gives it back; null after `waitMs`. */
export function acquireSessionLock(waitMs: number): Promise<(() => void) | null> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (locks === undefined) return acquireInThisTab(waitMs);
  return new Promise((resolve) => {
    locks
      .request(
        LOCK_NAME,
        { signal: AbortSignal.timeout(waitMs) },
        () =>
          new Promise<void>((release) => {
            resolve(() => release());
          }),
      )
      // Waited too long, or the browser refused. After a grant this no
      // longer changes anything.
      .catch(() => resolve(null));
  });
}

function acquireInThisTab(waitMs: number): Promise<(() => void) | null> {
  const releaseOnce = (): (() => void) => {
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const next = queue.shift();
      if (next === undefined) heldHere = false;
      else next();
    };
  };
  if (!heldHere) {
    heldHere = true;
    return Promise.resolve(releaseOnce());
  }
  return new Promise((resolve) => {
    const take = (): void => {
      clearTimeout(timer);
      resolve(releaseOnce());
    };
    const timer = setTimeout(() => {
      queue = queue.filter((waiting) => waiting !== take);
      resolve(null);
    }, waitMs);
    queue.push(take);
  });
}

/** Run `work` under the lock. `held` is false when it could not be had in time. */
export async function withSessionLock<T>(
  waitMs: number,
  work: (held: boolean) => Promise<T>,
): Promise<T> {
  const release = await acquireSessionLock(waitMs);
  try {
    return await work(release !== null);
  } finally {
    release?.();
  }
}

/** Test seam. */
export function __resetSessionLockForTests(): void {
  heldHere = false;
  queue = [];
}
