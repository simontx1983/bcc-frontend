/**
 * GroupDetailShell — the community / Hall detail page, on the ONE shared
 * detail layout (Site Structure A §12, hero option B):
 *
 *   /groups/[slug]                          (urlBase: undefined → internal tabs)
 *   /communities/[slug] + /about + /members (urlBase: "/communities/{slug}";
 *                                            a Hall also passes its actions,
 *                                            side blocks and chain panels —
 *                                            see community-detail)
 *
 * Server component. Composes:
 *   1. FileRail      — top status strip (FLOOR // KIND  {SLUG}  ·  FILE / OPEN)
 *   2. DetailHeader  — avatar · the card's kind word · name · @slug · chips
 *                      (access, chain, verification) · membership actions ·
 *                      Share · the card's counts. The access chip is for
 *                      people who aren't members; an NFT collection shows
 *                      no access chip, @slug or counts here
 *   3. DetailBody    — our introduction, on the main tab of an NFT
 *                      collection or a Hall that has one (NftIntroduction,
 *                      HallIntroduction), then GroupTabs (Stream / About / Members [+ a Hall's
 *                      Collections / Validators]) beside the side column
 *                      (the page's own blocks · About · Facts; an NFT
 *                      collection has The collection · How joining works)
 *
 * The trading card is not in the header (option B, Phillip 2026-11-25); it
 * stays on the Communities lists. Join lives in the header's actions, as it
 * did beside the card. What the card's back says about an NFT collection
 * is in The collection block, so nothing is lost with it.
 *
 * A Hall's introduction stands above the posts for anyone who isn't a
 * member. A member finds it on the About tab instead (the owner, 2026-12-26):
 * they come back for the posts. It is never on one page twice.
 *
 * Server component: the card rules it shares come from the hook-free
 * modules (card-face-stats, community-access), never from a card component.
 */

import type { Route } from "next";
import type { ReactNode } from "react";

import { cardFaceStats, cardHeaderWord } from "@/components/cards/card-face-stats";
import { collectionFacts } from "@/components/cards/collection-facts";
import { communityAccessLabel } from "@/components/cards/community-access";
import { ShareButton } from "@/components/common/ShareButton";
import { DetailBody, DetailHeader, DetailPage, SideBlock } from "@/components/detail/DetailLayout";
import { EditCommunityButton } from "@/components/groups/EditCommunityButton";
import { GroupAboutPanel } from "@/components/groups/GroupAboutPanel";
import { GroupFeedSection } from "@/components/groups/GroupFeedSection";
import { GroupMembershipAdmin } from "@/components/groups/GroupMembershipAdmin";
import { GroupMembersStrip } from "@/components/groups/GroupMembersStrip";
import { GroupMembershipStrip } from "@/components/groups/GroupMembershipStrip";
import { GroupTabs, type GroupTabKey } from "@/components/groups/GroupTabs";
import { HallIntroduction } from "@/components/groups/HallIntroduction";
import { NftIntroduction } from "@/components/groups/NftIntroduction";
import { Avatar } from "@/components/identity/Avatar";
import { FileRail } from "@/components/layout/FileRail";
import type { GroupDetailResponse } from "@/lib/api/types";
import { communityChainLabel, shownChain } from "@/lib/communities/chain-catalog";
import { hallIntroduction } from "@/lib/communities/hall-introductions";
import { ownNfts } from "@/lib/communities/nft-collection";
import { fileNumber, groupFileStatus } from "@/lib/format/file-rail";
import { kindTextColor } from "@/components/cards/kind-text-color";

const KIND_RAIL_LABEL: Record<GroupDetailResponse["type"], string> = {
  nft:    "NFT COLLECTION",
  validator: "DELEGATORS",
  hall:   "HALL",
  system: "SYSTEM",
  user:   "COMMUNITY",
};

/** A URL the server actually sent (null, undefined and "" all mean none). */
function presentUrl(url: string | null | undefined): string | null {
  return url !== null && url !== undefined && url.trim() !== "" ? url : null;
}

/** The card family's colour for a community (CardFactory's KIND_TO_COLOR_VAR). */
/** The kind word as text: the community kind's readable value (UI audit B-03). */
const COMMUNITY_COLOR = kindTextColor("community");

