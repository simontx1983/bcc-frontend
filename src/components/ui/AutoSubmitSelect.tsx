"use client";

/**
 * A <select> inside a GET <form> that submits the form as soon as the
 * choice changes, so a filter applies without an APPLY press (vibe audit
 * #9). Without JavaScript the form still works through its own submit
 * button, which the caller keeps inside <noscript>.
 *
 * `requestSubmit()` is Safari 16+, and Next.js supports Safari 12+. Where
 * it's missing, `submit()` sends the same GET form. It skips the submit
 * event and validation, which these filter forms don't use. Without the
 * fallback the filter couldn't be applied there at all: APPLY is hidden
 * while JavaScript is on.
 *
 * The select is uncontrolled (`defaultValue`), and React doesn't apply a
 * changed `defaultValue` to a <select> that's already mounted. Inside
 * next/form the page isn't remounted when the URL changes, so after browser
 * Back, or a CLEAR link, the select kept showing a value the URL no longer
 * had, and picking that value again fired no `change`. An effect writes the
 * new `defaultValue` to the DOM value. It doesn't re-key the select: a
 * remount would drop keyboard focus.
 */

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

export function AutoSubmitSelect({ onChange, defaultValue, ...props }: ComponentPropsWithoutRef<"select">) {
  const ref = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el === null || (typeof defaultValue !== "string" && typeof defaultValue !== "number")) return;
    const next = String(defaultValue);
    if (el.value !== next) el.value = next;
  }, [defaultValue]);

  return (
    <select
      {...props}
      ref={ref}
      defaultValue={defaultValue}
      onChange={(e) => {
        onChange?.(e);
        const form = e.currentTarget.form;
        if (form === null) return;
        if (typeof form.requestSubmit === "function") form.requestSubmit();
        else form.submit();
      }}
    />
  );
}
