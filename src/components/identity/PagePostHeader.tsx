import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";

import { Avatar } from "@/components/identity/Avatar";
import { PostedByLine } from "@/components/identity/PostedByLine";
import type { FeedPageIdentityView } from "@/lib/validators/feed-identity";

/** Page identity has no member ID, trust/rank chip or personal-author link. */
export function PagePostHeader({ identity, postedBy, nameAs: Name = "p", trailing, meta }: {
  identity: FeedPageIdentityView;
  postedBy: unknown;
  nameAs?: "p" | "h1";
  trailing?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3" data-testid="page-post-header">
      {identity.handle !== null && <Avatar handle={identity.handle} displayName={identity.name} avatarUrl={identity.avatarUrl} size="md" />}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">VALIDATOR TEAM</p>
          {meta}
        </div>
        <Name className="bcc-stencil break-words text-lg text-bcc-text">
          {identity.href !== null ? <Link href={identity.href as Route} className="hover:underline">{identity.name}</Link> : identity.name}
        </Name>
        <PostedByLine postedBy={postedBy} surface="panel" />
      </div>
      {trailing}
    </div>
  );
}
