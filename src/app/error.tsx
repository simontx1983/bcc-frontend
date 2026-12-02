"use client";

/**
 * Error boundary for everything below the root layout that the app-shell
 * boundaries don't cover: marketing, auth and legal pages, and errors
 * thrown by the group layouts themselves. There's no shell here, so the
 * page brings its own `<main>`. A failure in the root layout itself goes
 * to `global-error.tsx`.
 */

import { RouteError } from "@/components/errors/RouteError";

export default function RootRouteError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError {...props} standalone />;
}
