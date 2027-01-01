import { describe, expect, it } from "vitest";
import { check } from "../src/check.js";
import { acceptOf, createMockFetch, SAMPLE_HTML, SAMPLE_LLMS, SAMPLE_ROBOTS, SAMPLE_SITEMAP } from "./helpers.js";

function healthyRoutes() {
  return {
    "https://example.com/robots.txt": {
      body: SAMPLE_ROBOTS,
      headers: { "content-type": "text/plain" },
    },
    "https://example.com/llms.txt": {
      body: SAMPLE_LLMS,
      headers: { "content-type": "text/markdown; charset=utf-8" },
    },
    "https://example.com/llms-full.txt": {
      body: `${SAMPLE_LLMS}\n\nFull corpus.`,
      headers: { "content-type": "text/plain" },
    },
    "https://example.com/sitemap.xml": {
      body: SAMPLE_SITEMAP,
      headers: { "content-type": "application/xml" },
    },
    "https://example.com/": (url: string, init?: RequestInit) => {
      const accept = acceptOf(init);
      if (accept.includes("text/markdown")) {
        return {
          body: "# Example\n\nMarkdown homepage.\n",
          headers: { "content-type": "text/markdown; charset=utf-8" },
        };
      }
      return {
        body: SAMPLE_HTML,
        headers: { "content-type": "text/html; charset=utf-8" },
      };
    },
  };
}

describe("check", () => {
  it("scores a well-prepared site at 100 using mocked HTTP", async () => {
    const result = await check("example.com", { fetch: createMockFetch(healthyRoutes()) });
    expect(result.url).toBe("https://example.com/");
    expect(result.score).toBe(100);
    expect(result.robots.bots.find((bot) => bot.bot === "GPTBot")?.decision).toBe("allow");
    expect(result.robots.bots.find((bot) => bot.bot === "OAI-AdsBot")?.purpose).toBe("ads");
    expect(result.robots.bots.find((bot) => bot.bot === "DuckAssistBot")?.vendor).toBe(
      "DuckDuckGo",
    );
    expect(result.llms.llmsTxt.hasH1).toBe(true);
    expect(result.markdown.negotiated).toBe(true);
    expect(result.discovery.canonical).toBe("https://example.com/");
    expect(result.findings.every((item) => item.status === "pass")).toBe(true);
  });

  it("reports blocked bots, missing llms.txt, and noindex from mocked responses", async () => {
    const fetch = createMockFetch({
      "https://shop.example/robots.txt": {
        body: "User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n",
        headers: { "content-type": "text/plain" },
      },
      "https://shop.example/llms.txt": { status: 404, body: "missing" },
      "https://shop.example/llms-full.txt": { status: 404, body: "missing" },
      "https://shop.example/sitemap.xml": { status: 404, body: "missing" },
      "https://shop.example/": {
        body: `<html><head><meta name="robots" content="noindex, noai"></head><body>Shop</body></html>`,
        headers: {
          "content-type": "text/html",
          "x-robots-tag": "noimageai",
        },
      },
      "https://shop.example/index.md": { status: 404, body: "missing" },
      "https://shop.example/index.html.md": { status: 404, body: "missing" },
    });

    const result = await check("https://shop.example/", { fetch, timeoutMs: 1000 });
    expect(result.score).toBeLessThan(70);
    expect(result.robots.bots.find((bot) => bot.bot === "GPTBot")?.decision).toBe("disallow");
    expect(result.robots.bots.find((bot) => bot.bot === "ClaudeBot")?.decision).toBe("allow");
    expect(result.robots.bots.find((bot) => bot.bot === "ChatGPT-User")?.honorsRobotsTxt).toBe(
      false,
    );
    expect(result.llms.llmsTxt.present).toBe(false);
    expect(result.discovery.noindex).toBe(true);
    expect(result.discovery.noai).toBe(true);
    expect(result.discovery.noimageai).toBe(true);
    expect(result.findings.some((item) => item.status === "fail")).toBe(true);
  });

  it("treats a missing robots.txt as default allow", async () => {
    const routes = healthyRoutes();
    const fetch = createMockFetch({
      ...routes,
      "https://example.com/robots.txt": { status: 404, body: "missing" },
    });
    const result = await check("https://example.com/", { fetch });
    expect(result.robots.status).toBe(404);
    expect(result.robots.bots.every((bot) => bot.decision === "allow")).toBe(true);
    expect(result.findings.find((item) => item.id === "robots.fetch")?.status).toBe("warn");
  });
});
