/** The theme on a browser that blocks site data, and on an ordinary one. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyTheme, getStoredAccent, getStoredTheme } from "@/lib/theme";
import { blockSiteData } from "@/test-support/blocked-storage";

const shown = () => [
  document.documentElement.getAttribute("data-theme"),
  document.documentElement.getAttribute("data-accent"),
];

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  applyTheme("dark", "primary"); // a save that works ends the fallback
  vi.unstubAllGlobals();
});

describe("site data blocked", () => {
  it("starts from the system's setting and the first accent", () => {
    blockSiteData();
    expect(getStoredTheme()).toBe("light");
    expect(getStoredAccent()).toBe("primary");
  });

  it("still changes the page, and keeps the choice until it is left", () => {
    blockSiteData();
    applyTheme("dark", "secondary");
    expect(shown()).toEqual(["dark", "secondary"]);
    expect(getStoredTheme()).toBe("dark");
    expect(getStoredAccent()).toBe("secondary");
  });
});

describe("an ordinary browser", () => {
  it("reads what it saved, also a change from another tab", () => {
    applyTheme("dark", "secondary");
    expect([getStoredTheme(), getStoredAccent()]).toEqual(["dark", "secondary"]);
    window.localStorage.setItem("bcc-theme", "light");
    expect(getStoredTheme()).toBe("light");
  });

  it("a save that fails keeps the choice; the next one that works is stored again", () => {
    applyTheme("light", "primary");
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    applyTheme("dark", "primary");
    expect(getStoredTheme()).toBe("dark");
    applyTheme("dark", "secondary");
    window.localStorage.setItem("bcc-theme", "light");
    expect(getStoredTheme()).toBe("light");
  });
});
