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
 */

import type { ComponentProps } from "react";

export function AutoSubmitSelect({ onChange, ...props }: ComponentProps<"select">) {
  return (
    <select
      {...props}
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
