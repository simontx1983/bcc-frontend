/**
 * WriteArticleLink — opens the member's own composer. Signed out, it goes
 * to sign-in first, which brings the reader back to /articles.
 */

import type { Route } from "next";
import Link from "next/link";

import { BUTTON_ROLE, type ButtonRole } from "@/components/ui/button-roles";
import { blogUrl } from "@/lib/blog/blog-url";

const SIGN_IN = "/login?callbackUrl=/articles" as Route;

export function WriteArticleLink({
  handle,
  role,
  label,
  signedOutLabel,
}: {
  /** The signed-in member; null when signed out. */
  handle: string | null;
  role: ButtonRole;
  label: string;
  signedOutLabel: string;
}) {
  return (
    <Link href={handle === null ? SIGN_IN : blogUrl(handle, { create: true })} className={BUTTON_ROLE[role]}>
      {handle === null ? signedOutLabel : label}
    </Link>
  );
}
