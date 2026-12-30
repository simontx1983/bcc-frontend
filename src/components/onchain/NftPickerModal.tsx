"use client";

/**
 * NftPickerModal — the brutalist NFT picker (§ Phase 2 picker UI).
 *
 * Shows a grid of NFTs the user owns across their connected wallets,
 * pulled from GET /bcc/v1/nft-selections/picker. Each tile is a toggle:
 *   - unselected → click → POST /nft-selections (add to showcase)
 *   - selected   → click → DELETE /nft-selections (remove from showcase)
 *
 * A toggle changes its one tile in the list the modal already holds, and
 * re-reads only the saved selections (so the profile strip stays in sync).
 * The full holdings list is not read again: the server allows ten of those
 * a minute, and ticking tiles must not use them up. If a re-read does fail,
 * the list stays and the message stands above it. Per-tile pending state is
 * keyed on the (chain, contract, token) identity tuple.
 *
 * Visual: hi-vis safety-orange outline + ✓ stencil corner stamp on
 * selected tiles, the theme border on unselected. Dashed dividers and
 * mono labels.
 *
 * Colours (#201): the tiles and everything around them sit on the shared
 * Dialog panel, which flips with the theme, so all of it uses the
 * theme-aware --bcc-text* / --bcc-border tokens. Only what is drawn over
 * an image (the busy veil and the corner stamp) keeps a fixed colour.
 *
 * The "REFRESH HOLDINGS" button bypasses the HoldingsService transient
 * (via GET ?force=1) and seeds the same cached query slot the modal is
 * reading, so the refetch propagates without remounting the query.
 *
 * The "SYNCED 5M AGO" line is the most-recent wallet refresh across
 * any chain — backend ships per-wallet timestamps (refreshed_at keyed
 * by wallet_link_id), not per-chain, so we report the global maximum
 * rather than inventing a chain-id → slug aggregation client-side.
 *
 * Out of v1: drag-to-reorder (POST /reorder), per-chain filter chips.
 * The modal closes via the ESC button or backdrop click; selections
 * persist as soon as the mutation lands.
 */

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";

import { nftListIsGone } from "@/components/onchain/nft-list-is-gone";
import { useChains } from "@/hooks/useChains";
import {
  NFT_PICKER_QUERY_KEY_ROOT,
  NFT_SELECTIONS_QUERY_KEY_ROOT,
  useDeleteNftSelection,
  useNftPicker,
  useSaveNftSelection,
} from "@/hooks/useNftSelections";
import { humanizeCode } from "@/lib/api/errors";
import { getNftPicker } from "@/lib/api/nft-selections-endpoints";
import {
  BccApiError,
  type NftPickerItem,
  type NftPickerResponse,
} from "@/lib/api/types";
import { formatRelativeTime } from "@/lib/format";
import { Dialog } from "@/components/ui/Dialog";
import { FallbackImg } from "@/components/ui/FallbackImg";

import { IndexerStateChip } from "./IndexerStateChip";
import { NotYetActiveBadge } from "./NotYetActiveBadge";

interface NftPickerModalProps {
  onClose: () => void;
}

