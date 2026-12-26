import { readTouchOnly } from "@/hooks/useTouchOnly";

/**
 * Something that was open beside a text field has closed, and the pressed
 * button is gone with it: the member types on. On a phone the field would open
 * the keyboard by itself, so there `opener` gets the focus, unless the member
 * is still in the field.
 */
export function backToField(field: HTMLElement | null, opener: HTMLElement | null): void {
  const target = readTouchOnly() && document.activeElement !== field ? opener : field;
  target?.focus();
}
