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
import { githubSignInConfigured } from "@/lib/auth/github-signin";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = staticPageMetadata({
  title: "Create an account",
  description: "Create an account on Blue Collar Crypto: trust, identity, and reputation for crypto operators.",
  path: "/signup",
});

export default async function SignupPage() {
  const session = await getServerSession(authOptions);
  if (session !== null) {
    redirect("/?authNotice=signup");
  }
  return <SignupPageClient githubEnabled={githubSignInConfigured()} />;
}
