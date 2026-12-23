import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const preference = vi.hoisted(() => ({ reduced: false }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => preference.reduced }));
import { LandingEmbers } from "./LandingEmbers";

let intersection: ((visible: boolean) => void) | undefined;
let hidden = false;
let nextFrame = 1;
const frames = new Map<number, FrameRequestCallback>();
const draw = vi.fn();
const disconnected = vi.fn();

beforeEach(() => {
  preference.reduced = false;
  hidden = false;
  frames.clear();
  nextFrame = 1;
  draw.mockClear();
  disconnected.mockClear();
  vi.stubGlobal("matchMedia", () => ({ matches: preference.reduced }));
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    clearRect: draw, fill: vi.fn(), beginPath: vi.fn(), arc: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) {
      intersection = (visible) => callback([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    observe() {}
    disconnect() { disconnected(); }
  });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = nextFrame++;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("pauses outside the hero and in hidden documents, resumes once, and cleans up", () => {
  const view = render(<section><LandingEmbers /></section>);
  expect(frames.size).toBe(0);
  act(() => intersection?.(true));
  expect(frames.size).toBe(1);
  const first = frames.entries().next().value;
  if (first === undefined) throw new Error("No scheduled frame");
  frames.delete(first[0]);
  first[1](0);
  expect(draw).toHaveBeenCalledTimes(1);
  expect(frames.size).toBe(1);
  act(() => intersection?.(false));
  expect(frames.size).toBe(0);
  act(() => intersection?.(true));
  expect(frames.size).toBe(1);
  act(() => { hidden = true; document.dispatchEvent(new Event("visibilitychange")); });
  expect(frames.size).toBe(0);
  act(() => { hidden = false; document.dispatchEvent(new Event("visibilitychange")); });
  expect(frames.size).toBe(1);
  view.unmount();
  expect(frames.size).toBe(0);
  expect(disconnected).toHaveBeenCalledTimes(1);
});

it("does not create a canvas context for reduced motion", () => {
  preference.reduced = true;
  render(<section><LandingEmbers /></section>);
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
  expect(frames.size).toBe(0);
});

it("reads the theme token on theme changes instead of on every animation frame", async () => {
  const readStyle = vi.spyOn(window, "getComputedStyle");
  render(<section><LandingEmbers /></section>);
  expect(readStyle).toHaveBeenCalledTimes(1);
  intersection?.(true);
  for (let i = 0; i < 3; i++) {
    const frame = frames.entries().next().value;
    if (frame === undefined) throw new Error("No scheduled frame");
    frames.delete(frame[0]);
    frame[1](i);
  }
  expect(readStyle).toHaveBeenCalledTimes(1);
  await act(async () => { document.documentElement.setAttribute("data-theme", "light"); });
  expect(readStyle).toHaveBeenCalledTimes(2);
});
