"use client";

/**
 * PostAudienceMenu — "Who can see this" under a community's post box: the
 * choice on one line, its sentence under it, and the other choices in a menu.
 *
 * A choice that can't be picked stays in the menu, dimmed, with its own
 * reason in place of its sentence. The reason also stands under the line, so
 * a member reads it without opening the menu. The keys and focus are
 * `useMenuButton`'s, as in every other menu; a locked choice can be reached
 * with them, so a screen reader hears the reason too, but does nothing.
 *
 * The caller owns the choices, their words and the reasons.
 */

import { useEffect, useId } from "react";

import { useMenuButton } from "@/hooks/useMenuButton";

export interface PostAudienceOption<K extends string> {
  key: K;
  label: string;
  /** Who will see the post. */
  description: string;
  /** Why it can't be picked here; null when it can. */
  lockedReason: string | null;
}

export interface PostAudienceMenuProps<K extends string> {
  options: readonly PostAudienceOption<K>[];
  value: K;
  onChange: (key: K) => void;
  /** While the post is being sent. */
  disabled: boolean;
}

export function PostAudienceMenu<K extends string>({
  options,
  value,
  onChange,
  disabled,
}: PostAudienceMenuProps<K>) {
  const id = useId();
  const menu = useMenuButton({ itemCount: options.length, disabled });
  const { open, menuRef } = menu;
  const current = options.find((option) => option.key === value);
  const reasons = [...new Set(options.flatMap((o) => (o.lockedReason === null ? [] : [o.lockedReason])))];

  // The post box is often low on the screen; show the whole menu.
  useEffect(() => {
    if (open) menuRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [open, menuRef]);

  return (
    <div>
      <div className="relative flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span id={`${id}-label`} className="bcc-mono whitespace-nowrap text-[11px] text-bcc-text-secondary">
          Who can see this
        </span>
        <button
          type="button"
          ref={menu.triggerRef}
          id={`${id}-button`}
          disabled={disabled}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menu.menuId : undefined}
          aria-labelledby={`${id}-label ${id}-button`}
          aria-describedby={`${id}-who`}
          onClick={menu.toggle}
          onKeyDown={menu.onTriggerKeyDown}
          className={`bcc-mono inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-bcc-md border bg-bcc-surface px-3.5 text-[13px] font-semibold text-bcc-text transition hover:bg-bcc-surface-hover disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
            open ? "border-bcc-accent" : "border-bcc-border-strong"
          }`}
        >
          {current?.label}
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden
            className={open ? "rotate-180" : undefined}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        {open && (
          <div
            id={menu.menuId}
            ref={menuRef}
            role="menu"
            aria-labelledby={`${id}-label`}
            onKeyDown={menu.onMenuKeyDown}
            // The bottom margin keeps it clear of the phone's bottom bar.
            className="absolute left-0 top-full z-30 mt-1 w-full max-w-[360px] scroll-mb-24 rounded-bcc-md border border-bcc-border-strong bg-bcc-surface-raised p-1 shadow-lg"
          >
            {options.map((option, i) => {
              const picked = option.key === value;
              const locked = option.lockedReason !== null;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={picked}
                  aria-disabled={locked}
                  aria-describedby={`${id}-${option.key}`}
                  aria-label={option.label}
                  ref={menu.itemRef(i)}
                  tabIndex={i === menu.activeIndex ? 0 : -1}
                  onClick={() => {
                    if (!locked) menu.closeThen(() => onChange(option.key), { returnFocus: true });
                  }}
                  onMouseEnter={() => menu.hover(i)}
                  className={`flex w-full gap-2.5 rounded-bcc-md p-2.5 text-left transition motion-reduce:transition-none focus-visible:outline-offset-[-2px] ${
                    picked ? "bg-bcc-accent-subtle" : "hover:bg-bcc-surface-hover focus:bg-bcc-surface-hover"
                  } ${locked ? "cursor-not-allowed" : ""}`}
                >
                  <span aria-hidden className="w-4 shrink-0 font-bold text-bcc-accent-text">
                    {picked ? "✓" : ""}
                  </span>
                  <span>
                    <span
                      className={`bcc-mono block text-[13px] font-semibold ${locked ? "text-bcc-text opacity-50" : "text-bcc-text"}`}
                    >
                      {option.label}
                    </span>
                    <span
                      id={`${id}-${option.key}`}
                      className="mt-0.5 block font-serif text-[13px] text-bcc-text-secondary"
                    >
                      {option.lockedReason ?? option.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div id={`${id}-who`} className="mt-1.5 flex flex-col gap-1 font-serif text-[13px] text-bcc-text-secondary">
        <p>{current?.description}</p>
        {reasons.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
      </div>
    </div>
  );
}