export function NftPickerModal({ onClose }: NftPickerModalProps) {
  const queryClient = useQueryClient();
  const picker = useNftPicker();
  const save = useSaveNftSelection();
  const remove = useDeleteNftSelection();
  const chains = useChains();

  // Tracks which tile is mid-mutation by (chain|contract|token) key.
  // Keyed instead of boolean so a second click doesn't double-toggle.
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Tiles toggled while a refresh is on its way: its answer may have been
  // read before the toggle was saved, so they are set on it again.
  const toggledDuringRefresh = useRef(new Map<string, boolean>());

  /** The server saved (or removed) this tile: say so in the held list. */
  const applyToggle = (item: NftPickerItem, isSelected: boolean): void => {
    const key = itemKey(item);
    toggledDuringRefresh.current.set(key, isSelected);
    // One tile more or less is no new list: it stays as old as it was.
    const before = queryClient.getQueryState(PICKER_LIST_KEY);
    queryClient.setQueryData<NftPickerResponse>(
      PICKER_LIST_KEY,
      (held) => held && withSelection(held, new Map([[key, isSelected]])),
      before && { updatedAt: before.dataUpdatedAt },
    );
    if (queryClient.isFetching({ queryKey: NFT_PICKER_QUERY_KEY_ROOT }) > 0) {
      // A list read already on its way may be older than this toggle.
      void queryClient.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT });
    } else if (before?.isInvalidated === true || before?.status === "error") {
      // It was due for a new read: still is, the next time the window opens.
      void queryClient.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT, refetchType: "none" });
    }
    void queryClient.invalidateQueries({ queryKey: NFT_SELECTIONS_QUERY_KEY_ROOT });
  };

  const handleRefresh = async (): Promise<void> => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setErrorMessage(null);
    toggledDuringRefresh.current.clear();
    try {
      const fresh = await getNftPicker({ force: true });
      // Seed the SAME cache slot the modal is reading from. The "force"
      // and "cached" keys are independent queries; setQueryData on the
      // cached slot makes the new payload visible without remounting.
      queryClient.setQueryData(
        PICKER_LIST_KEY,
        withSelection(fresh, toggledDuringRefresh.current),
      );
    } catch (err) {
      setErrorMessage(humanizeRefreshError(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleToggle = async (item: NftPickerItem): Promise<void> => {
    const key = itemKey(item);
    if (pendingKey !== null) return;
    setPendingKey(key);
    setErrorMessage(null);

    const identity = {
      chain_id: item.chain_id,
      contract_address: item.contract_address,
      token_id: item.token_id,
    };

    try {
      if (item.is_selected) {
        const { ok } = await remove.mutateAsync(identity);
        if (!ok) {
          // Nothing was removed, and the answer doesn't say why: ask what is saved.
          void queryClient.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT });
          void queryClient.invalidateQueries({ queryKey: NFT_SELECTIONS_QUERY_KEY_ROOT });
          return;
        }
      } else {
        await save.mutateAsync(identity);
      }
      applyToggle(item, !item.is_selected);
    } catch (err) {
      setErrorMessage(humanizeError(err));
    } finally {
      setPendingKey(null);
    }
  };

  const listIsGone = nftListIsGone(picker);

  return (
    <Dialog
      onClose={onClose}
      title="Pick the NFTs to showcase"
      panelClassName="max-w-3xl max-h-[92vh] overflow-y-auto"
    >
      <header className="mb-5">
        <p className="bcc-mono text-bcc-text-safety">SHOWCASE //</p>
        <h2 className="bcc-stencil mt-1 text-3xl text-bcc-text leading-[0.95]">
          Pick your NFTs.
        </h2>
        <p className="mt-2 max-w-prose font-serif text-bcc-text-secondary">
          Anything from a wallet you&rsquo;ve linked is fair game. Tap a
          tile to add it; tap again to take it out. Your showcase updates
          the moment each tile flips.
        </p>
      </header>

      {picker.isPending && (
        <p className="bcc-mono text-bcc-text-secondary">Loading holdings…</p>
      )}

      {picker.isError && (
        <p role="alert" className="bcc-mono text-bcc-text-error">
          {/* §γ — copy is keyed on err.code; never render err.message. */}
          {humanizeCode(
            picker.error,
            {
              bcc_unauthorized: "Sign in to see your holdings.",
              bcc_rate_limited: "Loading too fast — give it a moment and try again.",
              bcc_unavailable: "Your holdings are temporarily unavailable. Try again shortly.",
            },
            "Couldn't load your holdings. Try again in a moment.",
          )}
        </p>
      )}

      {picker.data !== undefined && !listIsGone && (
        <>
          {picker.data.items.length === 0 ? (
            <NftPickerEmpty />
          ) : (
            <>
              {picker.data.truncated && (
                <p
                  className="bcc-mono mb-4 rounded-bcc-lg border border-bcc-warning px-3 py-2 text-bcc-text"
                  style={{ fontSize: "10px", letterSpacing: "0.18em" }}
                >
                  PARTIAL LIST &middot; SOME WALLETS WERE TRUNCATED FOR THIS
                  PASS
                </p>
              )}

              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {picker.data.items.map((item) => {
                  const key = itemKey(item);
                  return (
                    <li key={key}>
                      <NftTile
                        item={item}
                        chainName={chains.data?.find((c) => c.id === item.chain_id)?.name ?? ""}
                        pending={pendingKey === key}
                        disabled={pendingKey !== null && pendingKey !== key}
                        onToggle={() => {
                          void handleToggle(item);
                        }}
                      />
                    </li>
                  );
                })}
              </ul>

              <SyncStatusBlock data={picker.data} />
            </>
          )}
        </>
      )}

      {errorMessage !== null && (
        <p
          role="alert"
          className="bcc-mono mt-4 border-l-2 border-safety pl-3 text-bcc-text-error"
        >
          {errorMessage}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-bcc-border pt-4">
        <button
          type="button"
          onClick={() => {
            void handleRefresh();
          }}
          disabled={isRefreshing || picker.isPending}
          className="bcc-mono rounded-bcc-md border border-bcc-border-strong px-3 py-2 text-[11px] tracking-[0.18em] text-bcc-text transition hover:bg-bcc-surface-hover disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none"
        >
          {isRefreshing ? "REFRESHING…" : "REFRESH HOLDINGS →"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="bcc-btn bcc-btn-primary"
        >
          DONE
        </button>
      </div>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────
// SyncStatusBlock — per-chain indexer chips + a global "SYNCED N ago"
// footer. Renders only if at least one chip or a refresh timestamp is
// present; otherwise emits nothing so the empty state stays clean.
//
// Why global, not per-chain: backend ships `refreshed_at` keyed by
// wallet_link_id, while indexer_state_label is keyed by chain_slug.
// Mapping wallets → chains would require a chain_id → chain_slug
// bridge the response doesn't ship, which crosses into FE business
// logic. The max-across-wallets reading is honest about the data.
// ─────────────────────────────────────────────────────────────────────

function SyncStatusBlock({
  data,
}: {
  data: {
    refreshed_at: Record<string, string>;
    meta: {
      indexer_state: Record<string, string>;
      indexer_state_label: Record<string, string>;
    };
  };
}) {
  const chipsPresent = Object.values(data.meta.indexer_state_label).some(
    (label) => label !== "",
  );
  const latestRefresh = pickLatestRefresh(data.refreshed_at);
  if (!chipsPresent && latestRefresh === "") return null;

  const syncedAgo = latestRefresh !== "" ? formatRelativeTime(latestRefresh) : "";

  return (
    <div className="mt-5 flex flex-col gap-2 border-t border-dashed border-bcc-border pt-4">
      {chipsPresent && (
        <ul className="flex flex-col gap-1">
          {Object.entries(data.meta.indexer_state_label).map(
            ([chain, label]) =>
              label === "" ? null : (
                <li key={chain}>
                  <IndexerStateChip
                    chain={chain}
                    state={data.meta.indexer_state[chain] ?? ""}
                    label={label}
                  />
                </li>
              ),
          )}
        </ul>
      )}
      {syncedAgo !== "" && (
        <p
          className="bcc-mono text-bcc-text-secondary"
          style={{ fontSize: "10px", letterSpacing: "0.18em" }}
        >
          {/* "5m" takes an AGO; "just now" and a date ("Dec 12") do not. */}
          SYNCED {syncedAgo.toUpperCase()}
          {/^\d+[mhd]$/.test(syncedAgo) ? " AGO" : ""}
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// NftTile — one selectable holdings item. Toggle button with the
// "selected" state expressed via a hi-vis ring + stencil corner stamp.
// ─────────────────────────────────────────────────────────────────────

function NftTile({
  item,
  chainName,
  pending,
  disabled,
  onToggle,
}: {
  item: NftPickerItem;
  /** "" while the chain list is not known: our own number is never shown. */
  chainName: string;
  pending: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const selected = item.is_selected;
  // Absent flag (older cached payloads) reads as verified — badging on
  // missing data would flash the whole grid during deploy skew.
  // Unverified items stay fully selectable, so the treatment is a label
  // only (NotYetActiveBadge): no dimming, which would read as disabled.
  const unverifiedCollection = item.collection_verified === false;
  const displayName = (item.name ?? "").trim();
  const collection = (item.collection_name ?? "").trim();
  const fallbackTitle =
    displayName !== ""
      ? displayName
      : collection !== ""
        ? collection
        : `Token #${item.token_id}`;

  const source = [collection !== fallbackTitle ? collection : "", chainName]
    .filter((part) => part !== "")
    .join(" · ")
    .toUpperCase();

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      aria-label={`${selected ? "Remove" : "Add"} ${fallbackTitle} ${selected ? "from" : "to"} your showcase${unverifiedCollection ? " (collection's community not yet activated)" : ""}`}
      onClick={onToggle}
      disabled={disabled || pending}
      className="group relative block w-full overflow-hidden rounded-md border-2 bg-bcc-surface-raised text-left transition motion-reduce:transition-none"
      style={{
        borderColor: selected ? "var(--safety)" : "var(--bcc-border)",
        opacity: disabled ? 0.5 : 1,
        cursor: disabled || pending ? "wait" : "pointer",
      }}
    >
      <div
        className="relative aspect-square w-full bg-bcc-surface-hover"
        aria-hidden
      >
        {/* F-165: gateway → ipfs.io fallback → token-number placeholder. */}
        <FallbackImg
          src={item.image_url}
          fallbackSrc={item.image_fallback_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          placeholder={
            <div className="flex h-full w-full items-center justify-center">
              <span className="bcc-stencil text-3xl text-bcc-text-secondary">
                №{item.token_id.length > 4 ? item.token_id.slice(0, 4) : item.token_id}
              </span>
            </div>
          }
        />

        {/* Bottom-left so it never collides with the top-right
            ✓ ON FLOOR stamp: an unverified item can be selected, and
            at 375px a two-column tile cannot fit both on one edge. */}
        {unverifiedCollection && (
          <NotYetActiveBadge className="absolute bottom-2 left-2" />
        )}

        {selected && (
          <span
            aria-hidden
            className="bcc-stencil absolute right-2 top-2 px-2 py-0.5 text-[12px] tracking-[0.18em]"
            style={{
              background: "var(--safety)",
              color: "var(--cardstock)",
            }}
          >
            ✓ ON FLOOR
          </span>
        )}

        {pending && (
          <span
            aria-hidden
            className="bcc-mono absolute inset-0 flex items-center justify-center text-cardstock"
            style={{
              background: "rgb(var(--ink-rgb) / 0.55)",
              fontSize: "10px",
              letterSpacing: "0.22em",
            }}
          >
            {selected ? "REMOVING…" : "ADDING…"}
          </span>
        )}
      </div>

      <div className="border-t border-bcc-border px-3 py-2">
        <p
          className="bcc-stencil text-bcc-text"
          style={{
            fontSize: "13px",
            lineHeight: 1.1,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {fallbackTitle}
        </p>
        <p
          className="bcc-mono mt-1 text-bcc-text-secondary"
          style={{ fontSize: "9px", letterSpacing: "0.18em" }}
        >
          {source}
        </p>
      </div>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────
// NftPickerEmpty — the "you have no holdings" branch. Most users land
// here on first open if they haven't connected a wallet yet, or if
// their wallets hold no NFTs the indexers can see.
// ─────────────────────────────────────────────────────────────────────

function NftPickerEmpty() {
  return (
    <div className="border-2 border-dashed border-bcc-border p-6 text-center">
      <p className="bcc-mono text-bcc-text-safety">NOTHING ON THE FLOOR</p>
      <p className="bcc-stencil mt-2 text-2xl text-bcc-text">
        No holdings detected.
      </p>
      <p
        className="mx-auto mt-3 max-w-md font-serif italic text-bcc-text-secondary"
        style={{ fontSize: "14px", lineHeight: 1.55 }}
      >
        Either no wallet is linked yet or the chains haven&rsquo;t
        finished indexing. Link a wallet first; reopen the picker after
        a few seconds.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/u/me?tab=account"
          className="bcc-stencil border-2 rounded-bcc-md border-bcc-text px-4 py-2 text-[11px] tracking-[0.2em] text-bcc-text transition hover:bg-bcc-surface-hover motion-reduce:transition-none"
        >
          LINK A WALLET →
        </Link>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers — local to this surface.
// ─────────────────────────────────────────────────────────────────────

/** The slot `useNftPicker()` reads. */
const PICKER_LIST_KEY = [...NFT_PICKER_QUERY_KEY_ROOT, "cached"] as const;

/** The same list with these tiles (by itemKey) selected or not. */
function withSelection(
  list: NftPickerResponse,
  toggled: ReadonlyMap<string, boolean>,
): NftPickerResponse {
  if (toggled.size === 0) return list;
  return {
    ...list,
    items: list.items.map((item) => {
      const isSelected = toggled.get(itemKey(item));
      return isSelected === undefined ? item : { ...item, is_selected: isSelected };
    }),
  };
}

function itemKey(item: NftPickerItem): string {
  return `${item.chain_id}|${item.contract_address}|${item.token_id}`.toLowerCase();
}

function humanizeError(err: unknown): string {
  // Phase γ doctrine: branch on `err.code`, not `err.status`.
  //
  // NftSelectionController emits canonical envelopes + stable codes for
  // every failure path (bcc_nft_not_owned for 403, bcc_rate_limited for
  // 429, bcc_invalid_request for 400, bcc_internal_error for 500), so
  // these branches are pure code matches — Phase γ doctrine, no status
  // fallback needed.
  if (err instanceof BccApiError) {
    if (err.code === "bcc_nft_not_owned") {
      return "That NFT isn't in your linked wallets right now. Try the wallet picker first.";
    }
    if (err.code === "bcc_rate_limited") {
      return "Easy on the clicks — give it a beat and try again.";
    }
  }
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to update your showcase.",
      bcc_invalid_request: "Couldn't update your showcase. Check your selections.",
    },
    "Couldn't update your showcase. Try again.",
  );
}

function humanizeRefreshError(err: unknown): string {
  // Same Phase γ doctrine as humanizeError above, but the copy is
  // refresh-flavored. The picker GET shares the 10/60 throttle bucket,
  // so 429 is the most likely user-visible failure here.
  if (err instanceof BccApiError) {
    if (err.code === "bcc_rate_limited") {
      return "Cooling off — give the indexers a beat and try again.";
    }
  }
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to refresh your holdings.",
    },
    "Couldn't refresh holdings. Try again.",
  );
}

/**
 * Pick the most-recent timestamp from `refreshed_at` (keyed by
 * wallet_link_id). Returns "" if the dict is empty.
 *
 * Lexical max is correct ONLY because the backend currently emits a
 * single format (zero-padded MySQL UTC `YYYY-MM-DD HH:MM:SS`) per
 * `current_time('mysql', true)`. Within that format, lexical and
 * chronological order agree. If the backend ever mixes ISO 8601 and
 * MySQL in the same dict, ISO would sort greater than MySQL for the
 * same instant (`T` > ` `), so the comparison would prefer ISO rows
 * regardless of recency. Normalize at the boundary in that case.
 */
function pickLatestRefresh(refreshedAt: Record<string, string>): string {
  let latest = "";
  for (const ts of Object.values(refreshedAt)) {
    if (ts > latest) latest = ts;
  }
  return latest;
}
