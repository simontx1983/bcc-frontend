/**
 * Which picture addresses count as a BCC upload (`wpUploadHref`): the only
 * pictures an article's text may load. Judged on the parsed address, and
 * the parsed address is what comes back.
 */

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.bluecollarcrypto.io" } }));

const { wpUploadHref } = await import("@/lib/media");

const UPLOAD = "https://cms.bluecollarcrypto.io/wp-content/uploads/2026/12/x.png";

describe("wpUploadHref takes a BCC upload", () => {
  it.each([
    ["the WordPress host", UPLOAD],
    ["plain http", "http://cms.bluecollarcrypto.io/wp-content/uploads/x.jpg"],
    ["the apex, on older rows", "https://bluecollarcrypto.io/wp-content/uploads/x.webp"],
    ["staging", "https://stage.bluecollarcrypto.io/wp-content/uploads/x.gif"],
    ["a space in the name", "https://cms.bluecollarcrypto.io/wp-content/uploads/my%20photo.png"],
  ])("%s", (_label, url) => {
    expect(wpUploadHref(url)).toBe(url);
  });

  it("gives back the parsed address, not the typed one", () => {
    expect(wpUploadHref("HTTPS://CMS.BlueCollarCrypto.io:443/wp-content/uploads/a/../x.png")).toBe(
      "https://cms.bluecollarcrypto.io/wp-content/uploads/x.png",
    );
    // The parser reads a backslash as a slash and drops tabs and newlines.
    expect(wpUploadHref("https:\\\\cms.bluecollarcrypto.io\\wp-content\\uploads\\x.png")).toBe(
      "https://cms.bluecollarcrypto.io/wp-content/uploads/x.png",
    );
    expect(wpUploadHref("https://cms.blue\tcollarcrypto.io/wp-content/up\nloads/x.png")).toBe(
      "https://cms.bluecollarcrypto.io/wp-content/uploads/x.png",
    );
  });
});

describe("wpUploadHref refuses everything else", () => {
  it.each([
    ["another site", "https://evil.com/wp-content/uploads/x.png"],
    ["our host as a subdomain of another", "https://cms.bluecollarcrypto.io.evil.com/wp-content/uploads/x.png"],
    ["our host in another site's path", "https://evil.com/cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["our host inside a longer name", "https://evilcms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["our host with a trailing dot", "https://cms.bluecollarcrypto.io./wp-content/uploads/x.png"],
    ["our host as the user name", "https://cms.bluecollarcrypto.io@evil.com/wp-content/uploads/x.png"],
    ["our host as the user name, encoded backslash", "https://cms.bluecollarcrypto.io%5C@evil.com/wp-content/uploads/x.png"],
    ["another host before a backslash", "https://evil.com\\@cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["a tab that hides the real host", "https://cms.bluecollarcrypto.io\t.evil.com/wp-content/uploads/x.png"],
    ["a user name", "https://user@cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["a password", "https://user:pw@cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["another port", "https://cms.bluecollarcrypto.io:8443/wp-content/uploads/x.png"],
    ["protocol-relative, another site", "//evil.com/wp-content/uploads/x.png"],
    ["protocol-relative, our host", "//cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["a relative path", "/wp-content/uploads/x.png"],
    ["data:", "data:image/png;base64,AAAA"],
    ["javascript:", "javascript:alert(1)"],
    ["blob:", "blob:https://cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["ftp:", "ftp://cms.bluecollarcrypto.io/wp-content/uploads/x.png"],
    ["another folder", "https://cms.bluecollarcrypto.io/wp-content/plugins/x.png"],
    ["a folder that only starts the same", "https://cms.bluecollarcrypto.io/wp-content/uploads-old/x.png"],
    ["a page of the site", "https://cms.bluecollarcrypto.io/wp-admin/admin-ajax.php"],
    ["dot segments out of uploads", "https://cms.bluecollarcrypto.io/wp-content/uploads/../../wp-admin/x.png"],
    ["encoded dot segments", "https://cms.bluecollarcrypto.io/wp-content/uploads/%2e%2e/%2E%2E/wp-admin/x.png"],
    ["encoded slashes", "https://cms.bluecollarcrypto.io/wp-content/uploads/..%2f..%2Fwp-admin/x.png"],
    ["encoded backslashes", "https://cms.bluecollarcrypto.io/wp-content/uploads/..%5c..%5Cwp-admin/x.png"],
    ["a broken escape", "https://cms.bluecollarcrypto.io/wp-content/uploads/%E0%A4%A.png"],
    ["an SVG", "https://cms.bluecollarcrypto.io/wp-content/uploads/x.svg"],
    ["an SVG in capitals", "https://cms.bluecollarcrypto.io/wp-content/uploads/x.SVG?v=1"],
    ["an SVG spelled with an escape", "https://cms.bluecollarcrypto.io/wp-content/uploads/x.sv%67"],
    ["nothing", ""],
  ])("%s", (_label, url) => {
    expect(wpUploadHref(url)).toBeNull();
  });
});
