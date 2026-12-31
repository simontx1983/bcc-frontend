/**
 * The link that opens an announcement's own page with the writing box open.
 * Its own module: the page is a server component, and a constant exported
 * from a "use client" file reaches it as a reference, not as its value.
 */

export const EDIT_PARAM = "edit";

export function announcementEditHref(self: string): string {
  return `${self}?${EDIT_PARAM}=1`;
}
