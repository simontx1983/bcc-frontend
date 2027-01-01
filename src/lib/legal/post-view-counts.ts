/**
 * Whether post views are counted and shown at all. Off: no view is sent, and
 * no count and no stats panel appear.
 *
 * ⛔ It may only go on together with new words in the Privacy Policy that the
 * owner has approved for it. There are none yet: the earlier paragraph
 * described a way of counting that is gone, so it was taken out. The new one
 * has to describe today's counting, including the counter that limits how
 * often one person is counted, and the policy gets a new date with it
 * (`LEGAL.effectiveDate.privacy`). `src/app/post-views-and-privacy.test.tsx`
 * fails while the switch and the policy disagree.
 *
 * The server has to count by then, too (its option `bcc_post_views_enabled`,
 * off by default). Being off here is what keeps the stats panel away: the
 * server answers it with the figures from before while it counts nothing, and
 * can't tell us that it is off.
 */
export const POST_VIEW_COUNTS_ON: boolean = false;
