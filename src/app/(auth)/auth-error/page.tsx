"use client";

/**
 * NextAuth error page — wired via authOptions.pages.error.
 *
 * NextAuth redirects here as `/auth-error?error=<Code>` when a sign-in
 * attempt is rejected before a session exists. (Codes from Google, X and
 * GitHub, such as `OAuthCallback`, go to /login instead; both pages use
 * lib/auth/sign-in-errors.) The most common case is
 * AccessDenied — returned by our `signIn` callback when /auth/oauth
 * refuses the sign-in. When it never answered, or had too many tries, the
 * callback sends one of our own two codes instead. Without this page
 * NextAuth falls back to its unbranded default error screen.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { signInErrorCopy } from "@/lib/auth/sign-in-errors";

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const copy = signInErrorCopy(searchParams.get("error"));

  return (
    <AuthCard heading={copy.heading} subheading={copy.subheading}>
      <Link
        href="/login"
        className="bcc-auth-submit"
        style={{ textAlign: "center", textDecoration: "none", display: "block" }}
      >
        Back to sign in
      </Link>
    </AuthCard>
  );
}

export default function AuthErrorPage() {
  return (
    <Suspense>
      <AuthErrorContent />
    </Suspense>
  );
}
