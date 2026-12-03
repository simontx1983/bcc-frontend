/**
 * Whether the opening logo animation (Preloader) plays on this load.
 *
 * Phillip, 2026-12-02 (UI audit A4): first visit only, once per browser
 * session; never for reduced-motion users; never on sign-in or sign-up.
 *
 * The overlay is server-rendered, so the decision has to happen BEFORE the
 * first paint or a skipped overlay would still flash until hydration. The
 * root layout inlines PRELOADER_GATE_SCRIPT just before the overlay. When the
 * animation is skipped, the script adds a <style id=PRELOADER_SKIP_STYLE_ID>
 * that hides the overlay, and the Preloader unmounts itself on seeing it.
 * Otherwise it marks this session as seen.
 *
 * "Session" is the browser's session storage, the same once-per-session flag
 * the fraud check uses (listed on /cookies): it lasts until the tab closes.
 * If session storage is unavailable the script does nothing and the
 * animation plays, as before.
 *
 * Plain module, no "use client": the server layout reads the script as a
 * string. A value exported from a client module would arrive on the server
 * as a client reference, not a string.
 *
 * Every value interpolated into the script goes through the shared
 * script-safe JSON encoder (`lib/script-safe-json.ts`), the same one the
 * profile JSON-LD uses, so no value can end the script element.
 */

import { toScriptSafeJson } from "@/lib/script-safe-json";

export const PRELOADER_SEEN_KEY = "bcc-preloader-seen";
export const PRELOADER_SKIP_STYLE_ID = "bcc-preloader-skip";
/** Routes the animation never plays on (and their sub-paths). */
export const PRELOADER_SKIP_PATHS: readonly string[] = ["/login", "/signup"];

/** Hides the overlay. Also the no-JavaScript fallback, inside <noscript>. */
export const PRELOADER_HIDE_CSS = ".bcc-preloader{display:none!important}";

/**
 * A page that must never show the animation (404, error) carries this
 * attribute on its root. preloader.css hides the overlay with
 * `body:has([data-bcc-no-preloader])` as soon as the page is parsed, and the
 * Preloader unmounts on seeing it (UI audit B-02).
 */
export const PRELOADER_OPT_OUT_ATTR = "data-bcc-no-preloader";

export const PRELOADER_GATE_SCRIPT = `(function(){try{var s=window.sessionStorage,p=location.pathname,paths=${toScriptSafeJson(
  PRELOADER_SKIP_PATHS,
)};var skip=s.getItem(${toScriptSafeJson(PRELOADER_SEEN_KEY)})==="1"||window.matchMedia("(prefers-reduced-motion: reduce)").matches||paths.some(function(x){return p===x||p.indexOf(x+"/")===0;});if(skip){var st=document.createElement("style");st.id=${toScriptSafeJson(
  PRELOADER_SKIP_STYLE_ID,
)};st.textContent=${toScriptSafeJson(PRELOADER_HIDE_CSS)};document.head.appendChild(st);}else{s.setItem(${toScriptSafeJson(
  PRELOADER_SEEN_KEY,
)},"1");}}catch(e){}})();`;
