import { describe, expect, it } from "vitest";
import {
  evaluateBotAccess,
  evaluatePathAccess,
  parseRobotsTxt,
  robotsPatternMatches,
} from "../src/robots.js";

describe("parseRobotsTxt", () => {
  it("parses user-agent groups, allow/disallow rules, and sitemaps", () => {
    const parsed = parseRobotsTxt(`
# comment
User-agent: GPTBot
Disallow: /private
Allow: /private/public

User-agent: *
Disallow:

Sitemap: https://example.com/sitemap.xml
Sitemap: https://example.com/news.xml
`);

    expect(parsed.sitemaps).toEqual([
      "https://example.com/sitemap.xml",
      "https://example.com/news.xml",
    ]);
    expect(parsed.groups).toHaveLength(2);
    expect(parsed.groups[0]?.userAgents).toEqual(["GPTBot"]);
    expect(parsed.groups[0]?.rules).toEqual([
      { type: "disallow", path: "/private" },
      { type: "allow", path: "/private/public" },
    ]);
    expect(parsed.groups[1]?.userAgents).toEqual(["*"]);
  });

  it("starts a new group after rules when another user-agent appears", () => {
    const parsed = parseRobotsTxt(`
User-agent: ClaudeBot
User-agent: Claude-User
Disallow: /tmp
User-agent: *
Allow: /
`);
    expect(parsed.groups).toHaveLength(2);
    expect(parsed.groups[0]?.userAgents).toEqual(["ClaudeBot", "Claude-User"]);
    expect(parsed.groups[1]?.userAgents).toEqual(["*"]);
  });
});

describe("robotsPatternMatches", () => {
  it("matches prefixes, wildcards, and end anchors", () => {
    expect(robotsPatternMatches("/foo", "/foo")).toBe(true);
    expect(robotsPatternMatches("/foo", "/foo/bar")).toBe(true);
    expect(robotsPatternMatches("/foo", "/bar")).toBe(false);
    expect(robotsPatternMatches("/*.pdf$", "/docs/file.pdf")).toBe(true);
    expect(robotsPatternMatches("/*.pdf$", "/docs/file.pdf?x=1")).toBe(false);
    expect(robotsPatternMatches("/fish*.php", "/fishheads.php")).toBe(true);
    expect(robotsPatternMatches("/fish*.php", "/fishheads.php.bak")).toBe(true);
    expect(robotsPatternMatches("/fish*.php$", "/fishheads.php.bak")).toBe(false);
  });
});

describe("evaluatePathAccess", () => {
  it("uses the longest matching rule", () => {
    const result = evaluatePathAccess(
      [
        { type: "disallow", path: "/" },
        { type: "allow", path: "/public" },
      ],
      "/public/index.html",
    );
    expect(result.decision).toBe("allow");
    expect(result.matchedRule).toEqual({ type: "allow", path: "/public" });
  });

  it("prefers Allow when matching rules have the same length", () => {
    const result = evaluatePathAccess(
      [
        { type: "disallow", path: "/page" },
        { type: "allow", path: "/page" },
      ],
      "/page",
    );
    expect(result.decision).toBe("allow");
  });

  it("treats an empty Disallow as allow-all", () => {
    const result = evaluatePathAccess([{ type: "disallow", path: "" }], "/");
    expect(result.decision).toBe("allow");
    expect(result.matchedRule).toBeNull();
  });
});

describe("evaluateBotAccess", () => {
  const parsed = parseRobotsTxt(`
User-agent: *
Disallow: /

User-agent: GPTBot
Allow: /
Disallow: /secret

User-agent: ClaudeBot
Disallow: /
`);

  it("lets a specific bot override the wildcard group", () => {
    const gpt = evaluateBotAccess(parsed, "GPTBot", "/");
    expect(gpt.explicit).toBe(true);
    expect(gpt.decision).toBe("allow");

    const secret = evaluateBotAccess(parsed, "GPTBot", "/secret/doc");
    expect(secret.decision).toBe("disallow");
  });

  it("falls back to * when the bot has no explicit group", () => {
    const perplexity = evaluateBotAccess(parsed, "PerplexityBot", "/");
    expect(perplexity.explicit).toBe(false);
    expect(perplexity.matchedUserAgent).toBe("*");
    expect(perplexity.decision).toBe("disallow");
  });

  it("honors an explicit disallow for a named bot", () => {
    const claude = evaluateBotAccess(parsed, "ClaudeBot", "/");
    expect(claude.explicit).toBe(true);
    expect(claude.decision).toBe("disallow");
  });

  it("matches user-agent tokens case-insensitively", () => {
    const mixed = parseRobotsTxt(`
User-agent: gptbot
Disallow: /
`);
    expect(evaluateBotAccess(mixed, "GPTBot", "/").decision).toBe("disallow");
  });
});
