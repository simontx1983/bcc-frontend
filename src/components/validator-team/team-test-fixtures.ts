import type { CardPermissionEntry, ValidatorTeamCan, ValidatorTeamPageRef } from "@/lib/api/types";

export const TEAM_PAGE: ValidatorTeamPageRef = { page_id: 40, title: "Example validator", slug: "example-validator" };

export const permission = (allowed: boolean): CardPermissionEntry => ({ allowed, unlock_hint: null, reason_code: null });

export const NO_TEAM_CAPABILITIES: ValidatorTeamCan = {
  publish_announcements: false,
  reply_reviews: false,
  reply_messages: false,
  post_feed: false,
  edit_profile: false,
  edit_links: false,
  edit_community: false,
  edit_notifications: false,
  manage_representatives: false,
  message_history_before_join: false,
  links_unrestricted: false,
  invite_administrator: permission(false),
  invite_representative: permission(false),
  remove: { administrator: permission(false), representative: permission(false) },
  leave: permission(false),
  set_visibility: permission(false),
};
