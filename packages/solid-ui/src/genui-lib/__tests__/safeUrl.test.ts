import { describe, expect, it } from "vitest";
import { httpUrl, safeUrl, toCssUrl } from "../../components/_shared/utils/safeUrl.js";

describe("safeUrl", () => {
  it.each([
    "https://example.org/a.png",
    "http://example.org/a.png",
    "HTTPS://EXAMPLE.ORG",
    "/images/a.png",
    "images/a.png",
    "./a.png",
    "#section",
    "?q=1",
  ])("allows %s", (url) => {
    expect(safeUrl(url)).toBe(url);
    expect(safeUrl(url, "image")).toBe(url);
    expect(safeUrl(url, "link")).toBe(url);
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    " \u0001javascript:alert(1)",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "blob:https://example.org/uuid",
    "ftp://example.org/a.png",
    "data:text/html;base64,PHNjcmlwdD4=",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,AAAA",
    "mailto:me@example.org",
    "//evil.example/x.png",
    "///evil.example/x.png",
    "\\\\evil.example\\x.png",
    "\\evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    " / /evil.example",
    // A control character other than tab, LF and CR is kept by URL parsers: this is a relative URL.
    "h\u0001ttps:/../../logout",
    "https:\u0001//example.org",
    "https://example.org/\u007F",
    "\u0000https://example.org",
  ])("rejects %s", (url) => {
    expect(safeUrl(url)).toBeUndefined();
  });

  it("rejects an address another origin could answer for, for links as well", () => {
    for (const url of ["//evil.example", "/\\evil.example", "\\\\evil.example"]) {
      expect(safeUrl(url, "link")).toBeUndefined();
      expect(safeUrl(url, "image")).toBeUndefined();
    }
  });

  it("rejects a control character inside the scheme for images and links alike", () => {
    for (const kind of ["image", "link"] as const) {
      expect(safeUrl("h\u0001ttps:/../../logout", kind)).toBeUndefined();
      expect(safeUrl("h\u000Bttps://example.org", kind)).toBeUndefined();
    }
  });

  it("still ignores the tab, newline and carriage return a URL parser removes", () => {
    expect(safeUrl("https://exa\tmple.org/a\nb")).toBe("https://exa\tmple.org/a\nb");
    expect(safeUrl("ja\tvascript:alert(1)")).toBeUndefined();
  });

  it("returns undefined for empty input", () => {
    expect(safeUrl(undefined)).toBeUndefined();
    expect(safeUrl(null)).toBeUndefined();
    expect(safeUrl("  ")).toBeUndefined();
  });

  it("trims the URL it returns", () => {
    expect(safeUrl("  https://example.org  ")).toBe("https://example.org");
  });

  it("accepts raster data:image/ URLs only for images", () => {
    for (const type of ["png", "jpeg", "jpg", "gif", "webp"]) {
      expect(safeUrl(`data:image/${type};base64,AAAA`, "image")).toBe(
        `data:image/${type};base64,AAAA`,
      );
    }
    expect(safeUrl("data:image/png;base64,AAAA", "link")).toBeUndefined();
    expect(safeUrl("data:image/svg+xml;base64,PHN2Zz4=", "image")).toBeUndefined();
    expect(safeUrl("data:text/html,<script>", "image")).toBeUndefined();
  });

  it("accepts mailto: only for links", () => {
    expect(safeUrl("mailto:me@example.org", "link")).toBe("mailto:me@example.org");
    expect(safeUrl("mailto:me@example.org", "image")).toBeUndefined();
  });
});

describe("httpUrl", () => {
  it("accepts only an absolute http(s) address", () => {
    expect(httpUrl("https://example.org/a")).toBe("https://example.org/a");
    expect(httpUrl("HTTP://example.org")).toBe("HTTP://example.org");
    for (const url of [
      "/relative",
      "#x",
      "mailto:me@example.org",
      "javascript:alert(1)",
      "",
      null,
    ]) {
      expect(httpUrl(url)).toBeUndefined();
    }
  });
});

describe("toCssUrl", () => {
  it("quotes a safe URL and escapes what could end the string", () => {
    expect(toCssUrl('https://example.org/a"b.png')).toBe('url("https://example.org/a\\22 b.png")');
  });

  it("returns undefined for an unsafe URL", () => {
    expect(toCssUrl("javascript:alert(1)")).toBeUndefined();
  });
});
