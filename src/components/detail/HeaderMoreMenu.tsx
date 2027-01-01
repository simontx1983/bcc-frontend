"use client";

/**
 * HeaderMoreMenu — the dots beside the name in a detail header (DetailHeader's
 * `nameAction`) and the page's actions that aren't among its visible buttons
 * (project owner, 2026-12-26).
 *
 * The keyboard and focus rules are `useMenuButton`'s, shared with the post's
 * dots (PostOverflowMenu) and ActionMenu. What this one adds:
 *
 *   - an item can carry a second line: what it does, or, on a locked one, the
 *     server's reason. A locked item stays reachable with the arrow keys and
 *     does nothing (§N7: shown with its reason, readable by touch too), so it
 *     isn't reported to the hook as disabled;
 *   - an item can be a link, with a link's own new-tab press;
 *   - `share` opens the device's share sheet, or, without one, turns this
 *     same menu into the places a link can go.
 *
 * Choosing an item closes the menu first and gives the focus back to the
 * dots; a window the action opens returns it there again. So anything an
 * action has to say must be rendered by the caller, OUTSIDE this menu: a line
 * or a window in here would go with it.
 */

import type { Route } from "next";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useState, type KeyboardEvent } from "react";

import { useCopyConfirm } from "@/hooks/useCopyConfirm";
import { useMenuButton } from "@/hooks/useMenuButton";
import { pageShareUrl, SHARE_INTENTS, sharePageNatively } from "@/lib/share-page";

export interface HeaderMenuItem {
  /** Stable within one menu; used as the React key. */
  id: string;
  label: string;
  /** When the visible word doesn't say whom it acts on. Starts with it. */
  ariaLabel?: string | undefined;
  /** What it does or, locked, why it can't be used. */
  line?: string | null | undefined;
  locked?: boolean | undefined;
  /** Its request is on its way: a press does nothing. */
  busy?: boolean | undefined;
  onSelect?: (() => void) | undefined;
  /** A page to go to, in place of `onSelect`. */
  href?: string | undefined;
  external?: boolean | undefined;
  /** This item stays in view after a press ("Copied!"). */
  keepsMenuOpen?: boolean | undefined;
}

interface HeaderMoreMenuProps {
  /** The items, in groups; a line is drawn between two groups. */
  groups: ReadonlyArray<ReadonlyArray<HeaderMenuItem>>;
  /**
   * The page SHARE hands out. SHARE is the last item of the first group; left
   * out where there is nothing to hand out (a conversation).
   */
  share?: { path: string; title: string; ariaLabel: string } | undefined;
}

const MENU_LABEL = "More actions";
/** The least room the menu keeps to the screen's edges. */
const EDGE = 16;

/**
 * How far the menu's left edge sits from the dots' left edge: under the dots'
 * right edge, or, where a short name or a small phone leaves no room to the
 * left, against the screen's left edge. It is never wider than the screen
 * less EDGE on both sides (`max-w`), so from there it can't leave on the right.
 */
export function menuOffset(dots: { left: number; right: number }, menuWidth: number): number {
  return Math.max(EDGE, dots.right - menuWidth) - dots.left;
}

const ITEM =
  "flex min-h-[44px] w-full flex-col justify-center rounded-lg px-3 py-2 text-left " +
  "hover:bg-[var(--bcc-surface-active)] focus-visible:outline-offset-[-2px] aria-disabled:cursor-not-allowed";

