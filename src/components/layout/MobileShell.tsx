"use client";

import { useRef, useSyncExternalStore } from "react";
import { MobileNav } from "@/components/layout/nav/MobileNav";
import { MainOffcanvas } from "@/components/layout/offcanvas/MainOffcanvas";
import { getOffcanvasOpen, setOffcanvasOpen, subscribeOffcanvasOpen } from "@/lib/offcanvas-store";

export function MobileShell() {
  const offcanvasOpen = useSyncExternalStore(subscribeOffcanvasOpen, getOffcanvasOpen, () => false);
  // The Menu button, so the menu can hand focus back to it on close.
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <MobileNav
        onMenuOpen={() => setOffcanvasOpen(true)}
        menuOpen={offcanvasOpen}
        menuButtonRef={menuButtonRef}
      />
      <MainOffcanvas
        open={offcanvasOpen}
        onClose={() => setOffcanvasOpen(false)}
        anchorRef={menuButtonRef}
      />
    </>
  );
}