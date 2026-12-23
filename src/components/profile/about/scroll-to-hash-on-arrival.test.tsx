/** The jump to a #fragment has to come after the shell puts its column back at the top. */

import { cleanup, render, waitFor } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ScrollToHashOnArrival } from "@/components/profile/about/ScrollToHashOnArrival";

const steps: string[] = [];

beforeEach(() => {
  steps.length = 0;
  window.location.hash = "#editor";
  Element.prototype.scrollIntoView = vi.fn(() => steps.push("jump"));
});
afterEach(() => {
  cleanup();
  window.location.hash = "";
});

/** Stands in for useScrollRestoration: the top, one frame after mount. */
function Shell({ children }: { children: React.ReactNode }) {
  useLayoutEffect(() => {
    window.requestAnimationFrame(() => steps.push("top"));
  }, []);
  return <div>{children}</div>;
}

it("jumps after the shell's write to the top, for a target already there", async () => {
  render(
    <Shell>
      <p id="editor">Editor</p>
      <ScrollToHashOnArrival />
    </Shell>,
  );
  await waitFor(() => expect(steps).toEqual(["top", "jump"]));
});

it("jumps to a target that appears later", async () => {
  render(
    <Shell>
      <ScrollToHashOnArrival />
    </Shell>,
  );
  const late = document.createElement("p");
  late.id = "editor";
  document.body.appendChild(late);
  await waitFor(() => expect(steps).toContain("jump"));
  late.remove();
});
