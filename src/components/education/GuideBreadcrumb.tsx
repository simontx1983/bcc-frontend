/**
 * "Home / Education / <guide>": the breadcrumb of a page under Education.
 */

import { PageBreadcrumb, type Crumb } from "@/components/education/PageBreadcrumb";
import { EDUCATION_CRUMB, EDUCATION_PATH } from "@/lib/education/guides";

/** `guide` is the page under Education; leave it out on /education itself. */
export function GuideBreadcrumb({ guide }: { guide?: Crumb }) {
  const education = { name: EDUCATION_CRUMB, path: EDUCATION_PATH };
  return guide === undefined ? (
    <PageBreadcrumb current={education} />
  ) : (
    <PageBreadcrumb current={guide} parents={[education]} />
  );
}
