"use client";

/**
 * useMoveToArticle — the way from the post composer to the article editor on
 * the member's own profile, for both places that offer it: the Post / Article
 * switch and "Turn it into an article" on a post over the limit.
 *
 * What was written goes along: the text, and the photo as the cover (a GIF
 * can't go; the editor says so). An empty post only opens the editor. An
 * article draft that is already there is never replaced: the text goes to its
 * end, and the member is asked first.
 *
 * The records are written BEFORE navigating, so the editor's restore can't
 * run ahead of them. An editor that is already open under the composer takes
 * them in where it stands.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import { AddToDraftDialog } from "@/components/composer/AddToDraftDialog";
import { useViewerScope } from "@/hooks/useViewerScope";
import { uploadBlogCoverImage } from "@/lib/api/blog-endpoints";
import type { BlogCoverImageUploadResponse } from "@/lib/api/types";
import { ANON_SCOPE } from "@/lib/auth/viewer-scope";
import { blogUrl } from "@/lib/blog/blog-url";
import {
  hasArticleDraft,
  openEditorTakesHandoff,
  writeLongFormHandoff,
  type LongFormHandoffNotice,
} from "@/lib/blog/long-form-handoff";

export interface MoveToArticleOptions {
  /** The post text as plain prose (mentions rendered as `@handle`). */
  getText: () => string;
  /** The first attached photo, if any. Becomes the cover. */
  photo?: File | null | undefined;
  /** A GIF is attached. GIFs can't become a cover. */
  hasGif?: boolean | undefined;
  /** Server-resolved viewer handle, when the host has one. */
  viewerHandle?: string | undefined;
  /** Clears and closes the post (text, photo, GIF, alt text). */
  onMoved: () => void;
}

export interface MoveToArticle {
  /** The viewer is known, so there is an editor to go to. */
  ready: boolean;
  /** The photo is on its way. The host locks the post: what is typed now wouldn't go along. */
  moving: boolean;
  start: () => void;
  /** The post was thrown away: whatever is still on its way goes nowhere. */
  cancel: () => void;
  /** The question about an existing draft, or what went wrong. The host renders it once. */
  messages: ReactNode;
}

export function useMoveToArticle({
  getText,
  photo = null,
  hasGif = false,
  viewerHandle,
  onMoved,
}: MoveToArticleOptions): MoveToArticle {
  const router = useRouter();
  const { data: session } = useSession();
  const scope = useViewerScope();
  const [moving, setMoving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State updates land a render late; the ref stops a fast double-click
  // starting a second upload before `moving` disables the button.
  const movingRef = useRef(false);
  // Counts up on cancel, so an upload that comes back late knows it's too late.
  const runRef = useRef(0);

  const handle =
    viewerHandle !== undefined && viewerHandle !== "" ? viewerHandle : (session?.user?.handle ?? "");
  const ready = scope !== null && scope !== ANON_SCOPE && handle !== "";

  const cancel = () => {
    runRef.current += 1;
    movingRef.current = false;
    setMoving(false);
    setAsking(false);
    setError(null);
  };
  // Closing the New Post window takes the composer away, and with it the move.
  useEffect(() => () => void (runRef.current += 1), []);

  const arrive = () => {
    movingRef.current = false;
    setMoving(false);
    onMoved();
    if (!openEditorTakesHandoff()) router.push(blogUrl(handle, { create: true }));
  };

  const move = async (): Promise<void> => {
    if (movingRef.current || !ready) return;
    movingRef.current = true;
    setMoving(true);
    setError(null);
    const run = runRef.current;

    let cover: BlogCoverImageUploadResponse | null = null;
    let notice: LongFormHandoffNotice = "none";
    if (photo !== null) {
      try {
        cover = await uploadBlogCoverImage(photo);
      } catch {
        notice = "photo_failed";
      }
      if (run !== runRef.current) return;
    } else if (hasGif) {
      notice = "gif_dropped";
    }

    if (!writeLongFormHandoff(scope, getText(), { cover, notice })) {
      setError("Couldn't move this post. Your text is still here.");
      movingRef.current = false;
      setMoving(false);
      return;
    }
    arrive();
  };

  const start = () => {
    if (movingRef.current || !ready) return;
    const hasText = getText().trim() !== "";
    if (!hasText && photo === null && !hasGif) {
      // Nothing to take along: the editor, with its draft as it was left. The
      // record only makes the page open at the editor, so it may fail.
      writeLongFormHandoff(scope, "", { cover: null, notice: "none" });
      arrive();
      return;
    }
    if (hasText && hasArticleDraft(scope)) {
      setAsking(true);
      return;
    }
    void move();
  };

  return {
    ready,
    moving,
    start,
    cancel,
    messages: (
      <>
        {error !== null && (
          <p role="alert" className="bcc-mono px-2 text-[11px] text-bcc-text-error">
            {error}
          </p>
        )}
        {asking && (
          <AddToDraftDialog
            onAdd={() => {
              setAsking(false);
              void move();
            }}
            onKeep={() => setAsking(false)}
          />
        )}
      </>
    ),
  };
}
