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
   * Effective + last-updated date shown on every document ("D Month
   * YYYY"). On a material change to any of them, it becomes the day the
   * change goes live.
   */
  effectiveDate: "[launch date: set at merge]",

  /** Public site origin, used in copy. */
  siteUrl: "https://bluecollarcrypto.io",
} as const;

export const LEGAL_ROUTES = {
  terms: "/terms",
  privacy: "/privacy",
  cookies: "/cookies",
} as const;
