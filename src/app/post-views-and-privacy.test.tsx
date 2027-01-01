/**
 * Counting post views and the Privacy Policy go together: the switch
 * (`POST_VIEW_COUNTS_ON`) can't go on while the policy is silent about it,
 * and the policy can't describe a counting that is off.
 */

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import PrivacyPage from "@/app/(main)/(app)/(info)/privacy/page";
import { POST_VIEW_COUNTS_ON } from "@/lib/legal/post-view-counts";

afterEach(cleanup);

it("the Privacy Policy describes the counting of post views exactly while it is on", () => {
  const { container } = render(<PrivacyPage />);
  const policy = (container.textContent ?? "").replace(/\s+/g, " ");
  expect(policy).toContain("We collect the following categories of information");
  expect(/post views?|view counts?|views of (a|your) posts?/i.test(policy)).toBe(POST_VIEW_COUNTS_ON);
});
