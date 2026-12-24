import { describe, expect, it } from "vitest";
import {
  findCanonical,
  findMarkdownAlternate,
  findMarkdownAlternateFromLinkHeader,
  findRobotsMeta,
  hasDirective,
  parseLinkHeader,
} from "../src/html.js";

const HTML = `<!doctype html>
<html>
  <head>
    <link href="/about.md" type="text/markdown" rel="alternate">
    <link rel="canonical" href="https://example.com/about">
    <meta content="noindex, noai" name="robots">
  </head>
</html>`;

describe("HTML discovery parsing", () => {
  it("finds canonical, markdown alternate, and robots meta regardless of attribute order", () => {
    expect(findCanonical(HTML)).toBe("https://example.com/about");
    expect(findMarkdownAlternate(HTML)).toBe("/about.md");
    expect(findRobotsMeta(HTML)).toEqual(["noindex, noai"]);
  });

  it("parses Link headers with markdown alternates", () => {
    const header =
      '</docs/page.md>; rel="alternate"; type="text/markdown", </docs/llms.txt>; rel="describedby"';
    const entries = parseLinkHeader(header);
    expect(entries).toHaveLength(2);
    expect(findMarkdownAlternateFromLinkHeader(header)).toBe("/docs/page.md");
  });

  it("detects noindex, noai, and noimageai directives", () => {
    expect(hasDirective(["noindex, noai"], "noindex")).toBe(true);
    expect(hasDirective(["noindex, noai"], "noai")).toBe(true);
    expect(hasDirective(["noimageai"], "noimageai")).toBe(true);
    expect(hasDirective(["index,follow"], "noindex")).toBe(false);
  });
});
