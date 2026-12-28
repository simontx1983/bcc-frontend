import { vi } from "vitest";

/**
 * A browser that blocks all site data: reading `window.localStorage` or
 * `window.sessionStorage` itself throws, before any method is called.
 * `vi.restoreAllMocks()` undoes it.
 */
export function blockSiteData(): void {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    vi.spyOn(window, name, "get").mockImplementation(() => {
      throw new DOMException("Access is denied for this document.", "SecurityError");
    });
  }
}
