/**
 * HallRunBy — the small line at the bottom of a chain Hall's About section:
 * who runs the Hall, and whose the logo is. The words are the project
 * owner's (2026-12-27).
 *
 * The second sentence and a logo's credit show only where our logo file does,
 * so they go with it. A topic Hall is about no network and gets no line.
 */

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { hallLogo } from "@/lib/communities/hall-logos";
import { hallChainName } from "@/lib/communities/hall-words";

/** Licences that ask for a credit where the picture is shown, by the Hall's address. */
const CREDITS: Readonly<Record<string, { source: Link; licence: Link }>> = {
  "ethereum-hall": {
    source: { text: "ethereum.org", href: "https://ethereum.org/assets/" },
    licence: { text: "CC BY 4.0", href: "https://creativecommons.org/licenses/by/4.0/" },
  },
};
interface Link {
  text: string;
  href: string;
}

export interface HallRunByProps {
  hall: { slug: string; name: string; chain: string | null };
  /** Whether our logo file is on this page (not a picture the server sent). */
  showsLogo: boolean;
  className?: string;
}

export function HallRunBy({ hall, showsLogo, className = "" }: HallRunByProps) {
  // A Hall with a logo is about a network even when the server hides its chain.
  const aboutNetwork = (hall.chain !== null && hall.chain !== "") || hallLogo(hall.slug) !== null;
  if (!aboutNetwork) return null;
  const credit = showsLogo ? CREDITS[hall.slug] : undefined;

  return (
    <div className={`font-serif text-sm leading-relaxed text-bcc-text-secondary ${className}`}>
      <p>
        Blue Collar Crypto runs this Hall, not {hallChainName(hall.name)}.
        {showsLogo && " The logo belongs to its owner."}
      </p>
      {credit !== undefined && (
        <p>
          Logo: <Credit {...credit.source} />, <Credit {...credit.licence} />, resized
        </p>
      )}
    </div>
  );
}

function Credit({ text, href }: Link) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${HIT_AREA_44} underline underline-offset-4 hover:text-bcc-text`}
    >
      {text}
    </a>
  );
}
