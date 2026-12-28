// Did the parts together run every test file exactly once?
//
//   node .github/scripts/test-parts.mjs <folder with 1-of-4.json, 2-of-4.json, …>
//
// Each part leaves vitest's JSON report. This compares the files in them with
// the test files in the repository, so a file in no part, or in two, is red.
// Vitest's own split can't lose a file today; this is what notices if a new
// version, an option or a changed `include` ever does.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const folder = process.argv[2] ?? "test-parts";
const problems = [];

const reports = readdirSync(folder).sort();
const totals = new Set();
const seen = new Set();
const ranIn = new Map();
let tests = 0;

for (const report of reports) {
  const name = /^(\d+)-of-(\d+)\.json$/.exec(report);
  if (!name) {
    problems.push(`${report} is not a report of a part`);
    continue;
  }
  seen.add(Number(name[1]));
  totals.add(Number(name[2]));

  const { success, testResults } = JSON.parse(readFileSync(join(folder, report), "utf8"));
  if (success !== true) problems.push(`${report} is not a passed run`);
  for (const file of testResults) {
    const path = file.name.replaceAll("\\", "/").replace(/^.*?\/(?=src\/)/, "");
    ranIn.set(path, [...(ranIn.get(path) ?? []), name[1]]);
    // Skipped tests are in the report too, and a part that skips all is green.
    const passed = file.assertionResults.filter(({ status }) => status === "passed").length;
    if (passed === 0) problems.push(`${path}: not one test passed`);
    tests += passed;
  }
  console.log(`part ${name[1]} of ${name[2]}: ${testResults.length} files`);
}

const [total = 0] = totals;
if (totals.size !== 1) problems.push(`the reports name ${totals.size} different numbers of parts`);
for (let part = 1; part <= total; part++) {
  if (!seen.has(part)) problems.push(`part ${part} of ${total} left no report (older than 7 days? start all jobs again)`);
}

// The same files as `include` in vitest.config.ts.
const files = execFileSync("git", ["ls-files", "-z", "src"], { encoding: "utf8" })
  .split("\0")
  .filter((path) => /\.(test|spec)\.tsx?$/.test(path));
if (files.length === 0) problems.push("no test files in src");

for (const path of files) if (!ranIn.has(path)) problems.push(`${path} ran in no part`);
for (const [path, parts] of ranIn) {
  if (parts.length > 1) problems.push(`${path} ran ${parts.length} times (parts ${parts.join(", ")})`);
  if (!files.includes(path)) problems.push(`${path} ran but is not in the repository`);
}

for (const problem of problems) console.log(`::error::${problem}`);
if (problems.length > 0) process.exit(1);
console.log(`${files.length} test files, each ran exactly once; ${tests} tests passed`);
