// @vitest-environment node
//
// CI runs the unit tests in parts that run side by side. The required check
// must still mean "typecheck, lint, dead files and every test file passed".
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const files = execFileSync("git", ["ls-files", "-z", "src"], { encoding: "utf8" })
  .split("\0")
  .filter((path) => /\.(test|spec)\.tsx?$/.test(path));

type Report = { success: boolean; testResults: { name: string; assertionResults: { status: string }[] }[] };

const report = (paths: string[], more: Partial<Report> = {}): Report => ({
  success: true,
  testResults: paths.map((path) => ({
    name: `/home/runner/work/bcc-frontend/bcc-frontend/${path}`,
    assertionResults: [{ status: "passed" }, { status: "skipped" }],
  })),
  ...more,
});

describe("every test file runs in exactly one part", () => {
  let folder = "";
  const half = Math.ceil(files.length / 2);
  const first = files.slice(0, half);
  const second = files.slice(half);

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "test-parts-"));
  });
  afterEach(() => rmSync(folder, { recursive: true }));

  function check(reports: Record<string, Report>) {
    for (const [name, content] of Object.entries(reports)) {
      writeFileSync(join(folder, name), JSON.stringify(content));
    }
    const { status, stdout } = spawnSync(process.execPath, [".github/scripts/test-parts.mjs", folder], {
      encoding: "utf8",
    });
    return { green: status === 0, says: stdout };
  }

  it("is green when the parts add up to all of them", () => {
    const { green, says } = check({ "1-of-2.json": report(first), "2-of-2.json": report(second) });
    expect(says).toContain(`${files.length} test files, each ran exactly once; ${files.length} tests passed`);
    expect(green).toBe(true);
  });

  it.each<[string, Record<string, Report>, string]>([
    [
      "a file ran in no part",
      { "1-of-2.json": report(first.slice(1)), "2-of-2.json": report(second) },
      `${first[0]} ran in no part`,
    ],
    [
      "a file ran in two parts",
      { "1-of-2.json": report(first), "2-of-2.json": report([...second, first[0] ?? ""]) },
      `${first[0]} ran 2 times (parts 1, 2)`,
    ],
    ["a part left no report", { "1-of-2.json": report(files) }, "part 2 of 2 left no report"],
    [
      "the reports disagree about the number of parts",
      { "1-of-2.json": report(first), "2-of-3.json": report(second) },
      "2 different numbers of parts",
    ],
    [
      "a part did not pass",
      { "1-of-2.json": report(first, { success: false }), "2-of-2.json": report(second) },
      "1-of-2.json is not a passed run",
    ],
    [
      "a file ran without a test",
      {
        "1-of-2.json": report(first),
        "2-of-2.json": report(second.slice(1), {
          testResults: [...report(second.slice(1)).testResults, { name: `/x/${second[0]}`, assertionResults: [] }],
        }),
      },
      `${second[0]}: not one test passed`,
    ],
    [
      "every test of a file was skipped",
      {
        "1-of-2.json": report(first),
        "2-of-2.json": report(second.slice(1), {
          testResults: [
            ...report(second.slice(1)).testResults,
            { name: `/x/${second[0]}`, assertionResults: [{ status: "skipped" }, { status: "todo" }] },
          ],
        }),
      },
      `${second[0]}: not one test passed`,
    ],
    [
      "a file ran that is not in the repository",
      { "1-of-2.json": report([...first, "src/gone.test.ts"]), "2-of-2.json": report(second) },
      "src/gone.test.ts ran but is not in the repository",
    ],
    ["there are no reports at all", {}, "0 different numbers of parts"],
  ])("is red when %s", (_, reports, reason) => {
    const { green, says } = check(reports);
    expect(says).toContain(reason);
    expect(green).toBe(false);
  });
});

describe("the required check", () => {
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8").replaceAll("\r\n", "\n");
  const jobs = workflow.slice(workflow.indexOf("\njobs:\n"));
  const closing = jobs.slice(jobs.indexOf("\n  node:\n"));

  it("keeps its name, waits for every other job and always runs", () => {
    const names = [...jobs.matchAll(/^ {2}([\w-]+):$/gm)].map(([, name]) => name);
    expect(names.at(-1)).toBe("node");
    expect(closing).toContain(
      `\n  node:\n    name: Frontend — tsc · lint · vitest\n    needs: [${names.slice(0, -1).join(", ")}]\n    if: \${{ always() }}\n`,
    );
  });

  it("takes nothing but success, and then compares the lists", () => {
    expect(closing).toContain("CHECKS: ${{ needs.checks.result }}\n");
    expect(closing).toContain("TESTS: ${{ needs.tests.result }}\n");
    expect(closing).toContain(
      'if [ "$CHECKS" != "success" ] || [ "$TESTS" != "success" ]; then\n            echo "::error::Every job must end in success. See the one that did not."\n            exit 1\n          fi\n',
    );
    expect(closing).toContain("\n        run: node .github/scripts/test-parts.mjs test-parts\n");
  });

  it("runs every check it stands for, and none may fail unseen", () => {
    for (const command of ["npx tsc --noEmit", "npx next lint", "npx knip --include files"]) {
      expect(jobs).toContain(`\n        run: ${command}\n`);
    }
    // The whole command: one word more, such as -t, could skip most tests.
    expect(jobs).toContain(
      [
        "        run: >-",
        "          npx vitest run",
        "          --shard=${{ matrix.part }}/${{ strategy.job-total }}",
        "          --reporter=default --reporter=github-actions --reporter=json",
        "          --outputFile.json=test-parts/${{ matrix.part }}-of-${{ strategy.job-total }}.json",
        "",
        "      - name: Keep the list of what ran",
      ].join("\n"),
    );
    // A skipped step is green as well: the closing job's always() is the only condition.
    expect([...workflow.matchAll(/^[ -]*if:.*$/gm)].map(([line]) => line)).toEqual(["    if: ${{ always() }}"]);
    expect(workflow).not.toMatch(/continue-on-error|\|\| true/);
  });
});
