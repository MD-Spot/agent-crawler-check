import { describe, expect, it } from "vitest";
import { defaultAllowBots } from "../src/robots.js";
import { scoreCheck } from "../src/score.js";
import type {
  DiscoveryAudit,
  LlmsAudit,
  LlmsFileAudit,
  MarkdownAudit,
  RobotsAudit,
} from "../src/types.js";

function llmsFile(overrides: Partial<LlmsFileAudit> = {}): LlmsFileAudit {
  return {
    url: "https://example.com/llms.txt",
    present: true,
    status: 200,
    contentType: "text/plain; charset=utf-8",
    bytes: 180,
    looksLikeHtml: false,
    hasH1: true,
    hasBlockquote: true,
    markdownLinkCount: 2,
    title: "Example",
    ...overrides,
  };
}

function healthy(): {
  robots: RobotsAudit;
  llms: LlmsAudit;
  markdown: MarkdownAudit;
  discovery: DiscoveryAudit;
} {
  return {
    robots: {
      url: "https://example.com/robots.txt",
      fetched: true,
      status: 200,
      bytes: 80,
      parsed: { groups: [{ userAgents: ["*"], rules: [{ type: "allow", path: "/" }] }], sitemaps: [] },
      bots: defaultAllowBots().map((bot) => ({
        ...bot,
        explicit: bot.bot === "*",
        matchedUserAgent: "*",
      })),
      targetPath: "/",
    },
    llms: {
      llmsTxt: llmsFile(),
      llmsFullTxt: llmsFile({ url: "https://example.com/llms-full.txt" }),
    },
    markdown: {
      targetUrl: "https://example.com/",
      negotiated: true,
      negotiatedContentType: "text/markdown",
      negotiatedStatus: 200,
      alternateHref: "https://example.com/index.md",
      alternateSource: "html",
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
      robotsMeta: ["index,follow"],
      xRobotsTag: [],
      noindex: false,
      noai: false,
      noimageai: false,
    },
  };
}

describe("scoreCheck", () => {
  it("returns 100 when every check passes", () => {
    const { score, findings } = scoreCheck(healthy());
    expect(score).toBe(100);
    expect(findings.every((item) => item.status === "pass")).toBe(true);
  });

  it("deducts for blocked AI crawlers and missing llms.txt", () => {
    const input = healthy();
    input.robots.bots = input.robots.bots.map((bot) =>
      bot.bot === "GPTBot" || bot.bot === "ClaudeBot"
        ? { ...bot, decision: "disallow", matchedRule: { type: "disallow", path: "/" } }
        : bot,
    );
    input.llms.llmsTxt = llmsFile({
      present: false,
      status: 404,
      bytes: 0,
      hasH1: false,
      hasBlockquote: false,
      markdownLinkCount: 0,
      title: null,
    });

    const { score, findings } = scoreCheck(input);
    expect(score).toBe(100 - 2 - 2 - 15);
    expect(findings.find((item) => item.id === "robots.bot.GPTBot")?.status).toBe("fail");
    expect(findings.find((item) => item.id === "llms.txt.present")?.status).toBe("fail");
    expect(findings.find((item) => item.id === "llms.txt.present")?.suggestion).toMatch(/llms\.txt/);
  });

  it("clamps the score at 0", () => {
    const input = healthy();
    input.robots.status = 503;
    input.robots.parsed = null;
    input.robots.bots = input.robots.bots.map((bot) => ({ ...bot, decision: "disallow" }));
    input.llms.llmsTxt = llmsFile({ present: false, status: 404, bytes: 0 });
    input.llms.llmsFullTxt = llmsFile({
      url: "https://example.com/llms-full.txt",
      present: false,
      status: 404,
      bytes: 0,
    });
    input.markdown.negotiated = false;
    input.markdown.alternateHref = null;
    input.markdown.alternateSource = null;
    input.discovery.pageStatus = 500;
    input.discovery.sitemapReachable = false;
    input.discovery.canonical = null;
    input.discovery.noindex = true;
    input.discovery.noai = true;

    const { score } = scoreCheck(input);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThan(50);
  });
});
