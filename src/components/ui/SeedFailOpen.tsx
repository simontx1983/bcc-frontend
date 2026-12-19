"use client";

/**
 * SeedFailOpen — the error boundary around a widget that reads a server
 * seed with `use()`.
 *
 * A seed that REJECTS renders `fallback`: the same widget without the seed,
 * so the browser reads as it would with no seed at all (fail open). The
 * server's seed promises never reject (`withinDeadline`, `lib/api/anon-seed`),
 * but the browser's copy of one can: when the page's stream ends before the
 * seed arrives (the visitor stops the load, the connection drops), React
 * rejects every chunk still pending. Without this boundary the rejection
 * would reach the nearest error page and replace far more than the widget:
 * the whole profile for a profile tab (`u/[handle]/error.tsx`), and the
 * whole page for the right rail, which sits in the (app) layout outside
 * `(app)/error.tsx`.
 *
 * Put it OUTSIDE the widget's Suspense, so the fallback replaces both.
 *
 * Like any error boundary it catches every error below it. The fallback is
 * the same widget, so an error that is not the seed's is thrown again by
 * the fallback and goes on to the next boundary up, as it did before.
 */

import { Component, type ReactNode } from "react";

export class SeedFailOpen extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
