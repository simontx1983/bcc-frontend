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
 *      Each component it imports is used only as a JSX tag (`<X …>`), as
 *      a bare prop value on another component (`<Y prop={X}>`, never on a
 *      DOM tag like `<div>`, which can't take a reference), in a type
 *      (`typeof X`, `implements X`), or passed on by an export. On the
 *      server it is only a reference, so anything that reaches into it
 *      fails: a call (`X()`), a member (`<X.Sub/>`, `X.displayName`), a
 *      class `extends X` (run when the class is defined), an argument, an
 *      assignment, `{X}` as a child.
 *   B. Server code calls no hooks (`useX(`). Next refuses those in the
 *      server graph.
 *
 * Limits: a PascalCase name is trusted to be a component. A component
 * that a server module re-exports (`export { X } from`) is checked by
 * name only; its uses in the files that import it from there aren't.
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
  /** The binding an import declares (`h` in `{ helper as h }`); null for a re-export. */
  local: string | null;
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
      if (clause?.name !== undefined) {
        names.push({ name: clause.name.text, kind: "default", local: clause.name.text });
      }
      const bindings = clause?.namedBindings;
      if (bindings !== undefined && ts.isNamespaceImport(bindings)) {
        names.push({ name: "*", kind: "namespace", local: bindings.name.text });
      } else if (bindings !== undefined) {
        for (const el of bindings.elements) {
          if (!el.isTypeOnly) {
            names.push({ name: (el.propertyName ?? el.name).text, kind: "named", local: el.name.text });
          }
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
              .map((el) => ({ name: (el.propertyName ?? el.name).text, kind: "named" as const, local: null }))
          : [{ name: "*", kind: "namespace", local: null }];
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

/** One reference to an imported component, and whether rule A allows it. */
interface ComponentUse {
  /** The code around the reference: `<Tabs.Panel />` reports `Tabs.Panel`. */
  use: string;
  line: number;
  ok: boolean;
}

/** `class A extends X`: the parser files it as a type, but it evaluates `X` when the class is defined. */
function isClassExtends(node: ts.Node): boolean {
  const clause = node.parent;
  return (
    ts.isExpressionWithTypeArguments(node) &&
    ts.isHeritageClause(clause) &&
    clause.token === ts.SyntaxKind.ExtendsKeyword &&
    (ts.isClassDeclaration(clause.parent) || ts.isClassExpression(clause.parent))
  );
}

/** Inside a type (`typeof X`, `ComponentProps<typeof X>`, `implements X`): erased, never run. */
function inType(node: ts.Node): boolean {
  let p = node.parent;
  while (ts.isQualifiedName(p)) p = p.parent;
  return ts.isTypeNode(p) && !isClassExtends(p);
}

/** A component element (`<Shell>`, `<Ns.Shell>`), not a DOM tag (`<div>`, `<svg:g>`), which can't take a reference. */
function isComponentTag(tag: ts.JsxTagNameExpression): boolean {
  if (ts.isJsxNamespacedName(tag)) return false;
  return !(ts.isIdentifier(tag) && /^[a-z]/.test(tag.text));
}

/** The identifier names something other than the binding: a member, a key, an attribute, the import itself. */
function isNotAReference(id: ts.Identifier): boolean {
  const p = id.parent;
  if (ts.isImportClause(p) || ts.isImportSpecifier(p) || ts.isNamespaceImport(p)) return true;
  if (ts.isPropertyAccessExpression(p)) return p.name === id;
  if (ts.isQualifiedName(p)) return p.right === id;
  return (
    (ts.isPropertyAssignment(p) ||
      ts.isJsxAttribute(p) ||
      ts.isPropertySignature(p) ||
      ts.isPropertyDeclaration(p) ||
      ts.isMethodDeclaration(p)) &&
    p.name === id
  );
}

/** The ways a client reference works in server code: rendered, passed as a prop, typed, or exported. */
function isAllowedUse(id: ts.Identifier): boolean {
  const p = id.parent;
  if ((ts.isJsxOpeningElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxClosingElement(p)) && p.tagName === id) {
    return true;
  }
  if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent) && p.expression === id) {
    // JsxAttribute › JsxAttributes › the opening or self-closing element.
    const element = p.parent.parent.parent;
    return isComponentTag(element.tagName);
  }
  if (ts.isExportSpecifier(p) || (ts.isExportAssignment(p) && p.expression === id)) return true;
  return inType(id);
}

/** The code to report for a failing use: the whole `extends X` clause or `prop={X}` attribute, else the parent. */
function reportedCode(id: ts.Identifier, sf: ts.SourceFile): string {
  const p = id.parent;
  if (isClassExtends(p)) return p.parent.getText(sf);
  if (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent)) return p.parent.getText(sf);
  return p.getText(sf);
}

