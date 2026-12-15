import { isIndexableEnvironment } from "@/lib/seo/indexing";
import { serializeJsonLd } from "@/lib/seo/person-jsonld";

/**
 * One JSON-LD block (F-675). Renders nothing for a null graph, and nothing
 * off the indexable deployment: the same gate as robots.txt, the noindex
 * meta and the profile's Person graph (`lib/seo/indexing`).
 *
 * Pre-escaped by serializeJsonLd: every <, >, & and line separator is a
 * \uXXXX sequence, so no closing script tag can survive from user text.
 */
export function StructuredData({ graph }: { graph: Record<string, unknown> | null }) {
  if (graph === null || !isIndexableEnvironment()) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }} />;
}
