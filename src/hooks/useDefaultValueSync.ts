import { useEffect, type RefObject } from "react";

/**
 * Keeps an uncontrolled field (`defaultValue`) showing the value the page
 * now renders for it. Inside next/form the page isn't remounted when the
 * URL changes, and React doesn't apply a changed `defaultValue` to a field
 * that's already mounted, so after browser Back, a CLEAR link or a search
 * the field kept showing a value the URL no longer had.
 *
 * The fix writes the new `defaultValue` to the DOM value. Re-keying the
 * field (`key={value}`) would fix the stale value too, but it replaces the
 * element, and the keyboard focus on it falls to <body>.
 */
export function useDefaultValueSync(
  ref: RefObject<HTMLInputElement | HTMLSelectElement | null>,
  defaultValue: unknown,
): void {
  useEffect(() => {
    const el = ref.current;
    if (el === null || (typeof defaultValue !== "string" && typeof defaultValue !== "number")) return;
    const next = String(defaultValue);
    if (el.value !== next) el.value = next;
  }, [ref, defaultValue]);
}
