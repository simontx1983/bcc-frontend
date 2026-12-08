import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { useIsMobile } from "./useIsMobile";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("preserves the mobile cutoff, matches hydration, and removes its subscription", () => {
  let mobile = true;
  let update: (() => void) | undefined;
  const remove = vi.fn();
  const media = vi.fn(() => ({
    get matches() { return mobile; },
    addEventListener: (_event: string, listener: () => void) => { update = listener; },
    removeEventListener: remove,
  }));
  vi.stubGlobal("matchMedia", media);
  function Probe() { return <span>{String(useIsMobile())}</span>; }
  expect(renderToString(<Probe />)).toContain("false");
  const view = renderHook(() => useIsMobile());
  expect(media).toHaveBeenCalledWith("(max-width: 599px)");
  expect(view.result.current).toBe(true);
  act(() => { mobile = false; update?.(); });
  expect(view.result.current).toBe(false);
  view.unmount();
  expect(remove).toHaveBeenCalledWith("change", update);
});
