/**
 * /explore — Explore ▸ Validators' server half: the title and canonical of
 * the list the URL names, and its first page of validators for a signed-out
 * visitor. Everything on screen is ValidatorDirectoryPage.
 *
 * Each chain (`?chain=cosmos`) and each page (`&page=2`) is a list of its
 * own with its own title. A search, sort, trust or status view points its
 * canonical at the plain list it narrows.
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { readValidatorListSeed } from "@/lib/directory/validator-list-seed";
import {
  DEFAULT_VALIDATOR_FILTERS,
  isPlainValidatorList,
  parseValidatorFilters,
  validatorListHref,
} from "@/lib/directory/validator-list-url";
import { staticPageMetadata } from "@/lib/seo/page-metadata";
import { validatorChainLabel } from "@/lib/validators/chain-catalog";

import { ValidatorDirectoryPage } from "./ValidatorDirectoryPage";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function readFilters(searchParams: PageProps["searchParams"]) {
  const params = await searchParams;
  return parseValidatorFilters({
    get: (name) => {
      const value = params[name];
      return (Array.isArray(value) ? value[0] : value) ?? null;
    },
  });
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const filters = await readFilters(searchParams);
  const chainLabel = filters.chain !== null ? validatorChainLabel(filters.chain) : null;
  const page = isPlainValidatorList(filters) ? filters.startPage ?? 1 : 1;
  const title = chainLabel !== null ? `${chainLabel} validators` : "Explore validators";
  return staticPageMetadata({
    title: page > 1 ? `${title}, page ${page}` : title,
    description:
      chainLabel !== null
        ? `Search ${chainLabel} validators and find their pages on Blue Collar Crypto.`
        : "Search validators across chains and find their pages on Blue Collar Crypto.",
    path: validatorListHref({ ...DEFAULT_VALIDATOR_FILTERS, chain: chainLabel !== null ? filters.chain : null }, page),
  });
}

export default async function ExploreValidatorsPage({ searchParams }: PageProps) {
  const filters = await readFilters(searchParams);
  const session = await getServerSession(authOptions);
  const seed = await readValidatorListSeed(filters, session !== null);

  // A page past the end of a chain's list: a 404, not an empty list.
  if (seed !== undefined && seed.data.items.length === 0 && filters.startPage !== undefined) {
    notFound();
  }

  return <ValidatorDirectoryPage {...(seed !== undefined ? { seed } : {})} />;
}
