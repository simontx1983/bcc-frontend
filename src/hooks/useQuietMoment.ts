"use client";

/**
 * For something that opens by itself: is this a moment where it takes nothing
 * away? Not while the member is in a text field or elsewhere in a form (on
 * its POST button, say), and not while another window, a menu or a
 * celebration is on screen.
 *
 * Asks from the moment `waiting` is true, and stays true from the first quiet
 * moment on: what is open by then is the caller's own window. When `waiting`
 * ends it starts over, for the next one.
 */

import { useLayoutEffect, useState } from "react";

import { isTypingTarget } from "@/hooks/useKeyboardShortcuts";

const LOOK_AGAIN_MS = 500;

/** The phone menu stays on the page while it is closed, with `aria-hidden`. */
const OPEN_WINDOW = '[role="dialog"]:not([aria-hidden="true"]), [role="menu"], .bcc-celebration-toast';

function isQuiet(): boolean {
  const at = document.activeElement;
  return !isTypingTarget(at) && at?.closest("form") == null && document.querySelector(OPEN_WINDOW) === null;
}

export function useQuietMoment(waiting: boolean): boolean {
  const [quiet, setQuiet] = useState(false);
  useLayoutEffect(() => {
    if (!waiting) setQuiet(false);
    if (!waiting || quiet) return undefined;
    const look = () => {
      if (isQuiet()) setQuiet(true);
    };
    look();
    const timer = window.setInterval(look, LOOK_AGAIN_MS);
    return () => window.clearInterval(timer);
  }, [waiting, quiet]);
  return quiet;
}
