import { BccApiError } from "@/lib/api/types";

/** The server's refusal by a limit, as the client throws it: with the time left (contract §1.4.4). */
export function rateLimited(retryAfterSeconds: number): BccApiError {
  return new BccApiError("bcc_rate_limited", "RAW SERVER DETAIL", 429, {
    error: {
      code: "bcc_rate_limited",
      message: "RAW SERVER DETAIL",
      status: 429,
      data: { status: 429, retry_after_seconds: retryAfterSeconds },
    },
    _meta: { version: "test" },
  });
}
