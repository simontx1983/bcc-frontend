/**
 * MemberDossier — shared back-of-card trust dossier for member cards.
 *
 * Relocated verbatim from the retired `FlippableMemberCard` (the only
 * change is the source type: these renderers read the `MemberDossier`
 * block off a member `Card` instead of the slim `MemberSummary`). No
 * presentation logic changed — same VERIFIED / ON THE FLOOR sections,
 * same typed-role pills, same primary-hall chip, same cold-start
 * fallback.
 *
 * CardFactory drops `<MemberDossierBack dossier={card.member_dossier} />`
 * onto the back face for `card_kind === "member"`. The component owns
 * ONLY presentation (§A2) — every value it renders comes pre-resolved
 * from the server.
 */

import type { MemberDossier } from "@/lib/api/types";

// ─────────────────────────────────────────────────────────────────────
// MemberDossierBack — the full back-face composition: pills row +
// VERIFIED / ON THE FLOOR sections, or the cold-start fallback when
// every signal is empty.
// ─────────────────────────────────────────────────────────────────────

export function MemberDossierBack({ dossier }: { dossier: MemberDossier }) {
  const v = dossier.verifications;
  const e = dossier.engagement;
  const typedRoles = collectTypedRoleBadges(dossier.owned_pages_by_type);

  // Cold-start signal: brand-new account with nothing on the wire yet.
  // Show a single muted line instead of a wall of "—" / 0 rows.
  const hasAnySignal =
    v.x_verified ||
    v.github_verified ||
    v.wallets_verified > 0 ||
    e.endorsements_received > 0 ||
    e.reviews_written > 0 ||
    e.disputes_signed > 0 ||
    typedRoles.length > 0 ||
    dossier.primary_hall !== null;

  return (
    <>
      {/* Pills row — typed role badges + primary hall pill. Compact;
          only renders the chips with content so a community member with
          no owned pages and no primary hall doesn't get an empty band. */}
      {(typedRoles.length > 0 || dossier.primary_hall !== null) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {typedRoles.map((role) => (
            <TypedRoleBadge
              key={role.type}
              type={role.type}
              count={role.count}
              label={role.label}
            />
          ))}
          {dossier.primary_hall !== null && (
            <PrimaryHallChip hall={dossier.primary_hall} />
          )}
        </div>
      )}

      {hasAnySignal ? (
        <>
          <DossierSection label="VERIFIED">
            <Row
              label="X"
              value={
                v.x_verified
                  ? v.x_username !== null
                    ? `✓ @${v.x_username}`
                    : "✓"
                  : "—"
              }
              dim={!v.x_verified}
            />
            <Row
              label="GITHUB"
              value={
                v.github_verified
                  ? v.github_username !== null
                    ? `✓ @${v.github_username}`
                    : "✓"
                  : "—"
              }
              dim={!v.github_verified}
            />
            <Row
              label="WALLETS"
              value={v.wallets_verified > 0 ? `✓ ${v.wallets_verified}` : "—"}
              dim={v.wallets_verified === 0}
            />
          </DossierSection>

          <DossierSection label="ON THE FLOOR" topGap>
            <Row
              label="VOUCHES"
              value={String(e.endorsements_received)}
              dim={e.endorsements_received === 0}
            />
            <Row
              label="REVIEWS"
              value={String(e.reviews_written)}
              dim={e.reviews_written === 0}
            />
            <Row
              label="DISPUTES"
              value={String(e.disputes_signed)}
              dim={e.disputes_signed === 0}
            />
          </DossierSection>
        </>
      ) : (
        <p className="bcc-mono mt-6 text-center text-[14px] italic leading-relaxed text-[var(--bcc-text-secondary)]">
          Nothing here yet.
        </p>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// DossierSection / Row — labelled section + dl-pair primitives.
// ─────────────────────────────────────────────────────────────────────

export function DossierSection({
  label,
  topGap = false,
  children,
}: {
  label: string;
  topGap?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={topGap ? "mt-2" : "mt-1.5"}>
      {/* Section labels take full text colour, not the muted tone —
          these are structural headers ("VERIFIED" / "ON THE FLOOR"),
          not supplementary chrome, so they need to read as first-class
          sections against the card surface. */}
      <p className="bcc-mono text-[12px] leading-4 tracking-[0.08em] text-[var(--bcc-text)]">{label}</p>
      <dl>{children}</dl>
    </div>
  );
}

export function Row({
  label,
  value,
  dim,
}: {
  label: string;
  value: string;
  dim?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt
        className={
          "bcc-mono text-[12px] leading-[15px] tracking-[0.03em] " +
          (dim ? "text-[var(--bcc-text-secondary)]" : "text-[var(--bcc-text)]")
        }
      >
        {label}
      </dt>
      <dd
        className={
          "bcc-mono text-[12px] leading-[15px] " + (dim ? "text-[var(--bcc-text-secondary)]" : "text-[var(--bcc-text)]")
        }
      >
        {value}
      </dd>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Typed role badges + primary hall pill — the back face's pills row.
// Same canonical type slugs and color palette the chip strip uses on
// the directory filter (`--owned-type-*` CSS vars). Render order is
// fixed (validator → project → nft → dao) so a heavy operator looks the
// same on every visit.
// ─────────────────────────────────────────────────────────────────────

type OwnedPageType = keyof MemberDossier["owned_pages_by_type"];

const TYPE_LABELS: Record<OwnedPageType, { singular: string; plural: string }> = {
  validator: { singular: "VALIDATOR", plural: "VALIDATORS" },
  project: { singular: "PROJECT", plural: "PROJECTS" },
  nft: { singular: "NFT COLLECTION", plural: "NFT COLLECTIONS" },
  dao: { singular: "DAO", plural: "DAOS" },
};

const TYPE_RENDER_ORDER: OwnedPageType[] = ["validator", "project", "nft", "dao"];

const TYPE_CHIP_STYLE: Record<OwnedPageType, { bg: string; text: string }> = {
  validator: { bg: "var(--owned-type-validator)", text: "var(--bcc-white)" },
  project: { bg: "var(--owned-type-project)", text: "var(--ink)" },
  nft: { bg: "var(--owned-type-nft)", text: "var(--bcc-white)" },
  dao: { bg: "var(--owned-type-dao)", text: "var(--bcc-white)" },
};

export function collectTypedRoleBadges(
  byType: MemberDossier["owned_pages_by_type"],
): Array<{ type: OwnedPageType; count: number; label: string }> {
  return TYPE_RENDER_ORDER.flatMap((type) => {
    const count = byType[type];
    if (count <= 0) return [];
    const labels = TYPE_LABELS[type];
    return [
      {
        type,
        count,
        label: count === 1 ? labels.singular : labels.plural,
      },
    ];
  });
}

export function TypedRoleBadge({
  type,
  count,
  label,
}: {
  type: OwnedPageType;
  count: number;
  label: string;
}) {
  const palette = TYPE_CHIP_STYLE[type];
  return (
    <span
      className="bcc-mono px-1.5 py-px leading-4"
      style={{
        background: palette.bg,
        color: palette.text,
        fontSize: "12px",
        letterSpacing: "0.1em",
      }}
    >
      {count} {label}
    </span>
  );
}

export function PrimaryHallChip({
  hall,
}: {
  hall: NonNullable<MemberDossier["primary_hall"]>;
}) {
  return (
    <span
      className="bcc-mono inline-flex items-center gap-1 rounded-full border border-[var(--bcc-glass-border)] px-1.5 py-px leading-4 text-[var(--bcc-text)]"
      style={{ fontSize: "12px", letterSpacing: "0.1em" }}
    >
      <span className="truncate">{hall.name.toUpperCase()}</span>
    </span>
  );
}
