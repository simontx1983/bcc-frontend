/**
 * Legal document configuration — the single place to fill in the
 * operator-specific facts before these pages go live.
 *
 * ⚠️ REVIEW REQUIRED: the Terms / Privacy / Cookie pages that consume
 * these values are a STARTING TEMPLATE drafted to match what the platform
 * actually does. They are NOT legal advice and have not been reviewed by
 * counsel. Have a lawyer review them — especially the liability, dispute-
 * resolution, crypto-risk, and data-protection sections — before you rely
 * on them.
 *
 * The bracketed values below render literally on the page, so anything
 * left unfilled is glaringly visible (and easy to grep: `[`).
 */

/** The day the new Terms text about disputes goes live (YYYY-MM-DD). Set it on the day itself. */
export const LEGAL_RELEASE_DAY = "2027-01-03";

export const LEGAL = {
  /** Trading / product name (public brand). */
  brand: "Blue Collar Crypto",

  /** Registered legal entity that operates the service. */
  entity: "Blue Collar Labs LLC",

  /** Registered trade name (DBA) the entity does business as. */
  dba: "Blue Collar Crypto",

  /** Governing law + venue for disputes. Materially affects enforceability. */
  jurisdiction: "Texas, USA",

  /** Where the operator is based: city and state, no street address. */
  address: "Fort Worth, Texas",

  /** General legal / notices contact. */
  legalEmail: "phillip@bluecollarcrypto.io",

  /** Privacy / data-protection contact (data subject requests). */
  privacyEmail: "privacy@bluecollarcrypto.io",

  /**
   * Effective + last-updated date shown on each document, as YYYY-MM-DD.
   * Change only the one whose text changed.
   *
   * The Terms' and the Privacy Policy's dates are also the names of their
   * versions: every sign-up sends both, and the server takes only those it
   * knows (lib/auth/signup-agreement). So a new date goes live on the server
   * first and here second.
   *
   * Terms: the day it said that BCC staff make the final decision on disputes.
   * Privacy: the day the feedback form went live, with what it saves and what
   * stays in the browser until it is sent.
   * Cookies: the day it said that an operator's unsaved links stay there too.
   */
  effectiveDate: {
    terms: LEGAL_RELEASE_DAY,
    privacy: "2026-12-30",
    cookies: "2026-12-31",
  },

  /** Public site origin, used in copy. */
  siteUrl: "https://bluecollarcrypto.io",
} as const;

export const LEGAL_ROUTES = {
  terms: "/terms",
  privacy: "/privacy",
  cookies: "/cookies",
} as const;
