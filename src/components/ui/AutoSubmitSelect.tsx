"use client";

/**
 * A <select> inside a GET <form> that submits the form as soon as the
 * choice changes, so a filter applies without an APPLY press (vibe audit
 * #9). Without JavaScript the form still works through its own submit
 * button, which the caller keeps inside <noscript>.
 */

import type { ComponentProps } from "react";

export function AutoSubmitSelect({ onChange, ...props }: ComponentProps<"select">) {
  return (
    <select
      {...props}
      onChange={(e) => {
        onChange?.(e);
        e.currentTarget.form?.requestSubmit();
      }}
    />
  );
}
