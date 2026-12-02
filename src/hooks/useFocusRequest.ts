"use client";

/**
 * Move focus to an element by id once React has rendered it (UI audit B-09).
 *
 * After a failed submit the auth forms show an error that isn't in the DOM
 * yet when the handler runs, and their submit button was disabled while the
 * request ran, so the browser had already moved focus to <body>. Calling
 * `focusAfterRender(id)` in the handler focuses the element once the
 * render that shows it has committed: the first field the error is about,
 * or the error message itself (which carries tabIndex={-1}).
 *
 * Each call stores a new object, so React renders and the effect runs
 * again even when the target is the same as last time: the next failure
 * focuses it again.
 */

import { useCallback, useEffect, useState } from "react";

export function useFocusRequest(): (id: string) => void {
  const [request, setRequest] = useState<{ id: string } | null>(null);

  useEffect(() => {
    if (request === null) return;
    document.getElementById(request.id)?.focus();
  }, [request]);

  return useCallback((id: string) => {
    setRequest({ id });
  }, []);
}
