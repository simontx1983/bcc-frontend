"use client";

/**
 * Error boundary for the detail routes (post permalinks). The detail
 * layout wraps this boundary, so its shell stays mounted.
 */

import { RouteError } from "@/components/errors/RouteError";

export default function DetailRouteError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError {...props} />;
}
