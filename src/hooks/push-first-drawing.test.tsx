/**
 * The server can't know whether the browser supports push. The first drawing
 * in the browser must therefore equal the server's, or React throws the whole
 * page away and draws it again; right after, the switch shows the real state.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, waitFor } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const browser = vi.hoisted(() => ({ supported: false, subscribed: false }));
vi.mock("@/lib/push/register", () => ({
  isPushSupported: () => browser.supported,
  getCurrentBrowserSubscription: async () => (browser.subscribed ? ({} as PushSubscription) : null),
  registerBrowserPush: vi.fn(),
  subscriptionToPayload: vi.fn(),
  unregisterBrowserPush: vi.fn(),
}));

const { usePushSubscription } = await import("@/hooks/usePushSubscription");

const drawn: string[] = [];
function Switch() {
  const { isSupported, isReady, browserSubscribed } = usePushSubscription();
  const text = !isSupported ? "not supported" : !isReady ? "checking" : browserSubscribed ? "on" : "off";
  drawn.push(text);
  return <p>{text}</p>;
}
const page = () => (
  <QueryClientProvider client={new QueryClient()}>
    <Switch />
  </QueryClientProvider>
);

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

async function openPage(inBrowser: { supported: boolean; subscribed: boolean }) {
  Object.assign(browser, { supported: false, subscribed: false });
  const box = document.createElement("div");
  document.body.append(box);
  box.innerHTML = renderToString(page());
  expect(box.textContent).toBe("not supported");

  Object.assign(browser, inBrowser);
  drawn.length = 0;
  const redrawn = vi.fn();
  await act(async () => {
    root = hydrateRoot(box, page(), { onRecoverableError: redrawn });
  });
  return { box, redrawn };
}

describe("the push switch, first drawing", () => {
  it("equals the server's, then shows a device that is subscribed as on", async () => {
    const { box, redrawn } = await openPage({ supported: true, subscribed: true });
    await waitFor(() => expect(box.textContent).toBe("on"));
    expect(redrawn).not.toHaveBeenCalled();
    // Never "off" on the way: the check had not run yet.
    expect([...new Set(drawn)]).toEqual(["not supported", "checking", "on"]);
  });

  it("shows a device without a subscription as off", async () => {
    const { box, redrawn } = await openPage({ supported: true, subscribed: false });
    await waitFor(() => expect(box.textContent).toBe("off"));
    expect(redrawn).not.toHaveBeenCalled();
  });

  it("stays at not supported in a browser without push", async () => {
    const { box, redrawn } = await openPage({ supported: false, subscribed: false });
    expect(box.textContent).toBe("not supported");
    expect(redrawn).not.toHaveBeenCalled();
  });
});
