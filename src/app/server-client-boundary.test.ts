/**
 * The server/client boundary, for every server file in the app.
 *
 * Only `next build` / `next dev` / the live server can see this boundary.
 * tsc, lint and vitest (jsdom has no boundary) stay green while it breaks.
 * It has broken three times:
 *   - #430: a server-rendered shell imported helpers from a client card
 *     component. The fix moved them to hook-free `.ts` modules.
 *   - /communities: the server page called `withActiveCount()` from the
 *     `"use client"` SectionTabs module. On the server an export of a
 *     client module is only a reference, so calling it threw and every
 *     /communities view answered 500. The fix moved it to
 *     `components/ui/section-tab-counts.ts`.
 *   - /onboarding?step=…: the server page called `isValidStep()` from the
 *     `"use client"` wizard. The fix moved it to `lib/onboarding/steps.ts`.
 *
 * The scan parses with the TypeScript compiler. It starts at every Next.js
 * entry file under src/app that isn't `"use client"` (page, layout, route
 * and the rest). It follows imports, `export … from` re-exports and
 * dynamic `import()` (`@/` and relative; type-only ones are skipped)
 * through every module without the directive. Each module it reaches is
 * server code, and two rules apply:
 *   A. From a `"use client"` module, server code imports or re-exports
 *      only components, to render them: PascalCase names. A function,
 *      hook, constant or `*` fails, even one only passed on as a prop.
 *      Move it to a plain module instead.
 *   B. Server code calls no hooks (`useX(`). Next refuses those in the
 *      server graph.
 *
 * Limit: a PascalCase name is trusted to be a component.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SRC = resolve(ROOT, "src");

const ENTRY =
  /^(page|layout|template|not-found|default|loading|route|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest)\.tsx?$/;

const read = (p: string) => readFileSync(p, "utf-8");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const parse = (src: string) => ts.createSourceFile("x.tsx", src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

/** One value name an import or re-export brings in. */
interface Imported {
  name: string;
  kind: "default" | "named" | "namespace";
}

interface Edge {
  spec: string;
  names: Imported[];
}

/** A `"use client"` directive in the prologue: before any other statement. */
function isClientModule(src: string): boolean {
  for (const st of parse(src).statements) {
    if (!ts.isExpressionStatement(st) || !ts.isStringLiteral(st.expression)) return false;
    if (st.expression.text === "use client") return true;
  }
  return false;
}

/** The module's imports, `export … from` and `import()`, minus type-only names. */
function edges(src: string): Edge[] {
  const sf = parse(src);
  const out: Edge[] = [];
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      const clause = st.importClause;
      if (clause?.isTypeOnly === true) continue;
      const names: Imported[] = [];
      if (clause?.name !== undefined) names.push({ name: clause.name.text, kind: "default" });
      const bindings = clause?.namedBindings;
      if (bindings !== undefined && ts.isNamespaceImport(bindings)) names.push({ name: "*", kind: "namespace" });
      else if (bindings !== undefined) {
        for (const el of bindings.elements) {
          if (!el.isTypeOnly) names.push({ name: (el.propertyName ?? el.name).text, kind: "named" });
        }
      }
      out.push({ spec: st.moduleSpecifier.text, names });
    } else if (ts.isExportDeclaration(st) && st.moduleSpecifier !== undefined && ts.isStringLiteral(st.moduleSpecifier)) {
      if (st.isTypeOnly) continue;
      const clause = st.exportClause;
      const names: Imported[] =
        clause !== undefined && ts.isNamedExports(clause)
          ? clause.elements
              .filter((el) => !el.isTypeOnly)
              .map((el) => ({ name: (el.propertyName ?? el.name).text, kind: "named" as const }))
          : [{ name: "*", kind: "namespace" }];
      out.push({ spec: st.moduleSpecifier.text, names });
    }
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0];
      if (arg !== undefined && ts.isStringLiteral(arg)) out.push({ spec: arg.text, names: [] });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/** A component name: starts upper-case and isn't an ALL_CAPS constant. */
const isComponentName = (name: string) => /^[A-Z]/.test(name) && /[a-z]/.test(name);

/** Rule A for one edge into a client module: the names server code may not take. */
const forbiddenFromClient = (names: Imported[]) =>
  names.filter((n) => n.kind === "namespace" || !isComponentName(n.name)).map((n) => n.name);

/** Rule B: the hooks a module calls, as `useX(` or `React.useX(`. */
function hookCalls(src: string): string[] {
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isIdentifier(callee)
        ? callee.text
        : ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : "";
      if (/^use[A-Z]/.test(name)) out.push(name);
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(src));
  return out;
}

