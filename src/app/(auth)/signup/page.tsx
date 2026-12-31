/**
 * /signup — server-component guard wrapping the client form.
 *
 * An already-authenticated visitor is redirected straight to the Floor
 * rather than shown a signup form for an account they already have —
 * same pattern as /login's guard.
 */

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { SignupPageClient } from "@/app/(auth)/signup/SignupPageClient";
import { authOptions } from "@/lib/auth";
import { safeCallbackPath } from "@/lib/auth/safe-callback";
import { githubSignInConfigured } from "@/lib/auth/github-signin";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = staticPageMetadata({
  title: "Create an account",
  description: "Create an account on Blue Collar Crypto: trust, identity, and reputation for crypto operators.",
  path: "/signup",
});

interface SignupPageProps {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const session = await getServerSession(authOptions);
  if (session !== null) {
    redirect("/?authNotice=signup");
  }
  const { callbackUrl } = await searchParams;
  return (
    <SignupPageClient
      githubEnabled={githubSignInConfigured()}
      // Our own paths only, as on /login.
      returnTo={safeCallbackPath(typeof callbackUrl === "string" ? callbackUrl : null)}
    />
  );
}
