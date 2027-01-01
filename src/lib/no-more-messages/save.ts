/**
 * Hands a code from /no-more-messages to WordPress (POST
 * /bcc/v1/no-more-messages) and says whether it is really stored.
 *
 * Server only. WordPress accepts the request because it is signed with a key
 * made for this one purpose from BCC_OAUTH_BRIDGE_SECRET; the secret itself
 * signs nothing here (it opens sign-ins). Counterpart: bcc-trust
 * SiteRequestSignature.
 *
 * What travels: the code, and a fingerprint of the visitor's network, so
 * that WordPress can limit how often one network presses (it only ever sees
 * our own server's address). The address itself is not sent, kept or logged.
 */

import { createHmac } from "node:crypto";
import { isIPv4, isIPv6 } from "node:net";

import { clientEnv, serverEnv } from "@/lib/env";

const REQUEST_PURPOSE = "bcc:no-more-messages:request:v1";
const NETWORK_PURPOSE = "bcc:no-more-messages:network:v1";

const TIMEOUT_MS = 8_000;

const hmac = (key: string, text: string): string =>
  createHmac("sha256", key).update(text).digest("hex");

/** Exactly 12 characters, 0-9 and a-f. */
export function isCode(value: string): boolean {
  return /^[0-9a-f]{12}$/.test(value);
}

/**
 * The network an address belongs to: /24 for IPv4, /48 for IPv6, the same
 * sizes WordPress uses for its own limits. Null for anything else.
 */
export function networkOf(address: string): string | null {
  const v4 = address.replace(/^::ffff:(?=\d+\.)/i, "");
  if (isIPv4(v4)) return `${v4.split(".").slice(0, 3).join(".")}.0/24`;
  if (!isIPv6(address)) return null;

  const [head = "", tail] = address.split("::");
  const groups = (part: string): string[] =>
    part === "" ? [] : part.split(":").flatMap((g) => (g.includes(".") ? ["0", "0"] : [g]));
  const before = groups(head);
  const after = tail === undefined ? [] : groups(tail);
  const zeros = tail === undefined ? 0 : 8 - before.length - after.length;
  const all = [...before, ...Array<string>(Math.max(0, zeros)).fill("0"), ...after];

  return `${all
    .slice(0, 3)
    .map((g) => parseInt(g, 16).toString(16))
    .join(":")}::/48`;
}

/** Null when it is not set; env.ts throws then. */
function siteSecret(): string | null {
  try {
    return serverEnv.BCC_OAUTH_BRIDGE_SECRET;
  } catch {
    return null;
  }
}

/** Says in the server log why people see "That did not work.": no address, no code. */
function logNotSaved(why: string): void {
  // eslint-disable-next-line no-console -- the server log is where this is looked for
  console.error(`[no-more-messages] not saved, ${why}`);
}

/** True only when WordPress says that the code is stored. Never throws. */
export async function saveCode(code: string, visitorAddress: string | null): Promise<boolean> {
  const secret = siteSecret();
  if (secret === null) {
    logNotSaved("BCC_OAUTH_BRIDGE_SECRET is not set");
    return false;
  }

  try {
    const network = visitorAddress === null ? null : networkOf(visitorAddress);
    const body = JSON.stringify({
      code,
      network: network === null ? "" : hmac(hmac(secret, NETWORK_PURPOSE), network),
    });
    const timestamp = Math.floor(Date.now() / 1000).toString();

    const response = await fetch(`${clientEnv.BCC_API_URL}/wp-json/bcc/v1/no-more-messages`, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Bcc-Site-Timestamp": timestamp,
        "X-Bcc-Site-Signature": hmac(hmac(secret, REQUEST_PURPOSE), `${timestamp}\n${body}`),
      },
      body,
    });
    const answer = (await response.json()) as { data?: { saved?: unknown } } | null;
    if (response.status === 200 && answer?.data?.saved === true) return true;

    logNotSaved(`WordPress answered ${response.status}`);
  } catch (error) {
    logNotSaved(error instanceof Error ? error.name : "unknown error");
  }
  return false;
}