function resolveSpec(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null; // a package
  for (const p of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (/\.tsx?$/.test(p) && existsSync(p) && statSync(p).isFile()) return p;
  }
  return null; // css, json, images
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function scan() {
  const entries = walk(join(SRC, "app")).filter((p) => ENTRY.test(basename(p)) && !isClientModule(read(p)));
  const server = new Set<string>();
  const clientImports: string[] = [];
  const hooks: string[] = [];
  const queue = [...entries];
  while (queue.length > 0) {
    const file = queue.shift() as string;
    if (server.has(file)) continue;
    server.add(file);
    const src = read(file);
    for (const h of hookCalls(src)) hooks.push(`${rel(file)} calls ${h}()`);
    for (const { spec, names } of edges(src)) {
      const target = resolveSpec(file, spec);
      if (target === null) continue;
      if (isClientModule(read(target))) {
        for (const n of forbiddenFromClient(names)) {
          clientImports.push(`${rel(file)} takes ${n} from the client module ${rel(target)}`);
        }
      } else {
        queue.push(target);
      }
    }
  }
  return { entries, server: new Set([...server].map(rel)), clientImports, hooks };
}

const result = scan();

describe("the scanner sees what it must", () => {
  it("finds the directive only in the prologue", () => {
    expect(isClientModule('"use client";\nexport const a = 1;')).toBe(true);
    expect(isClientModule("/** doc */\n'use client';\n")).toBe(true);
    expect(isClientModule('"use strict";\n"use client";\n')).toBe(true);
    expect(isClientModule('import x from "y";\n"use client";\n')).toBe(false);
    expect(isClientModule('// says "use client" in prose\nexport {};')).toBe(false);
  });

  it("reads every import and re-export form, and drops type-only names", () => {
    const src = [
      'import { SectionTabs, withActiveCount, type SectionTab } from "@/components/ui/SectionTabs";',
      'import type { Route } from "next";',
      'import Link from "next/link";',
      'import * as All from "./all";',
      'import Def, { helper as h } from "./mixed";',
      "import {",
      "  A,",
      "  b,",
      '} from "./multi";',
      'import "./side-effect";',
      'export { isValidStep, Wizard as Default } from "./wizard";',
      'export * from "./barrel";',
      'export type { Step } from "./types";',
      'const Lazy = dynamic(() => import("./Lazy"));',
    ].join("\n");
    expect(edges(src)).toEqual([
      {
        spec: "@/components/ui/SectionTabs",
        names: [
          { name: "SectionTabs", kind: "named" },
          { name: "withActiveCount", kind: "named" },
        ],
      },
      { spec: "next/link", names: [{ name: "Link", kind: "default" }] },
      { spec: "./all", names: [{ name: "*", kind: "namespace" }] },
      {
        spec: "./mixed",
        names: [
          { name: "Def", kind: "default" },
          { name: "helper", kind: "named" },
        ],
      },
      {
        spec: "./multi",
        names: [
          { name: "A", kind: "named" },
          { name: "b", kind: "named" },
        ],
      },
      { spec: "./side-effect", names: [] },
      {
        spec: "./wizard",
        names: [
          { name: "isValidStep", kind: "named" },
          { name: "Wizard", kind: "named" },
        ],
      },
      { spec: "./barrel", names: [{ name: "*", kind: "namespace" }] },
      { spec: "./Lazy", names: [] },
    ]);
  });

  it("rule A lets components through and stops everything else", () => {
    const names: Imported[] = [
      { name: "SectionTabs", kind: "named" },
      { name: "withActiveCount", kind: "named" },
      { name: "useThing", kind: "named" },
      { name: "HALLS_TAB_HREF", kind: "named" },
      { name: "*", kind: "namespace" },
      { name: "Panel", kind: "default" },
    ];
    expect(forbiddenFromClient(names)).toEqual(["withActiveCount", "useThing", "HALLS_TAB_HREF", "*"]);
  });

  it("rule B finds hook calls, not hooks in comments or strings", () => {
    expect(hookCalls("const [a] = useState(0);\nconst p = usePathname ();\nReact.useEffect(() => {});")).toEqual([
      "useState",
      "usePathname",
      "useEffect",
    ]);
    expect(hookCalls('// useState(0) would break here\nconst s = "useRef(x)";\nconst x = use(promise);')).toEqual([]);
  });
});

describe("the scan reaches the real server code", () => {
  it("starts from the app's server entry files", () => {
    expect(result.entries.length).toBeGreaterThan(40);
    for (const p of ["src/app/(main)/(app)/communities/page.tsx", "src/app/(auth)/onboarding/page.tsx"]) {
      expect(result.server.has(p), p).toBe(true);
    }
  });

  it("reaches #430's server-rendered shell and its hook-free helper modules", () => {
    for (const p of [
      "src/components/groups/GroupDetailShell.tsx",
      "src/components/cards/card-face-stats.ts",
      "src/components/cards/community-access.ts",
    ]) {
      expect(result.server.has(p), p).toBe(true);
    }
  });

  it("#430's helper modules stay JSX-free and React-free", () => {
    for (const p of ["src/components/cards/card-face-stats.ts", "src/components/cards/community-access.ts"]) {
      expect(read(resolve(ROOT, p)), p).not.toMatch(/from "react"/);
    }
  });

  it("the client components stay client, and their pure helpers live outside them", () => {
    for (const p of [
      "src/components/cards/CardFrontFace.tsx",
      "src/components/ui/SectionTabs.tsx",
      "src/components/onboarding/OnboardingWizard.tsx",
    ]) {
      expect(isClientModule(read(resolve(ROOT, p))), p).toBe(true);
    }
    for (const p of ["src/components/ui/section-tab-counts.ts", "src/lib/onboarding/steps.ts"]) {
      expect(result.server.has(p), p).toBe(true);
    }
  });
});

describe("the boundary holds", () => {
  it("A: server code takes only components from client modules", () => {
    expect(result.clientImports).toEqual([]);
  });

  it("B: server code calls no hooks", () => {
    expect(result.hooks).toEqual([]);
  });
});