export function HeaderMoreMenu({ groups, share }: HeaderMoreMenuProps) {
  const [sharing, setSharing] = useState(false);
  const { copied, copy } = useCopyConfirm();

  const shareItem: HeaderMenuItem | null = share === undefined ? null : {
    id: "share",
    label: "SHARE",
    ariaLabel: share.ariaLabel,
    keepsMenuOpen: true,
    onSelect: () => {
      if (sharePageNatively(share.path, share.title)) menu.close(true);
      else setSharing(true);
    },
  };
  const shown: ReadonlyArray<ReadonlyArray<HeaderMenuItem>> = sharing && share !== undefined
    ? [
        [
          {
            id: "copy",
            label: copied ? "Copied!" : "Copy link",
            keepsMenuOpen: true,
            onSelect: () => void copy(pageShareUrl(share.path)),
          },
          ...SHARE_INTENTS.map((intent) => ({
            id: intent.label,
            label: intent.label,
            href: intent.build(pageShareUrl(share.path)),
            external: true,
          })),
        ],
      ]
    : [[...(groups[0] ?? []), ...(shareItem !== null ? [shareItem] : [])], ...groups.slice(1)].filter((group) => group.length > 0);

  const menu = useMenuButton({ itemCount: shown.reduce((n, group) => n + group.length, 0) });
  const { open, menuRef, triggerRef, hover } = menu;

  // The next opening starts with the actions again.
  useEffect(() => {
    if (!open) setSharing(false);
  }, [open]);

  // The pressed SHARE is gone: the first place takes the focus.
  useEffect(() => {
    if (!sharing) return;
    hover(0);
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    // `hover` is new on every render; only the switch matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharing]);

  // Until it has been measured the menu hangs from the dots' right edge. From
  // their left edge it would stick out on the right for a moment, and the
  // focus, which comes at once, would scroll the page sideways after it.
  const [left, setLeft] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!open) {
      setLeft(null);
      return;
    }
    const place = () => {
      if (triggerRef.current === null || menuRef.current === null) return;
      setLeft(menuOffset(triggerRef.current.getBoundingClientRect(), menuRef.current.offsetWidth));
    };
    place();
    // A phone turned with the menu open.
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, menuRef, triggerRef]);

  // On a phone the bottom bar covers the lowest part of the page: bring the
  // whole menu above it (its `scroll-mb`).
  useEffect(() => {
    if (open) menuRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [open, sharing, menuRef]);

  let index = -1;
  return (
    <span className="relative inline-flex shrink-0">
      <button
        type="button"
        ref={triggerRef}
        aria-label={MENU_LABEL}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menu.menuId : undefined}
        onClick={menu.toggle}
        onKeyDown={menu.onTriggerKeyDown}
        className="inline-flex h-11 w-11 items-center justify-center rounded-bcc-md border border-solid border-bcc-border-strong text-bcc-text hover:border-bcc-text hover:shadow-[inset_0_0_0_1px_var(--bcc-text)]"
      >
        <MoreHorizontal size={18} strokeWidth={2} aria-hidden />
      </button>
      {open && (
        <div
          id={menu.menuId}
          ref={menuRef}
          role="menu"
          aria-label={sharing && share !== undefined ? share.ariaLabel : MENU_LABEL}
          onKeyDown={menu.onMenuKeyDown}
          className="bcc-panel absolute top-full z-30 mt-1 w-[292px] max-w-[calc(100vw-2rem)] scroll-mb-28 p-1 shadow-lg"
          style={left === null ? { right: 0 } : { left }}
        >
          {shown.map((group, g) => (
            <Fragment key={group[0]?.id ?? g}>
              {g > 0 && <div role="separator" className="mx-2 my-1 border-t border-bcc-border" />}
              {group.map((item) => {
                index += 1;
                return <MenuRow key={item.id} item={item} index={index} menu={menu} />;
              })}
            </Fragment>
          ))}
        </div>
      )}
    </span>
  );
}

function MenuRow({
  item,
  index,
  menu,
}: {
  item: HeaderMenuItem;
  index: number;
  menu: ReturnType<typeof useMenuButton>;
}) {
  const inert = item.locked === true || item.busy === true;
  const hasLine = item.line !== undefined && item.line !== null && item.line !== "";
  const labelId = `${menu.menuId}-${item.id}`;
  const lineId = `${labelId}-line`;
  const shared = {
    ref: menu.itemRef(index),
    role: "menuitem",
    tabIndex: index === menu.activeIndex ? 0 : -1,
    // The name is the label; the second line describes it.
    ...(item.ariaLabel !== undefined ? { "aria-label": item.ariaLabel } : { "aria-labelledby": labelId }),
    ...(hasLine ? { "aria-describedby": lineId } : {}),
    onMouseEnter: () => menu.hover(index),
    className: ITEM,
  };
  const content = (
    <>
      <span
        id={labelId}
        className={`bcc-mono text-[12px] tracking-[0.14em] ${inert ? "text-bcc-text-secondary" : "text-bcc-text"}`}
      >
        {item.label}
      </span>
      {hasLine && (
        <span id={lineId} className="bcc-mono mt-0.5 text-[11px] leading-snug tracking-[0.04em] text-bcc-text-secondary">
          {item.line}
        </span>
      )}
    </>
  );

  if (item.href !== undefined && !inert) {
    const link = {
      ...shared,
      // A place outside opens in a new tab, so this page stays and the focus
      // goes back to the dots; a page of ours takes the focus with it.
      onClick: () => menu.close(item.external === true),
      // A link answers Enter by itself; a menu's item answers Space too.
      onKeyDown: (e: KeyboardEvent<HTMLAnchorElement>) => {
        if (e.key !== " " || e.repeat) return;
        e.preventDefault();
        e.currentTarget.click();
      },
    };
    return item.external === true ? (
      <a {...link} href={item.href} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    ) : (
      <Link {...link} href={item.href as Route}>
        {content}
      </Link>
    );
  }

  return (
    <button
      {...shared}
      type="button"
      // aria-disabled, not `disabled`: the reason has to be reachable.
      aria-disabled={inert || undefined}
      onClick={() => {
        if (inert || item.onSelect === undefined) return;
        if (item.keepsMenuOpen === true) item.onSelect();
        else menu.closeThen(item.onSelect, { returnFocus: true });
      }}
    >
      {content}
    </button>
  );
}
