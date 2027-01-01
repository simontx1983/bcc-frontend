/**
 * A page refresh after a save survives a click on a tab.
 *
 * `next` here drops a running refresh when the address changes, as Next's
 * router does (app-router-instance.js, `dispatchAction`).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.hoisted(() => ({ running: false, asked: 0 }));
const refresh = () => { next.running = true; next.asked += 1; };
const router = { refresh };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { ProfilePageRefreshProvider, useKeptPageRefresh, useProfilePageRefresh } =
  await import("@/components/profile/profile-page-refresh");

function Editor() {
  const refreshPage = useProfilePageRefresh();
  return <button onClick={refreshPage}>saved</button>;
}
function Tabs({ profile }: { profile: { bio: string } }) {
  const [address, setAddress] = useState("?tab=profile");
  const keep = useKeptPageRefresh(profile, address);
  const go = (tab: string) => { next.running = false; setAddress(tab); };
  return (
    <ProfilePageRefreshProvider value={keep}>
      {address === "?tab=profile" && <Editor />}
      <button onClick={() => go("?tab=about")}>About</button>
      <button onClick={() => go("?tab=activity")}>Activity</button>
      <p>{profile.bio}</p>
    </ProfilePageRefreshProvider>
  );
}

let view: ReturnType<typeof render>;
const press = (name: string) => fireEvent.click(screen.getByText(name));
/** The server's answer reaches the page, if its refresh is still running. */
const arrive = (bio: string) => {
  if (!next.running) return;
  next.running = false;
  act(() => view.rerender(<Tabs profile={{ bio }} />));
};

beforeEach(() => {
  next.running = false;
  next.asked = 0;
  view = render(<Tabs profile={{ bio: "old" }} />);
});
afterEach(cleanup);

describe("reading the profile page again after a save", () => {
  it("without a click it is asked for once", () => {
    press("saved");
    arrive("new");
    expect(screen.getByText("new")).toBeInTheDocument();
    expect(next.asked).toBe(1);
  });

  it("a tab click before the answer: asked again, and it arrives", () => {
    press("saved");
    press("About");
    arrive("new");
    expect(screen.getByText("new")).toBeInTheDocument();
    expect(next.asked).toBe(2);
  });

  it("two clicks: still arrives", () => {
    press("saved");
    press("About");
    press("Activity");
    arrive("new");
    expect(screen.getByText("new")).toBeInTheDocument();
  });

  it("once it has arrived, clicks ask for nothing more", () => {
    press("saved");
    arrive("new");
    press("About");
    press("Activity");
    expect(next.asked).toBe(1);
  });

  it("clicks without a save ask for nothing", () => {
    press("About");
    press("Activity");
    expect(next.asked).toBe(0);
  });

  it("an editor outside the tabs refreshes the page as before", () => {
    cleanup();
    render(<Editor />);
    press("saved");
    expect(next.asked).toBe(1);
  });
});
