"use client";

/**
 * Error boundary for every route inside the app shell. The shell's layout
 * wraps this boundary, so nav, search and sidebars stay mounted. More
 * specific boundaries (`u/[handle]/error.tsx`) still win for their routes.
 */

import { RouteError } from "@/components/errors/RouteError";

export default function AppRouteError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError {...props} />;
}
