import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { getServerSession } from "next-auth";

import { Providers } from "./providers";
import { VercelAnalytics } from "@/components/analytics/VercelAnalytics";
import { Preloader } from "@/components/preloader/Preloader";
import { PRELOADER_GATE_SCRIPT, PRELOADER_HIDE_CSS } from "@/components/preloader/preloader-gate";
import { NavigationProgress } from "@/components/preloader/NavigationProgress";
import { authOptions } from "@/lib/auth";
import { appOrigin } from "@/lib/app-origin";
import { SITE_NAME, SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";
import { isIndexableEnvironment } from "@/lib/seo/indexing";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Self-hosted brand fonts. The Google font loader fetched these from Google
// at BUILD time, and that fetch failing intermittently failed Vercel
// builds ("Cannot read properties of null (reading '1')" in
// next/font/dist/google/loader.js). The files in ./fonts are the exact
// latin woff2 files Google served for the same families, weights and
// styles. They are variable fonts, so one file covers every weight below.
// Licences sit beside them: SIL OFL 1.1 (Big Shoulders Stencil, Fraunces,
// JetBrains Mono) and Apache 2.0 (Homemade Apple).

const stencil = localFont({
  src: [{ path: "./fonts/BigShouldersStencil-latin.woff2", weight: "400 900", style: "normal" }],
  variable: "--font-stencil",
  display: "swap",
});

const fraunces = localFont({
  src: [
    { path: "./fonts/Fraunces-latin.woff2", weight: "400 500", style: "normal" },
    { path: "./fonts/Fraunces-Italic-latin.woff2", weight: "400 500", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
  // A serif: size-adjust its fallback against Times New Roman, as the
  // Google loader did for serif families (the default is Arial).
  adjustFontFallback: "Times New Roman",
});

const mono = localFont({
  src: [{ path: "./fonts/JetBrainsMono-latin.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-mono",
  display: "swap",
});

const script = localFont({
  src: [{ path: "./fonts/HomemadeApple-latin.woff2", weight: "400", style: "normal" }],
  variable: "--font-script",
  display: "swap",
  // A rare display accent: never compete with the three interface faces.
  preload: false,
});

const SITE_DESCRIPTION = "The Floor — trust, identity, and reputation for crypto operators.";

export const metadata: Metadata = {
  metadataBase: new URL(appOrigin()),
  // Every page title ends in the site name through this template, so a
  // route names only its subject ("Members", "Alice (@alice)"). A page
  // that already spells the brand out (the landing's slogan, a post's
  // "Name on Blue Collar Crypto") opts out with `title: { absolute }`.
  // The template never reaches og:title / twitter:title: those carry the
  // bare subject, and og:site_name carries the brand.
  title: { default: SITE_NAME, template: SITE_TITLE_TEMPLATE },
  description: SITE_DESCRIPTION,
  // Share-preview defaults for a page that sets none of its own (vibe audit
  // #3): a pasted link shows a title, a line and the branded card from
  // src/app/opengraph-image.tsx instead of a bare URL. Fixed pages set their
  // own through staticPageMetadata; subject pages through their builders.
  openGraph: { title: SITE_NAME, description: SITE_DESCRIPTION, siteName: SITE_NAME, type: "website" },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION },
  // Site-wide de-indexing for every deployment that is not the real
  // production host: staging, previews, *.vercel.app project URLs, local,
  // and anything with a missing or unresolvable origin.
  //
  // This is the ONLY de-indexing signal in this scope — no X-Robots-Tag
  // header is added (that would need next.config.ts headers or a widened
  // auth middleware, both out of bounds). That is also why robots.ts leaves
  // non-production CRAWLABLE: a crawler blocked by robots.txt would never
  // fetch the page and never see this tag.
  //
  // Next merges metadata down the route tree, so a child route can override
  // this. The routes that do (/u/me, the owner-only edit page, /search,
  // the (auth) group, /communities/new, the NFT piece page, and the
  // profile heads for a member that may not be indexed) only ever tighten
  // it to noindex, never to index:true; profile-ssr-seo.test.ts checks.
  ...(isIndexableEnvironment()
    ? {}
    : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  // <meta name="theme-color"> content is parsed as a CSS <color> with no
  // element to resolve against, so var() never resolves and the browser
  // drops the tag — the app shipped no theme color at all. Must be the
  // literal value of --bcc-night, which is a fixed brand constant that
  // never flips with theme, so it cannot drift.
  // color-token-guard:allow — meta content can't resolve a CSS variable
  themeColor: "#0d1117",
  width: "device-width",
  initialScale: 1,
  // F-355: lets env(safe-area-inset-*) report real values, so the fixed
  // mobile bar can clear the iPhone home indicator. Without it the
  // insets are always 0.
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fontVars = [
    stencil.variable,
    fraunces.variable,
    mono.variable,
    script.variable,
  ].join(" ");

  // Server-resolved session, handed to SessionProvider as initial state
  // so useSession() resolves to "authenticated"/"unauthenticated" on the
  // very first client render — no "loading" flash for the header's
  // icon cluster / avatar on a normal page load.
  const session = await getServerSession(authOptions);

  return (
    <html
      lang="en"
      className={fontVars}
      data-theme="dark"
      data-accent="primary"
      // No background here: the browser then takes <body>'s for everything
      // around the page, such as the strip behind the window's scroll bar.
      // THEME_SCRIPT may have set another design before React looks.
      suppressHydrationWarning
    >
      {/* In the head, not the body: a script waits for the style sheets above
          it, and with a <body> there the browser may paint meanwhile. */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {/* Decides before the first paint whether the logo animation plays
            (first load of a session only; not for reduced motion; not on
            sign-in/sign-up), so a skipped overlay never flashes. It must
            stay directly before <Preloader />. */}
        <script dangerouslySetInnerHTML={{ __html: PRELOADER_GATE_SCRIPT }} />
        {/* Without JavaScript the overlay would still fade out by itself
            (preloader.css), but there is no gate to skip it, so a no-JS
            visitor would get the animation on every load. Hide it. */}
        <noscript dangerouslySetInnerHTML={{ __html: `<style>${PRELOADER_HIDE_CSS}</style>` }} />
        <Preloader />
        {/* First Tab stop on every page (UI audit B-07). Every shell renders
            exactly one <main id="main"> for it to land on. */}
        <a href="#main" className="bcc-skip-link">
          Skip to content
        </a>
        <NavigationProgress />
        <Providers session={session}>
          {children}
        </Providers>
        <VercelAnalytics />
      </body>
    </html>
  );
}
