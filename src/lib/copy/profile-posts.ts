/**
 * The words of "Posts from others" on a profile (E-342).
 *
 * The first block is approved by the project owner with the drawing of the
 * section. The second is not: those lines are proposals and go to the owner
 * together, before the section is switched on. Keep the two apart.
 */
export const PROFILE_POSTS_COPY = {
  tab: "Posts from others",
  ownBefore: "Other members can write here. You can delete anything they write, or ",
  ownLink: "switch this off",
  ownAfter: ".",
  field: (name: string) => `Write something to ${name}…`,
  whoSees: "Signed-in members who can open this profile will see it.",
  empty: "Nobody has written here yet.",
  fromBell: "The post from your notification",
  /** Under the shared heading "Delete this post?". */
  beforeDeleting: "Its comments go too. This can't be undone.",
  notSent: "Your post wasn't sent. Your text is still here.",
  /**
   * The server sends these sentences with its answer, and that is what the
   * section shows. Here they are for a post it refused, which only names the
   * reason.
   */
  ownerClosed: (name: string) => `${name} doesn't take posts from others right now.`,
  profileLimit: "You can write to the same member 3 times a day. Try again tomorrow.",
  dailyLimit: "You can write 10 posts a day on other profiles. Try again tomorrow.",
  writerPrivate:
    "Your profile is set to “Only me”, so others couldn't see who wrote. Change it in Privacy to write here.",
  /** The part of the sentence above that is a link. */
  writerPrivateLink: "Change it in Privacy",
} as const;

/** NOT approved yet. */
export const PROFILE_POSTS_PROPOSED_COPY = {
  linkedGone: "That post is no longer available.",
  loading: "Loading posts",
  loadFailed: "Couldn't load these posts. Try again in a moment.",
  loadSignIn: "Sign in to see these posts.",
  loadTooFast: "Loading too fast. Give it a moment and try again.",
  loadDenied: "You can't see these posts.",
  /** Under the last post, as "End of the wall." on Activity. */
  end: "End of the posts.",
  switchLabel: "Posts on your profile",
  switchBlurb: "@somebody wrote on your profile.",
  staffKind: "Post on a profile",
} as const;
