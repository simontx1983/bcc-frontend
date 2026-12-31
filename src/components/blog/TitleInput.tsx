"use client";

/**
 * TitleInput — single-line title field for the blog composer.
 *
 * Required by the V1 composer. Cap is `BLOG_TITLE_MAX_LENGTH` (120
 * chars). Renders the char counter in mono-spaced style matching the
 * other field counters in the composer.
 */

import { counterToneClass } from "@/lib/counter-tone";
import { BLOG_TITLE_MAX_LENGTH } from "@/lib/api/types";
import { enterSendsNothing } from "@/lib/dom/enter-sends-nothing";

export interface TitleInputProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}

export function TitleInput({ value, onChange, disabled = false }: TitleInputProps) {
  const len = value.length;
  const tone = counterToneClass(len, BLOG_TITLE_MAX_LENGTH, BLOG_TITLE_MAX_LENGTH - 20);

  return (
    <label className="flex flex-col gap-1">
      <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
        TITLE <span className="text-bcc-text-safety">*</span>
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={enterSendsNothing}
        placeholder="What's it about?"
        maxLength={BLOG_TITLE_MAX_LENGTH + 20}
        disabled={disabled}
        className="bcc-stencil w-full rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-2xl text-bcc-text placeholder:text-bcc-text-placeholder placeholder:font-serif placeholder:text-base focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent focus:outline-none disabled:opacity-60"
      />
      <span className={`bcc-mono self-end text-[10px] ${tone}`}>
        {len} / {BLOG_TITLE_MAX_LENGTH}
      </span>
    </label>
  );
}