export interface GroupDetailShellProps {
  group: GroupDetailResponse;
  /** Active tab on mount. URL-aware route shells pass the segment-
   *  matching value; internal-state callers default to "stream". */
  initialTab?: GroupTabKey;
  /** Optional URL prefix for community sub-routes — when set, the tab
   *  strip pushes /communities/{slug}/<segment> on click. Omit on
   *  /groups/[slug] for internal-state tabs. */
  urlBase?: string;
  /**
   * The header's action cluster. Defaults to `<GroupMembershipStrip>`; a
   * Hall passes its own `<HallMembershipControls>` since halls support
   * set/clear primary semantics plain groups don't.
   */
  actions?: ReactNode;
  /**
   * Optional back link above the header (`← COMMUNITIES` / `← HALLS`).
   * Both must be supplied; omit both to hide it.
   */
  backHref?: string;
  backLabel?: string;
  /**
   * App-relative path to share (leading slash, no origin), e.g.
   * "/communities/{slug}". Built by the route the viewer is on. Omit to
   * hide the Share button.
   */
  sharePath?: string;
  /**
   * Hall-only tab panels. Passing one adds its tab to the strip; omitting
   * it leaves the strip at Stream / About / Members.
   */
  collectionsPanel?: ReactNode;
  validatorsPanel?: ReactNode;
  /**
   * Optional content appended INSIDE the About tab, below GroupAboutPanel.
   * Halls pass their chain-identity + "About this chain" block here.
   */
  aboutSupplement?: ReactNode;
  /** Extra side-column blocks for this page (e.g. a Hall's "Your status"). */
  side?: ReactNode;
}

export function GroupDetailShell({
  group,
  initialTab = "stream",
  urlBase,
  actions,
  backHref,
  backLabel,
  sharePath,
  collectionsPanel,
  validatorsPanel,
  aboutSupplement,
  side,
}: GroupDetailShellProps) {
  // F-388: on the community sub-routes the strip can point an owner or
  // manager at the Members tab's requests block.
  // The membership strip is a whole panel ("Your status here"), so it sits
  // beside the identity; a Hall's own controls are buttons, so they go in the
  // header's one row of buttons with Share.
  const membershipStrip =
    actions === undefined ? (
      <GroupMembershipStrip
        group={group}
        {...(urlBase !== undefined ? { membersHref: `${urlBase}/members` } : {})}
      />
    ) : undefined;

  const showBack = backHref !== undefined && backHref !== "" && backLabel !== undefined && backLabel !== "";
  const showShare = sharePath !== undefined && sharePath !== "";
  const description = group.description?.trim() ?? "";
  const access = communityAccessLabel(group);
  // The chain's name from the catalog ("Cosmos Hub"), the slug only when
  // the catalog has none — as the card back says it.
  const chainSlug = shownChain(group);
  const chain = chainSlug !== null ? (communityChainLabel(chainSlug) ?? chainSlug) : null;
  // An NFT collection: the join box and "How joining works" say how to get
  // in, so no access word or chip repeats it, and its address isn't a name.
  const isCollection = group.type === "nft";
  // The access chip says how to get in, so only to someone who isn't in: not
  // signed in, not a member, or still waiting for an answer.
  const showAccess = !isCollection && group.viewer_membership?.is_member !== true;
  // Our words about a Hall: above the posts, or for a member on the About tab.
  const hasHallIntroduction = hallIntroduction(group) !== null;
  const introductionLeads = initialTab === "stream" && group.viewer_membership?.is_member !== true;
  // Where they are open, the short About block beside them says nothing more.
  const introductionShows = hasHallIntroduction && (introductionLeads || initialTab === "about");
  // No chip at all: no row either, or its margin would stay as a gap.
  const hasChips = showAccess || chain !== null || group.verification !== null;

  return (
    <DetailPage>
      <FileRail
        kind={KIND_RAIL_LABEL[group.type]}
        subject={isCollection ? group.name.toUpperCase() : `@${group.slug.toUpperCase()}`}
        fileNumber={fileNumber(group.id)}
        status={groupFileStatus(group)}
      />

      <DetailHeader
        avatar={
          <Avatar
            avatarUrl={presentUrl(group.image_url) ?? presentUrl(group.card.crest.image_url)}
            handle={group.slug}
            displayName={group.name}
            size="lg"
          />
        }
        kind={cardHeaderWord(group.card)}
        kindColor={COMMUNITY_COLOR}
        name={group.name}
        handle={isCollection ? "" : group.slug}
        {...(hasChips
          ? {
              chips: (
                <>
                  {showAccess && <Chip>{access}</Chip>}
                  {chain !== null && <Chip>{chain}</Chip>}
                  {group.verification !== null && <Chip verified>{group.verification.label}</Chip>}
                </>
              ),
            }
          : {})}
        // Staff edit a member's community; a Hall has its own actions here.
        actions={actions ?? (group.can_edit === true ? <EditCommunityButton groupId={group.id} /> : undefined)}
        aside={membershipStrip}
        {...(showShare
          ? { share: <ShareButton path={sharePath} title={group.name} ariaLabel={`Share ${group.name}`} /> }
          : {})}
        // A collection's members are counted in its own block.
        stats={isCollection ? [] : cardFaceStats(group.card)}
        {...(showBack ? { backHref: backHref as Route, backLabel } : {})}
      />

      <DetailBody
        lead={
          <>
            {initialTab === "stream" && <NftIntroduction group={group} />}
            {introductionLeads && <HallIntroduction group={group} />}
          </>
        }
        main={
          <GroupTabs
            initialTab={initialTab}
            {...(urlBase !== undefined ? { urlBase } : {})}
            streamPanel={<GroupFeedSection group={group} />}
            membersPanel={
              // F-272 (b): owners / managers manage requests and invitations
              // above the roster; everyone else sees the roster alone (the
              // admin block renders nothing for them).
              <div className="flex flex-col gap-8">
                <GroupMembershipAdmin group={group} />
                <GroupMembersStrip group={group} />
              </div>
            }
            aboutPanel={
              // Halls add our introduction above the group's own About content
              // (unless it leads the page already) and their chain block
              // below it; other kinds render GroupAboutPanel alone.
              aboutSupplement !== undefined || hasHallIntroduction ? (
                <div className="flex flex-col gap-6">
                  {!introductionLeads && <HallIntroduction group={group} />}
                  <GroupAboutPanel group={group} />
                  {aboutSupplement}
                </div>
              ) : (
                <GroupAboutPanel group={group} />
              )
            }
            {...(collectionsPanel !== undefined ? { collectionsPanel } : {})}
            {...(validatorsPanel !== undefined ? { validatorsPanel } : {})}
          />
        }
        side={
          <>
            {side}
            {isCollection ? (
              <>
                <CollectionBlock group={group} chain={chain} />
                <HowJoiningWorks stats={group.collection_stats} />
              </>
            ) : (
              <>
                {description !== "" && !introductionShows && (
                  <SideBlock title="About">
                    <p className="line-clamp-6 text-[15px] leading-relaxed text-bcc-text-secondary">{description}</p>
                  </SideBlock>
                )}
                <SideBlock title="Facts">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
                    <dt className="text-bcc-text-secondary">Access</dt>
                    <dd>{access}</dd>
                    {chain !== null && (
                      <>
                        <dt className="text-bcc-text-secondary">Chain</dt>
                        <dd>{chain}</dd>
                      </>
                    )}
                    {group.verification !== null && (
                      <>
                        <dt className="text-bcc-text-secondary">Verified</dt>
                        <dd>{group.verification.label}</dd>
                      </>
                    )}
                  </dl>
                </SideBlock>
              </>
            )}
          </>
        }
      />
    </DetailPage>
  );
}

