/**
 * "Follow us": plain links to the official accounts, nothing loaded from
 * them. `FollowUs` is the block on the reading pages; `FollowUsRow` is the
 * small row in the public footer. No hooks, no state.
 */

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { LINK_CLASS, SUBHEADING_CLASS } from "@/components/long-page/frame";
import { SOCIAL_ACCOUNTS } from "@/lib/social-accounts";

const LABEL = "Follow us";

/** HIT_AREA_44 widens the tap area of a short name ("X"); the gap keeps two areas apart. */
function AccountLinks({ linkClass }: { linkClass: string }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5">
      {SOCIAL_ACCOUNTS.map(({ name, href }) => (
        <li key={name}>
          <a href={href} target="_blank" rel="noopener noreferrer" className={`${HIT_AREA_44} ${linkClass}`}>
            {name} <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function FollowUs() {
  return (
    <section className="mt-6" aria-labelledby="follow-us">
      <h2 id="follow-us" className={SUBHEADING_CLASS}>
        {LABEL}
      </h2>
      <AccountLinks linkClass={LINK_CLASS} />
    </section>
  );
}

/** Real 44px rows, so a wrapped row's tap areas don't meet; the top margin clears the row above. */
export function FollowUsRow() {
  return (
    <nav className="mt-4 flex flex-wrap items-center justify-center gap-x-5" aria-labelledby="footer-follow-us">
      <span id="footer-follow-us" className="bcc-mono text-[11px] tracking-[0.06em] text-bcc-text-secondary">
        {LABEL}
      </span>
      <AccountLinks linkClass="bcc-legal-link inline-flex min-h-[44px] items-center" />
    </nav>
  );
}
