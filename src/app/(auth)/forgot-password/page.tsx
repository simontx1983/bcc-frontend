/**
 * /forgot-password — reads the session for the client form.
 *
 * A signed-in member may use it too: an account made with X, Google, GitHub
 * or a wallet has no password yet, and Settings sends its member here to set
 * the first one. The form then says so in its words.
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";

import { ForgotPasswordPageClient } from "@/app/(auth)/forgot-password/ForgotPasswordPageClient";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage() {
  const session = await getServerSession(authOptions);
  return <ForgotPasswordPageClient signedIn={session !== null} />;
}