/**
 * The collection, from the server's display strings verbatim (§A2): its
 * chain, standard, holders and supply, who is in its community here, and the
 * marketplace link. Prices (floor, volume) and sale data (listed, royalty)
 * stay off the page and off the card's back alike (collection-facts.ts):
 * BCC never puts price forward (Phillip). A row the server sends null for
 * is left out.
 */
function CollectionBlock({
  group,
  chain,
}: {
  group: GroupDetailResponse;
  chain: string | null;
}) {
  const stats = group.collection_stats;
  const rows: Array<{ label: string; value: string }> = [];
  if (chain !== null) rows.push({ label: "Chain", value: chain });
  if (stats !== null && stats.token_standard !== null) rows.push({ label: "Standard", value: stats.token_standard });
  // Holders and supply only: the one rule the card's back shares.
  if (stats !== null) {
    for (const fact of collectionFacts(stats)) rows.push({ label: fact.label, value: fact.value });
  }
  rows.push({ label: "Members here", value: group.member_count.toLocaleString() });

  return (
    <SideBlock title="The collection">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-bcc-text-secondary">{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      {stats !== null && stats.marketplace !== null && (
        <a
          href={stats.marketplace.url}
          target="_blank"
          rel="noopener noreferrer"
          className="bcc-mono mt-2 inline-flex min-h-[44px] items-center text-[12px] tracking-[0.12em] text-bcc-text underline decoration-[var(--bcc-accent-indicator)] underline-offset-4"
        >
          View on {stats.marketplace.label} ↗
        </a>
      )}
    </SideBlock>
  );
}

/** What joining takes, what it shows others, and how it ends. */
function HowJoiningWorks({ stats }: { stats: GroupDetailResponse["collection_stats"] }) {
  return (
    <SideBlock title="How joining works">
      <div className="flex flex-col gap-2 text-[15px] leading-relaxed text-bcc-text-secondary">
        <p>{ownNfts(stats)} from this collection. We check the wallets you linked to BCC.</p>
        <p>
          Joining shows others that you own one: members see who’s in, and your profile lists your communities.
        </p>
        <p>If you later own fewer than that, you leave the community automatically.</p>
      </div>
    </SideBlock>
  );
}

/** A plain fact chip in the header (no dot: a dot means trust). */
function Chip({ children, verified = false }: { children: ReactNode; verified?: boolean }) {
  return (
    <span
      className="bcc-mono rounded-full border px-2.5 py-1"
      style={{
        fontSize: "10px",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        borderColor: verified ? "var(--verified)" : "var(--bcc-border-strong)",
        color: verified ? "var(--verified)" : "var(--bcc-text-secondary)",
      }}
    >
      {children}
    </span>
  );
}
