/**
 * The four faces of /no-more-messages, each a finished HTML page.
 *
 * Not a React page on purpose: our root layout loads the session, analytics,
 * error reports and the logo animation, and this page promises to do nothing
 * but its one job. No script, no cookie, no outside file. The dark look is
 * the site's own default (a visitor's saved theme needs a script to read).
 */

import { ACCENT, BG, BG_PANEL, EDGE, INK_HI, INK_MUTED, SAFETY } from "@/lib/og/palette";
import { SITE_NAME } from "@/lib/seo/page-metadata";

export type Face =
  | { kind: "ask"; code: string }
  | { kind: "done" }
  | { kind: "failed" }
  | { kind: "malformed" };

const EMAIL = "team@bluecollarcrypto.io";
const MAIL_LINK = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
const WRITE_TO_US = `Please write to ${MAIL_LINK} and we will stop.`;

const STYLE = `
*{box-sizing:border-box}
html{color-scheme:dark}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px 16px;background:${BG};color:${INK_HI};font:400 18px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.brand{display:flex;align-items:center;gap:10px;font:900 18px/1.1 Impact,"Arial Narrow",sans-serif;letter-spacing:.14em;text-transform:uppercase}
.brand img{display:block;width:56px;height:56px}
.brand span span{display:block;color:${ACCENT}}
.brand span span+span{color:${SAFETY}}
main{width:100%;max-width:480px;padding:32px 24px;background:${BG_PANEL};border:1px solid ${EDGE};border-top:4px solid ${SAFETY};border-radius:8px;text-align:center}
h1{margin:0;font-size:26px;line-height:1.25;overflow-wrap:break-word}
p{margin:16px 0 0;color:${INK_MUTED};overflow-wrap:break-word}
form{margin:24px 0 0}
button{width:100%;min-height:52px;padding:12px 20px;border:0;border-radius:6px;background:${ACCENT};color:${BG};font:inherit;font-weight:700;cursor:pointer}
a{color:${ACCENT}}
button:focus-visible,a:focus-visible{outline:3px solid ${INK_HI};outline-offset:3px}
`;

function parts(face: Face): { title: string; main: string } {
  switch (face.kind) {
    case "ask":
      return {
        title: "Stop messages",
        main: `<h1>Stop messages from ${SITE_NAME}?</h1>
<form method="post" action="/no-more-messages?c=${face.code}"><button type="submit">Do not contact me again</button></form>`,
      };
    case "done":
      return {
        title: "Done",
        main: `<h1>Done. We will not write to you again.</h1>
<p>Was this a mistake? Write to ${MAIL_LINK}.</p>`,
      };
    case "failed":
      return { title: "That did not work", main: `<h1>That did not work.</h1>\n<p>${WRITE_TO_US}</p>` };
    case "malformed":
      return { title: "Stop messages", main: `<h1>Stop messages from ${SITE_NAME}</h1>\n<p>${WRITE_TO_US}</p>` };
  }
}

/** `code` in an "ask" face must have passed isCode(). */
export function pageHtml(face: Face): string {
  const { title, main } = parts(face);
  const [first, second] = ["Blue Collar", "Crypto"];

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="${BG}">
<title>${title} · ${SITE_NAME}</title>
<link rel="icon" href="/icon.png">
<style>${STYLE}</style>
</head>
<body>
<div class="brand"><img src="/images/Blue_Collar_Crypto_Logo.png" alt="" width="56" height="56"><span><span>${first}</span> <span>${second}</span></span></div>
<main>
${main}
</main>
</body>
</html>
`;
}
