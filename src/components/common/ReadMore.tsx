"use client";

/**
 * ReadMore — folds a part of a text away behind "Read more" / "Show less".
 *
 * The folded part is in the page all the time, so search engines read it.
 * Without JavaScript nothing is folded and there is no button. The button
 * keeps the focus, and closing leaves it at the same height on the screen:
 * what stood above it goes away, and the page would jump otherwise.
 */

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";

export function ReadMore({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const foldedId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const closing = useRef<number | null>(null);

  // Before the browser paints, so the button is never seen anywhere else.
  useLayoutEffect(() => {
    const before = closing.current;
    const element = button.current;
    closing.current = null;
    if (before === null || element === null) return;
    // The center column scrolls on a computer, the window on a phone. The one
    // that doesn't scroll stays where it is.
    for (const box of [document.getElementById("main"), window]) {
      box?.scrollBy({ top: element.getBoundingClientRect().top - before, behavior: "instant" });
    }
  }, [open]);

  return (
    <>
      <div id={foldedId} className={open ? undefined : "hidden [@media(scripting:none)]:block"}>
        {children}
      </div>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={foldedId}
        onClick={() => {
          if (open) closing.current = button.current?.getBoundingClientRect().top ?? null;
          setOpen(!open);
        }}
        className={`${HIT_AREA_44} mt-4 block text-[15px] text-bcc-text underline underline-offset-4 [@media(scripting:none)]:hidden`}
      >
        {open ? "Show less" : "Read more"}
      </button>
    </>
  );
}
