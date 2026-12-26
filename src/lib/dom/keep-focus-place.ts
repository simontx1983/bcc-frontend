/**
 * A browser takes the focus off a control that gets disabled, for example
 * "Save" while it saves, and doesn't give it back. A screen reader is then
 * nowhere, and in Safari the next Tab starts at the top of the page.
 *
 * So a control that lost the focus this way gets it back when it is enabled
 * again. `keepFocus` is that rule. An open window uses it for its panel
 * (ui/Dialog), `keepFocusPlace` for the page.
 */

interface KeepFocusOptions {
  /** Which control may have been left without the focus. */
  covers: (el: Element) => boolean;
  /** `at` has the focus, or was just given it: is `target` still the one that lost it? */
  stillLost: (at: Element, target: Element) => boolean;
  /** Gives `target` the focus. False: it doesn't, and the control stays the one that lost it. */
  give: (target: HTMLElement) => boolean;
  /**
   * Watch all of this, and give it the focus when the control is gone. Left
   * out, only the control that has the focus is watched, and nothing is
   * given when it is gone.
   */
  within?: HTMLElement;
  /** How long to wait first, so that whatever moves the focus itself goes first. */
  waitMs: { enabled: number; gone: number };
}

interface FocusKeeper {
  /** The control that lost the focus and is still disabled, or gone. */
  lost: () => Element | null;
  /** `el` should have the focus. When it is disabled, it has lost it. */
  lose: (el: Element) => void;
  forget: () => void;
  stop: () => void;
}

export function keepFocus({ covers, stillLost, give, within, waitMs }: KeepFocusOptions): FocusKeeper {
  let lost: Element | null = null;
  let waiting: ReturnType<typeof setTimeout> | undefined;

  const forget = () => {
    lost = null;
    clearTimeout(waiting);
  };
  const giveTo = (target: HTMLElement) => {
    const at = document.activeElement;
    const was = lost;
    // Before the focus moves: what moves it by itself must not count.
    forget();
    if (at !== null && stillLost(at, target) && !give(target)) lost = was;
  };
  const soon = (target: HTMLElement, ms: number) => {
    if (ms === 0) giveTo(target);
    else waiting = setTimeout(() => giveTo(target), ms);
  };

  const observer = new MutationObserver(() => {
    const active = document.activeElement;
    // Here the browser hasn't taken the focus away yet. Where it has
    // (Chrome 145, for one), `taken` saw it go.
    if (active !== null) note(active);
    if (lost === null) return;
    clearTimeout(waiting);
    if (within !== undefined && !within.contains(lost)) soon(within, waitMs.gone);
    else if (!lost.matches(":disabled")) soon(lost as HTMLElement, waitMs.enabled);
  });
  if (within !== undefined) {
    observer.observe(within, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
  }
  /** Only this control and the groups that can disable it. */
  const watch = (el: Element) => {
    if (within !== undefined) return;
    observer.disconnect();
    for (let at: Element | null = el; at !== null; at = at.parentElement?.closest("fieldset") ?? null) {
      observer.observe(at, { attributes: true, attributeFilter: ["disabled"] });
    }
  };

  const note = (el: Element) => {
    if (!el.matches(":disabled") || !covers(el)) return;
    forget();
    lost = el;
  };
  const taken = (e: FocusEvent) => note(e.target as Element);
  const movedOn = (e: FocusEvent) => {
    const to = e.target as Element;
    if (lost !== null) {
      if (stillLost(to, lost)) return;
      forget();
    }
    watch(to);
  };
  document.addEventListener("focusout", taken);
  document.addEventListener("focusin", movedOn);
  if (document.activeElement !== null) watch(document.activeElement);

  return {
    lost: () => lost,
    lose: (el) => {
      note(el);
      if (lost === el) watch(el);
    },
    forget,
    stop: () => {
      observer.disconnect();
      forget();
      document.removeEventListener("focusout", taken);
      document.removeEventListener("focusin", movedOn);
    },
  };
}

// ── The page ─────────────────────────────────────────────────────────

/** After this long the member is reading something else: only their place is kept. */
const GIVE_BACK_WITHIN_MS = 10_000;

/** A phone opens its keyboard for these. */
const TEXT_FIELD =
  "textarea,input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file],[type=range],[type=color],[type=image])";

const opensPhoneKeyboard = (el: Element) =>
  el.matches(TEXT_FIELD) && window.matchMedia?.("(pointer: coarse)").matches === true;

let page: FocusKeeper | null = null;

/**
 * For whoever hands the focus back to `el`, such as a window that closes:
 * when `el` is disabled at that moment, its place is kept.
 */
export function keepPlaceOf(el: Element): void {
  page?.lose(el);
}

/**
 * The rule for the page, outside open windows. While the control stays
 * disabled, or is gone, Tab goes on from where it was.
 *
 * Only a last resort: a form that moves the focus itself goes first, and a
 * member who has gone elsewhere, or who uses a mouse or a finger, is left
 * alone. It never scrolls. Returns what ends it.
 */
export function keepFocusPlace(): () => void {
  const body = document.body;
  let byPointer = false;
  let since = 0;
  /** The elements around the lost control, the nearest first: where it was, once it is gone. */
  let around: Element[] = [];
  let given: HTMLElement | null = null;
  let helper: HTMLElement | null = null;

  const keeper = keepFocus({
    covers: (el) => {
      if (byPointer || el.closest('[aria-modal="true"]') !== null) return false;
      since = Date.now();
      around = [];
      for (let up = el.parentElement; up !== null && up !== body; up = up.parentElement) around.push(up);
      return true;
    },
    stillLost: (at) => at === body || at === helper,
    give: (target) => {
      if (Date.now() - since > GIVE_BACK_WITHIN_MS || opensPhoneKeyboard(target)) return false;
      target.focus({ preventScroll: true });
      given = target;
      return true;
    },
    waitMs: { enabled: 100, gone: 0 },
  });

  const pressed = (e: KeyboardEvent) => {
    byPointer = false;
    // A held Enter presses again and again: with the focus back on the
    // button, each would send once more. A held Space presses on letting go.
    if (e.repeat && given !== null && e.target === given && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    if (e.key !== "Tab" || document.activeElement !== body) return;
    const lost = keeper.lost();
    if (lost === null) return;
    // A browser goes on from what has the focus. So something has it there
    // for the moment of this press, and the browser finds the next control.
    const place = document.createElement("span");
    place.tabIndex = -1;
    if (lost.isConnected) lost.before(place);
    else around.find((up) => up.isConnected)?.prepend(place);
    if (!place.isConnected) return;
    helper = place;
    place.focus({ preventScroll: true });
    setTimeout(() => {
      place.remove();
      helper = null;
      // One press uses the place up, also where nothing comes after it: the
      // next Tab would start here again, and the member couldn't leave.
      keeper.forget();
    }, 0);
  };
  const released = () => {
    given = null;
  };
  const pointed = () => {
    byPointer = true;
    keeper.forget();
  };
  // A screen reader presses a button without a key or a pointer: a bare click.
  const clicked = (e: MouseEvent) => {
    if (e.detail === 0) byPointer = false;
  };

  page = keeper;
  document.addEventListener("keydown", pressed, true);
  document.addEventListener("keyup", released, true);
  document.addEventListener("pointerdown", pointed, true);
  document.addEventListener("click", clicked, true);
  return () => {
    keeper.stop();
    if (page === keeper) page = null;
    document.removeEventListener("keydown", pressed, true);
    document.removeEventListener("keyup", released, true);
    document.removeEventListener("pointerdown", pointed, true);
    document.removeEventListener("click", clicked, true);
  };
}
