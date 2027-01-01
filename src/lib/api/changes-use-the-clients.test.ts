/**
 * Every request that changes something goes through `bccFetchAsClient` or
 * `bccTrustFetch`, which send it only as the member this tab shows. The ones
 * that don't are listed here with the reason.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const CLIENTS = new Set(["bccFetchAsClient", "bccTrustFetch"]);

/** file + function → why it doesn't ask the client's question. */
const EXCEPTIONS: Readonly<Record<string, string>> = {
  // Before anybody is signed in.
  "src/lib/api/auth-endpoints.ts loginWithIdentifier": "signing in",
  "src/lib/api/auth-endpoints.ts verify2fa": "signing in",
  "src/lib/api/auth-endpoints.ts resend2faCode": "signing in",
  "src/lib/api/auth-endpoints.ts oauthComplete": "signing in",
  "src/lib/api/auth-endpoints.ts signup": "signing up",
  "src/lib/api/auth-endpoints.ts getPublicWalletNonce": "signing in or up",
  "src/lib/api/auth-endpoints.ts walletSignup": "signing up",
  "src/lib/api/auth-endpoints.ts verifyEmail": "a link names its account; a code goes through the client",
  "src/lib/api/auth-endpoints.ts resendVerification": "by handle, for somebody who could not sign in; an address goes through the client",
  "src/lib/api/auth-endpoints.ts requestPasswordReset": "names the address itself",
  "src/lib/api/auth-endpoints.ts confirmPasswordReset": "the link belongs to one account",
  // Ends or renews one sign-in: the bearer it is given is the point.
  "src/lib/api/auth-endpoints.ts logoutToken": "ends the bearer it is given",
  "src/lib/auth/discard-token.ts discardToken": "ends the bearer it is given",
  "src/lib/api/push-endpoints.ts deletePushSubscription": "part of signing out, with the bearer that ends",
  "src/lib/api/client.ts tryRefresh": "renews the bearer it is given",
  // Asks the same question itself.
  "src/lib/api/account-endpoints.ts deleteAccount": "asks bearerForRequest({ onlyAsShownMember: true })",
  "src/lib/api/post-view-endpoints.ts send": "counts a view; holds it back when another member is signed in, and never renews or ends a sign-in",
  // Not from this tab to our API as a member.
  "src/lib/auth.ts callBccAuth": "our server, signing in",
  "src/lib/auth.ts askBccOauth": "our server, signing in",
  "src/lib/auth/session-update.ts writeSessionBearer": "next-auth's own session",
  "src/app/api/internal/cron/indexer-tick/route.ts GET": "our server, no member",
  "src/lib/no-more-messages/save.ts saveCode": "our server, no member",
};

function functionName(node: ts.Node): string {
  for (let n: ts.Node | undefined = node.parent; n !== undefined; n = n.parent) {
    if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) && n.name !== undefined) return n.name.getText();
  }
  return "-";
}

/**
 * Calls handed `{ method: … }` with anything but "GET", in place or through a
 * variable, and requests whose method is only known when they run.
 */
function changes(file: string, text: string): { where: string; callee: string }[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: { where: string; callee: string }[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) && node.name.getText() === "method") {
      let up: ts.Node = node.parent;
      while (ts.isObjectLiteralExpression(up) || ts.isSpreadAssignment(up) || ts.isParenthesizedExpression(up) || ts.isConditionalExpression(up)) up = up.parent;
      const callee = ts.isCallExpression(up) ? up.expression.getText(source) : `not in a call: ${ts.SyntaxKind[up.kind]}`;
      const known = ts.isPropertyAssignment(node) && ts.isStringLiteral(node.initializer) ? node.initializer.text : null;
      if (known !== null ? /^(POST|PATCH|PUT|DELETE)$/i.test(known) : /fetch(AsClient)?$/i.test(callee)) {
        found.push({ where: `${file} ${functionName(node)}`, callee });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const FILES = execFileSync(
  "git",
  ["grep", "-lw", "method", "--", "src", ":!*.test.ts", ":!*.test.tsx", ":!src/test-support"],
  { encoding: "utf-8" },
).split(/\r?\n/).filter((f) => /\.tsx?$/.test(f));

describe("every request that changes something is sent only as the member shown", () => {
  const all = FILES.flatMap((f) => changes(f, readFileSync(f, "utf-8")));
  const around = all.filter((c) => !CLIENTS.has(c.callee));

  it("goes through one of the two clients, or is listed with a reason", () => {
    expect(all.length).toBeGreaterThanOrEqual(130);
    expect([...new Set(around.map((c) => c.where))].sort()).toEqual(Object.keys(EXCEPTIONS).sort());
  });

  it("notices one that goes around them", () => {
    const bad = `
      function a() { return bccFetch("x", { method: "POST", token }); }
      function b() { const init = { method: "DELETE" }; return fetch("x", init); }
      function c() { return bccFetchAsClient("x", { method: "PATCH" }); }
      function d() { return bccFetch("x", { method: "GET" }); }
      function e(add) { return bccFetch("x", { method: add ? "POST" : "DELETE" }); }
      function f(method) { return fetch("x", { method }); }
      function g(method) { return track("signed up", { method }); }
    `;
    expect(changes("f.ts", bad).map((c) => [c.where, CLIENTS.has(c.callee)])).toEqual([
      ["f.ts a", false],
      ["f.ts b", false],
      ["f.ts c", true],
      ["f.ts e", false],
      ["f.ts f", false],
    ]);
  });
});
