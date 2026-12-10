import { FloorIntro } from "@/components/landing/FloorIntro";
import { StructuredData } from "@/components/seo/StructuredData";
import { appOrigin } from "@/lib/app-origin";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { buildSiteGraph } from "@/lib/seo/site-jsonld";

/**
 * /welcome — the guest landing page (Direction A "LEDGER"). Anon `/`
 * middleware-rewrites here so the URL bar stays "/" for guests; authed
 * "/" renders the (app) feed instead. Also reachable directly at
 * `/welcome` (the handover's documented fallback if the rewrite ever
 * needs replacing with a redirect).
 *
 * Canonical "/": the address guests and link previews see. With share tags,
 * so a pasted link to the site shows a title, a line and the branded card
 * (vibe audit #3).
 */
export const metadata = staticPageMetadata({
  title: "Blue Collar Crypto — Reputation you can't buy",
  description:
    "On-chain reputation, earned in public. No paid placement, no sponsored grades, no bought checkmarks — the only currency on the floor is the work you actually did.",
  path: "/",
  absoluteTitle: true,
});

export default function WelcomePage() {
  return (
    <>
      <StructuredData graph={buildSiteGraph(appOrigin())} />
      <FloorIntro />
    </>
  );
}
