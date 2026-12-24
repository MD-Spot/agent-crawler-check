import { describe, expect, it } from "vitest";
import { parseArgs, runCli } from "../src/cli.js";
import type { CheckResult } from "../src/types.js";

function fakeResult(score: number): CheckResult {
  return {
    url: "https://example.com/",
    origin: "https://example.com",
    score,
    findings: [
      {
        id: "robots.fetch",
        category: "robots",
        status: "pass",
        message: "Fetched robots.txt",
        deduction: 0,
      },
    ],
    robots: {
      url: "https://example.com/robots.txt",
      fetched: true,
      status: 200,
      bytes: 10,
      parsed: { groups: [], sitemaps: [] },
      bots: [],
      targetPath: "/",
    },
    llms: {
      llmsTxt: {
        url: "https://example.com/llms.txt",
        present: true,
        status: 200,
        contentType: "text/plain",
        bytes: 40,
        looksLikeHtml: false,
        hasH1: true,
        hasBlockquote: true,
        markdownLinkCount: 1,
        title: "Example",
      },
      llmsFullTxt: {
        url: "https://example.com/llms-full.txt",
        present: false,
        status: 404,
        contentType: null,
        bytes: 0,
        looksLikeHtml: false,
        hasH1: false,
        hasBlockquote: false,
        markdownLinkCount: 0,
        title: null,
      },
    },
    markdown: {
      targetUrl: "https://example.com/",
      negotiated: false,
      negotiatedContentType: "text/html",
      negotiatedStatus: 200,
      alternateHref: null,
      alternateSource: null,
      markdownMirrorUrl: null,
      markdownMirrorFound: false,
    },
    discovery: {
      pageUrl: "https://example.com/",
      pageStatus: 200,
      sitemapUrl: "https://example.com/sitemap.xml",
      sitemapReachable: true,
      sitemapStatus: 200,
      sitemapSources: ["https://example.com/sitemap.xml"],
      canonical: "https://example.com/",
      robotsMeta: [],
      xRobotsTag: [],
      noindex: false,
      noai: false,
      noimageai: false,
    },
  };
}

describe("parseArgs", () => {
  it("parses flags and the target URL", () => {
    const args = parseArgs([
      "https://example.com",
      "--json",
      "--fail-below",
      "70",
      "--timeout",
      "2500",
      "--user-agent",
      "TestAgent/1.0",
    ]);
    expect(args.url).toBe("https://example.com");
    expect(args.json).toBe(true);
    expect(args.failBelow).toBe(70);
    expect(args.timeoutMs).toBe(2500);
    expect(args.userAgent).toBe("TestAgent/1.0");
  });

  it("rejects an out-of-range fail-below value", () => {
    expect(() => parseArgs(["https://example.com", "--fail-below", "120"])).toThrow(
      /between 0 and 100/,
    );
  });
});

describe("runCli", () => {
  it("prints JSON and exits 1 when the score is below the threshold", async () => {
    let stdout = "";
    let stderr = "";
    const code = await runCli(
      ["https://example.com", "--json", "--fail-below", "80"],
      {
        stdout: { write: (chunk) => { stdout += chunk; } },
        stderr: { write: (chunk) => { stderr += chunk; } },
      },
      async () => fakeResult(42),
    );

    expect(code).toBe(1);
    expect(JSON.parse(stdout).score).toBe(42);
    expect(stderr).toMatch(/below --fail-below 80/);
  });

  it("prints a terminal report by default", async () => {
    let stdout = "";
    const code = await runCli(
      ["https://example.com"],
      {
        stdout: { write: (chunk) => { stdout += chunk; } },
        stderr: { write: () => undefined },
      },
      async () => fakeResult(91),
    );
    expect(code).toBe(0);
    expect(stdout).toMatch(/Score/);
    expect(stdout).toMatch(/91\/100/);
  });

  it("returns exit code 2 when the URL is missing", async () => {
    let stderr = "";
    const code = await runCli(
      [],
      {
        stdout: { write: () => undefined },
        stderr: { write: (chunk) => { stderr += chunk; } },
      },
      async () => fakeResult(100),
    );
    expect(code).toBe(2);
    expect(stderr).toMatch(/URL or domain is required/);
  });
});
