/**
 * MemberFaces: a few small member pictures in a row, each a link to that
 * member's profile. Beside a sentence about them: "Watched by 3 you watch",
 * "Dana and 4 others reacted".
 *
 * Side by side, not overlapping: each is a 24px target of its own, and 36px
 * where the pointer is a finger. The name shows on hover, and names the link;
 * without a display name it is the handle.
 */

import type { Route } from "next";
import Link from "next/link";

import { Avatar } from "@/components/identity/Avatar";

export interface MemberFace {
  handle: string;
  avatar_url: string;
  display_name?: string;
}

export function MemberFaces({ members }: { members: readonly MemberFace[] }) {
  return (
    <span className="-my-1 -ml-0.5 flex shrink-0 items-center [@media(pointer:coarse)]:-my-2 [@media(pointer:coarse)]:-ml-2">
      {members.map(({ handle, display_name: displayName, avatar_url: avatarUrl }) => {
        const name = displayName !== undefined && displayName !== "" ? displayName : `@${handle}`;
        return (
          <Link
            key={handle}
            href={`/u/${handle}` as Route}
            // A feed holds dozens of these; each prefetch would be a request.
            prefetch={false}
            title={name}
            aria-label={name}
            className="flex h-7 w-6 items-center justify-center rounded-full [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-9"
          >
            <Avatar avatarUrl={avatarUrl} handle={handle} displayName={displayName} size="xs" />
          </Link>
        );
      })}
    </span>
  );
}
