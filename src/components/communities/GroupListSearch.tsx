"use client";

/**
 * A group list's filters and, while a name search is set, its results
 * (/communities and Explore's group tabs). Without a search it shows the
 * server's list, which the page passes as `children`.
 *
 * The page's URL holds the search and the server reads it there. A search
 * that holds a whole address is kept here instead (useHeldSearch), so
 * sending the form is taken over from next/form. Without JavaScript the
 * plain GET form still works.
 */

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";

import { CommunityFilters } from "@/components/communities/CommunityFilters";
import { CommunitySearchResults, type CommunitySearchResultsProps } from "@/components/communities/CommunitySearchResults";
import { groupListHref, groupListKeys, readGroupSearch } from "@/components/communities/group-list-url";
import { useHeldSearch } from "@/hooks/useHeldSearch";
import type { CommunityChainOption } from "@/lib/communities/chain-catalog";
import { holdsWholeAddress } from "@/lib/directory/whole-address";

interface GroupListState {
  q: string;
  chain: string | null;
  mine: boolean;
}

export interface GroupListSearchProps extends Omit<CommunitySearchResultsProps, "onPageChange"> {
  /** The chains to choose from, when they aren't the catalog's (Chain Halls). */
  chains?: readonly CommunityChainOption[] | undefined;
  /** The server's list, for a page without a search. */
  children: ReactNode;
}

export function GroupListSearch({ chains, children, ...list }: GroupListSearchProps) {
  const { path, q, chain, mineOnly } = list;
  const router = useRouter();
  const fromUrl = useMemo<GroupListState>(() => ({ q, chain, mine: mineOnly }), [q, chain, mineOnly]);
  const hrefOf = useCallback((state: GroupListState): string => groupListHref(path, state), [path]);
  // Always asks for the page, also when only the held search is new and the
  // URL stays the same: the page on screen may still be an older one, from an
  // old link or while another search is loading, and that one must not win.
  const open = useCallback((href: string) => router.push(href as ReturnType<typeof groupListHref>), [router]);
  const { applied: settled, write, forget } = useHeldSearch(fromUrl, hrefOf, open);

  // The search sent last counts at once. The server's page for its URL can
  // come late, or not at all, and `fromUrl` only changes with it.
  const [sent, setSent] = useState<{ search: GroupListState; before: GroupListState } | null>(null);
  const applied = sent !== null && sent.before === fromUrl ? sent.search : settled;

  // The page of a held search. In the URL it would be a page of the whole list.
  const [heldPage, setHeldPage] = useState(1);
  const held = applied !== fromUrl || holdsWholeAddress(applied.q);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sent = new FormData(event.currentTarget);
    const field = (name: string): string => {
      const value = sent.get(name);
      return typeof value === "string" ? value : "";
    };
    const keys = groupListKeys(path);
    const search = { q: readGroupSearch(field(keys.q)), chain: field(keys.chain) || null, mine: mineOnly };
    setHeldPage(1);
    // Not without a text: the whole list is the server's. Nor for the search
    // `fromUrl` already has, whose pages are links.
    setSent(search.q === "" || (search.q === q && search.chain === chain) ? null : { search, before: fromUrl });
    write(search);
  };

  const clear = () => {
    setSent(null);
    forget();
  };

  return (
    <>
      <section className="mx-auto mt-8 max-w-[1440px] px-6 sm:px-8">
        <CommunityFilters
          path={path}
          mineOnly={mineOnly}
          chain={chain}
          q={applied.q}
          {...(chains !== undefined ? { chains } : {})}
          onSubmit={submit}
          onClear={clear}
        />
      </section>
      {applied.q === "" ? (
        children
      ) : (
        <CommunitySearchResults
          {...list}
          q={applied.q}
          chain={applied.chain}
          {...(held ? { page: heldPage, onPageChange: setHeldPage } : {})}
        />
      )}
    </>
  );
}
