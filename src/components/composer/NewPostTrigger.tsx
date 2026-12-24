"use client";

/**
 * NewPostTrigger — shared "+ New Post" button for LeftSidebar + the
 * mobile bottom-nav center button.
 *
 * Authenticated: opens the same v1.5 inline Composer card (already
 * expanded) inside the shared Dialog, in `bare` + `center` mode so the
 * Dialog doesn't double-wrap the composer's own bcc-panel and the card
 * is centered from `sm` up and at the top on a phone (not the bottom-sheet
 * idiom other Dialogs use). Glassy scrim, opaque composer panel — see Dialog's
 * existing bg-ink/70 + backdrop-blur-sm backdrop.
 *
 * Anonymous: redirects to /login with a callbackUrl back to the home
 * page's `?compose=1` deep link. Sign-in honors callbackUrl, so a
 * returning member lands back on the Floor with the composer already
 * expanded. Sign-up does NOT thread callbackUrl through (it hardcodes
 * verify-email -> onboarding -> "/") — so a brand-new member just sees
 * a plain Floor after onboarding, not a composer popping up right as
 * they arrive. That split is intentional, not an oversight.
 *
 * Only `viewerHandle` is available here (from the session) — no avatar
 * image, display name, or rank, same degraded-identity fallback the
 * inline composer already uses for bare-mount call sites (ActivityPanel).
 *
 * F-494: a successful post closes the Dialog, which unmounts the
 * composer's own "Posted" line. So this host shows a floating
 * "Posted — View post" notice (PostedNotice), right after the button in
 * the DOM: the Dialog returns focus to the button, and the next Tab
 * reaches the link (since F-514 the panel is portaled to the shared
 * BottomSlot, and PostedNotice bridges that Tab). It clears on its × (focus back to the button), on
 * the next open, or on a route change. No timeout: it holds a link.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";

import { Composer } from "@/components/composer/Composer";
import { PostedNotice, usePostedEvent } from "@/components/composer/PostedNotice";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";

interface NewPostTriggerProps {
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  title?: string;
  children: React.ReactNode;
}

export function NewPostTrigger({ className, style, ariaLabel, title, children }: NewPostTriggerProps) {
  const { data: session } = useSession();
  const viewerHandle = session?.user?.handle;
  const [open, setOpen] = useState(false);
  // H3: Esc and a backdrop tap close the Dialog without the composer's say,
  // which unmounted it and silently threw away a typed post or an attached
  // photo. The composer reports whether it holds a draft; with one, those
  // two paths ask first. The composer's own "Discard draft" (X) and a
  // successful post still close directly — both are explicit.
  const [hasDraft, setHasDraft] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const { posted, record: recordPost, clear: clearPosted } = usePostedEvent();
  const pathname = usePathname();
  // The notice belongs to the page it was posted from ("View post" itself
  // navigates away, which clears it too).
  useEffect(() => {
    clearPosted();
  }, [pathname, clearPosted]);

  const dismissPosted = useCallback(() => {
    clearPosted();
    triggerRef.current?.focus();
  }, [clearPosted]);

  const close = useCallback(() => {
    setOpen(false);
    setHasDraft(false);
    setConfirmingDiscard(false);
  }, []);

  const requestClose = useCallback(() => {
    if (hasDraft) {
      setConfirmingDiscard(true);
      return;
    }
    close();
  }, [hasDraft, close]);

  if (viewerHandle === undefined) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent("/?compose=1")}`}
        className={className}
        style={style}
        aria-label={ariaLabel}
        title={title}
        data-bcc-tour="composer.trigger"
      >
        {children}
      </Link>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          clearPosted();
          setOpen(true);
        }}
        className={className}
        style={style}
        aria-label={ariaLabel}
        title={title}
        data-bcc-tour="composer.trigger"
      >
        {children}
      </button>
      <PostedNotice posted={posted} variant="floating" onDismiss={dismissPosted} triggerRef={triggerRef} />
      {open && (
        // At the top on a phone: the keyboard takes the lower part of the
        // screen, and the box grows down towards it. Below the status bar.
        <Dialog
          title="Compose a post"
          onClose={requestClose}
          bare
          center
          panelClassName="max-w-2xl max-sm:mt-[env(safe-area-inset-top)]"
        >
          <Composer
            variant="inline"
            startExpanded
            hosted
            onClose={close}
            onPosted={recordPost}
            onDraftChange={setHasDraft}
            viewerHandle={viewerHandle}
          />
        </Dialog>
      )}
      {open && confirmingDiscard && (
        <ConfirmDialog
          title="Discard this post?"
          body="What you've written and any photo or GIF you attached will be lost."
          confirmLabel="DISCARD"
          cancelLabel="KEEP EDITING"
          pending={false}
          onConfirm={close}
          onCancel={() => setConfirmingDiscard(false)}
        />
      )}
    </>
  );
}
