import { describe, expect, it } from "vitest";
import { markdownMirrorCandidates, normalizeTargetUrl } from "../src/url.js";

describe("normalizeTargetUrl", () => {
  it("adds https when the protocol is omitted", () => {
    expect(normalizeTargetUrl("example.com").href).toBe("https://example.com/");
  });

  it("keeps an explicit path", () => {
    expect(normalizeTargetUrl("https://example.com/docs/page").href).toBe(
      "https://example.com/docs/page",
    );
  });

  it("rejects unsupported protocols", () => {
    expect(() => normalizeTargetUrl("ftp://example.com")).toThrow(/Unsupported protocol/);
  });
});

describe("markdownMirrorCandidates", () => {
  it("suggests .md mirrors for files, directories, and the site root", () => {
    expect(markdownMirrorCandidates(new URL("https://example.com/docs/page.html"))).toEqual([
      "https://example.com/docs/page.html.md",
      "https://example.com/docs/page.md",
    ]);
    expect(markdownMirrorCandidates(new URL("https://example.com/docs/"))).toEqual([
      "https://example.com/docs/index.md",
      "https://example.com/docs/index.html.md",
    ]);
    expect(markdownMirrorCandidates(new URL("https://example.com/"))).toEqual([
      "https://example.com/index.md",
      "https://example.com/index.html.md",
    ]);
  });
});
