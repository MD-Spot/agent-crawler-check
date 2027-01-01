import { describe, expect, it } from "vitest";
import {
  AI_CRAWLER_CATALOG,
  AI_CRAWLERS,
  getCrawlerInfo,
} from "../src/types.js";
import { auditBots, parseRobotsTxt } from "../src/robots.js";

const ORIGINAL_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Amazonbot",
  "Meta-ExternalAgent",
];

const ADDED_CRAWLERS = [
  "OAI-AdsBot",
  "Meta-ExternalFetcher",
  "Amzn-SearchBot",
  "Amzn-User",
  "Bytespider",
  "DuckAssistBot",
  "MistralAI-User",
  "Google-CloudVertexBot",
];

describe("AI crawler catalog", () => {
  it("keeps the original crawler names and adds verified candidates", () => {
    for (const name of ORIGINAL_CRAWLERS) {
      expect(AI_CRAWLERS).toContain(name);
    }
    for (const name of ADDED_CRAWLERS) {
      expect(AI_CRAWLERS).toContain(name);
    }
    expect(AI_CRAWLERS).toHaveLength(AI_CRAWLER_CATALOG.length);
  });

  it("records vendor, purpose, robots.txt behavior, and an official docs URL", () => {
    for (const crawler of AI_CRAWLER_CATALOG) {
      expect(crawler.vendor.length).toBeGreaterThan(0);
      expect([
        "training",
        "search-index",
        "user-triggered",
        "ads",
        "other",
      ]).toContain(crawler.purpose);
      expect(typeof crawler.honorsRobotsTxt).toBe("boolean");
      expect(crawler.docsUrl).toMatch(/^https:\/\//);
      expect(getCrawlerInfo(crawler.name)?.name).toBe(crawler.name);
    }
  });

  it("marks user-triggered fetchers that vendors say may ignore robots.txt", () => {
    expect(getCrawlerInfo("ChatGPT-User")?.honorsRobotsTxt).toBe(false);
    expect(getCrawlerInfo("Perplexity-User")?.honorsRobotsTxt).toBe(false);
    expect(getCrawlerInfo("Amzn-User")?.honorsRobotsTxt).toBe(false);
    expect(getCrawlerInfo("Meta-ExternalFetcher")?.honorsRobotsTxt).toBe(false);
    expect(getCrawlerInfo("Claude-User")?.honorsRobotsTxt).toBe(true);
    expect(getCrawlerInfo("MistralAI-User")?.honorsRobotsTxt).toBe(true);
  });

  it("attaches catalog metadata when auditing robots.txt", () => {
    const parsed = parseRobotsTxt("User-agent: *\nAllow: /\n");
    const bots = auditBots(parsed, "/");
    const searchBot = bots.find((bot) => bot.bot === "OAI-SearchBot");
    expect(searchBot?.vendor).toBe("OpenAI");
    expect(searchBot?.purpose).toBe("search-index");
    expect(searchBot?.honorsRobotsTxt).toBe(true);
    expect(bots.find((bot) => bot.bot === "*")?.purpose).toBeUndefined();
  });
});
