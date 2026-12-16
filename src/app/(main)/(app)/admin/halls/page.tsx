/**
 * /admin/halls — the admin Halls screen (F-597 topic Halls): list and
 * filter every Hall, add a topic Hall, and edit a Hall inline.
 *
 * Server shell that gates auth (redirects to login when no session).
 * Capability gating happens server-side at the API layer
 * (`manage_options`) — a 403 renders the "Admin access required" panel.
 * Same shape as /admin/validators.
 *
 * HallAdmin reads its filters from the URL (`useSearchParams`), which
 * Next 15 requires to sit inside a <Suspense> boundary.
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AdminNav } from "@/components/admin/AdminNav";
import { HallAdmin } from "@/components/admin/halls/HallAdmin";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin: Halls" };

export default async function AdminHallsPage() {
  const session = await getServerSession(authOptions);
  if (session === null) {
    redirect("/login?callbackUrl=/admin/halls");
  }

  return (
    <div className="min-h-screen pb-24">
      <section className="mx-auto max-w-4xl px-6 pt-12 sm:px-8">
        <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
          ADMIN · HALLS
        </span>
        <h1 className="bcc-stencil mt-2 text-4xl text-bcc-text md:text-5xl">Halls</h1>
        <p className="mt-3 font-serif text-bcc-text-secondary">
          Every Hall on the site. Add a topic Hall here, or edit a Hall&apos;s name, topic label
          and description. Chain Halls are still created in wp-admin, under Chains.
        </p>
        <AdminNav />
      </section>

      <section className="mx-auto mt-6 max-w-4xl px-6 sm:px-8">
        <Suspense fallback={<div aria-hidden className={SKELETON_CLASS + " h-52"} />}>
          <HallAdmin />
        </Suspense>
      </section>
    </div>
  );
}
