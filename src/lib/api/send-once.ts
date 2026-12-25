/**
 * send-once — a text that is sent again after a lost answer carries the same
 * mark as the first time, so the server can tell "sent again" from "written
 * again".
 *
 * Every press gets a random `send_id`. When no answer came, or a server
 * error, nobody knows whether the text was stored. Then the mark is kept, and
 * the same fields sent to the same address within ten minutes use it again. A
 * success ends it: the same words written once more are a new text. A refusal
 * neither keeps a mark nor drops one, because the try before it may have been
 * stored.
 *
 * A server that doesn't know `send_id` ignores it. Kept in memory only, and
 * emptied when another member is here.
 */

import { bccFetchAsClient, StaleViewerError } from "@/lib/api/client";
import { BccApiError } from "@/lib/api/types";
import { currentViewerEpoch, isStaleEpoch } from "@/lib/auth/session-boundary";

/** From the first press. The server keeps its answer at least as long. */
const KEPT_MS = 10 * 60 * 1000;

const kept = new Map<string, { sendId: string; firstPress: number }>();
/** The member the marks belong to; unknown until the first send. */
let keptEpoch: number | null = null;

/**
 * The server's refusal, or the API client's own: this try stored nothing. A
 * server error can come after the text was stored.
 */
export function isRefusal(err: unknown): boolean {
  return err instanceof StaleViewerError || (err instanceof BccApiError && err.status >= 400 && err.status < 500);
}

/** 32 hex characters; `crypto.randomUUID` is missing in some browsers. */
function newSendId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Two photos can share name, size and type; the server also compares what is
 * in them.
 */
function keyOf(path: string, body: object): string {
  const fields =
    body instanceof FormData
      ? Array.from(body.entries(), ([name, value]) => [
          name,
          typeof value === "string" ? value : [value.name, value.size, value.type],
        ])
      : body;
  return JSON.stringify([path, fields]);
}

function keptSends() {
  if (keptEpoch !== null && isStaleEpoch(keptEpoch)) kept.clear();
  keptEpoch = currentViewerEpoch();
  for (const [key, { firstPress }] of kept) {
    if (Date.now() - firstPress >= KEPT_MS) kept.delete(key);
  }
  return kept;
}

/** Sends (POST) a text the member typed. The body may hold no time stamp or random value. */
export async function sendOnce<T>(path: string, body: object): Promise<T> {
  const epoch = currentViewerEpoch();
  const key = keyOf(path, body);
  const send = keptSends().get(key) ?? { sendId: newSendId(), firstPress: Date.now() };
  if (body instanceof FormData) body.append("send_id", send.sendId);
  try {
    const answer = await bccFetchAsClient<T>(path, {
      method: "POST",
      body: body instanceof FormData ? body : { ...body, send_id: send.sendId },
      onlyAsShownMember: true,
    });
    kept.delete(key);
    return answer;
  } catch (err) {
    if (!isRefusal(err) && !isStaleEpoch(epoch)) kept.set(key, send);
    throw err;
  }
}

/** The text turned out to be stored: the same words are a new text from now on. */
export function endSend(path: string, body: object): void {
  kept.delete(keyOf(path, body));
}
