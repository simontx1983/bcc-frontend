import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const indexable = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => indexable.value }));

import { StructuredData } from "@/components/seo/StructuredData";

afterEach(() => {
  indexable.value = true;
});

describe("StructuredData", () => {
  it("writes one escaped ld+json block on the indexable deployment", () => {
    const { container } = render(<StructuredData graph={{ "@type": "Thing", name: `</${"script"}>` }} />);
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.innerHTML).toContain("\\u003c/script\\u003e");
    expect(JSON.parse(scripts[0]?.innerHTML ?? "")).toEqual({ "@type": "Thing", name: `</${"script"}>` });
  });

  it("writes nothing off the indexable deployment", () => {
    indexable.value = false;
    const { container } = render(<StructuredData graph={{ "@type": "Thing" }} />);
    expect(container.innerHTML).toBe("");
  });

  it("writes nothing for a null graph", () => {
    const { container } = render(<StructuredData graph={null} />);
    expect(container.innerHTML).toBe("");
  });
});