/** Rule A, second half: every reference to `local` (a component imported from a client module) in `src`. */
function componentUses(src: string, local: string): ComponentUse[] {
  const sf = parse(src);
  const out: ComponentUse[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && node.text === local && !isNotAReference(node)) {
      const ok = isAllowedUse(node);
      out.push({
        use: ok ? local : reportedCode(node, sf),
        line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
        ok,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/** Rule A on one import from a client module: each reference to each component it takes. */
const clientComponentUses = (src: string, names: Imported[]): ComponentUse[] =>
  names
    .filter((n) => n.kind !== "namespace" && isComponentName(n.name) && n.local !== null)
    .flatMap((n) => componentUses(src, n.local as string));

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
  const clientUses: string[] = [];
  let allowedUses = 0;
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
        for (const u of clientComponentUses(src, names)) {
          if (u.ok) allowedUses += 1;
          else clientUses.push(`${rel(file)}:${u.line} uses \`${u.use}\`, a reference into the client module ${rel(target)}`);
        }
      } else {
        queue.push(target);
      }
    }
  }
  return { entries, server: new Set([...server].map(rel)), clientImports, clientUses, allowedUses, hooks };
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
          { name: "SectionTabs", kind: "named", local: "SectionTabs" },
          { name: "withActiveCount", kind: "named", local: "withActiveCount" },
        ],
      },
      { spec: "next/link", names: [{ name: "Link", kind: "default", local: "Link" }] },
      { spec: "./all", names: [{ name: "*", kind: "namespace", local: "All" }] },
      {
        spec: "./mixed",
        names: [
          { name: "Def", kind: "default", local: "Def" },
          { name: "helper", kind: "named", local: "h" },
        ],
      },
      {
        spec: "./multi",
        names: [
          { name: "A", kind: "named", local: "A" },
          { name: "b", kind: "named", local: "b" },
        ],
      },
      { spec: "./side-effect", names: [] },
      {
        spec: "./wizard",
        names: [
          { name: "isValidStep", kind: "named", local: null },
          { name: "Wizard", kind: "named", local: null },
        ],
      },
      { spec: "./barrel", names: [{ name: "*", kind: "namespace", local: null }] },
      { spec: "./Lazy", names: [] },
    ]);
  });

  it("rule A lets components through and stops everything else", () => {
    const names: Imported[] = [
      { name: "SectionTabs", kind: "named", local: "SectionTabs" },
      { name: "withActiveCount", kind: "named", local: "withActiveCount" },
      { name: "useThing", kind: "named", local: "useThing" },
      { name: "HALLS_TAB_HREF", kind: "named", local: "HALLS_TAB_HREF" },
      { name: "*", kind: "namespace", local: "All" },
      { name: "Panel", kind: "default", local: "Panel" },
    ];
    expect(forbiddenFromClient(names)).toEqual(["withActiveCount", "useThing", "HALLS_TAB_HREF", "*"]);
  });

  /** The rule A verdicts for `body`, in a file that imports Tabs from a client module. */
  const tabsUses = (body: string) => {
    const src = `import { Tabs } from "./client";\n${body}`;
    return clientComponentUses(src, edges(src)[0]?.names ?? []);
  };

  it("rule A: a component from a client module may be rendered, passed as a prop, typed or exported", () => {
    const allowed = [
      "const a = <Tabs />;",
      "const a = <Tabs items={x}>child</Tabs>;",
      "const a = <Shell icon={Tabs} />;",
      "const a = <Ns.Shell icon={Tabs} />;",
      "type P = React.ComponentProps<typeof Tabs>;",
      "class A implements Tabs {}",
      "interface I extends Tabs {}",
      "export default Tabs;",
      "export { Tabs };",
    ];
    for (const body of allowed) {
      const uses = tabsUses(body);
      expect(uses.length, body).toBeGreaterThan(0);
      expect(uses.filter((u) => !u.ok), body).toEqual([]);
    }
    // Other things that happen to be called Tabs aren't references to it.
    expect(tabsUses('const o = { Tabs: 1 }; o.Tabs; const a = <div data-x={o.Tabs} />;')).toEqual([]);
  });

  it("rule A: anything that reaches into the reference fails, with what it did and where", () => {
    const bad: Array<[string, string]> = [
      ["Tabs();", "Tabs()"],
      ["const a = <Tabs.Panel />;", "Tabs.Panel"],
      ['Tabs.displayName = "Tabs";', "Tabs.displayName"],
      ["const n = Tabs.displayName;", "Tabs.displayName"],
      ["render(Tabs);", "render(Tabs)"],
      ["const C = Tabs;", "C = Tabs"],
      ["const a = <div>{Tabs}</div>;", "{Tabs}"],
      ["const a = <Shell {...{ icon: Tabs }} />;", "icon: Tabs"],
      ["new Tabs();", "new Tabs()"],
      // A class's `extends` runs when the class is defined; `implements` (allowed) is a type.
      ["class A extends Tabs {}", "extends Tabs"],
      ["const C = class extends Tabs {};", "extends Tabs"],
      // A DOM tag can't take a reference as a prop; only a component can.
      ["const a = <div onClick={Tabs} />;", "onClick={Tabs}"],
      ["const a = <svg:g data={Tabs} />;", "data={Tabs}"],
    ];
    for (const [body, use] of bad) {
      expect(tabsUses(body), body).toEqual([{ use, line: 2, ok: false }]);
    }
  });

  it("rule A follows the local name of an aliased or default import", () => {
    const src = [
      'import Panel, { Wizard as W } from "./client";',
      "const a = <Panel />;",
      "W();",
      "const b = Panel.displayName;",
    ].join("\n");
    expect(clientComponentUses(src, edges(src)[0]?.names ?? [])).toEqual([
      { use: "Panel", line: 2, ok: true },
      { use: "Panel.displayName", line: 4, ok: false },
      { use: "W()", line: 3, ok: false },
    ]);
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

  it("A: and only renders them, passes them as props, types or exports them", () => {
    expect(result.clientUses).toEqual([]);
    // Not blind: the scan checked real uses (170 on main at #470).
    expect(result.allowedUses).toBeGreaterThan(100);
  });

  it("B: server code calls no hooks", () => {
    expect(result.hooks).toEqual([]);
  });
});
