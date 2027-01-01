export type FindingStatus = "pass" | "warn" | "fail";

export type FindingCategory = "robots" | "llms" | "markdown" | "discovery";

export interface Finding {
  id: string;
  category: FindingCategory;
  status: FindingStatus;
  message: string;
  suggestion?: string;
  deduction: number;
}

export interface CheckOptions {
  timeoutMs?: number;
  userAgent?: string;
  fetch?: typeof fetch;
}

export interface FetchResult {
  requestedUrl: string;
  finalUrl: string;
  ok: boolean;
  status: number | null;
  headers: Record<string, string>;
  body: string;
  bytes: number;
  contentType: string | null;
  error?: string;
}

export interface RobotsRule {
  type: "allow" | "disallow";
  path: string;
}

export interface RobotsGroup {
  userAgents: string[];
  rules: RobotsRule[];
}

export interface ParsedRobots {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export type AccessDecision = "allow" | "disallow";

export type CrawlerPurpose =
  | "training"
  | "search-index"
  | "user-triggered"
  | "ads"
  | "other";

export interface AiCrawlerInfo {
  name: string;
  vendor: string;
  purpose: CrawlerPurpose;
  honorsRobotsTxt: boolean;
  summary: string;
  docsUrl: string;
}

export interface BotAccess {
  bot: string;
  explicit: boolean;
  matchedUserAgent: string | null;
  decision: AccessDecision;
  matchedRule: RobotsRule | null;
  vendor?: string;
  purpose?: CrawlerPurpose;
  honorsRobotsTxt?: boolean;
}

export interface RobotsAudit {
  url: string;
  fetched: boolean;
  status: number | null;
  error?: string;
  bytes: number;
  parsed: ParsedRobots | null;
  bots: BotAccess[];
  targetPath: string;
}

export interface LlmsFileAudit {
  url: string;
  present: boolean;
  status: number | null;
  error?: string;
  contentType: string | null;
  bytes: number;
  looksLikeHtml: boolean;
  hasH1: boolean;
  hasBlockquote: boolean;
  markdownLinkCount: number;
  title: string | null;
}

export interface LlmsAudit {
  llmsTxt: LlmsFileAudit;
  llmsFullTxt: LlmsFileAudit;
}

export interface MarkdownAudit {
  targetUrl: string;
  negotiated: boolean;
  negotiatedContentType: string | null;
  negotiatedStatus: number | null;
  alternateHref: string | null;
  alternateSource: "html" | "header" | null;
  markdownMirrorUrl: string | null;
  markdownMirrorFound: boolean;
}

export interface DiscoveryAudit {
  pageUrl: string;
  pageStatus: number | null;
  pageError?: string;
  sitemapUrl: string | null;
  sitemapReachable: boolean;
  sitemapStatus: number | null;
  sitemapSources: string[];
  canonical: string | null;
  robotsMeta: string[];
  xRobotsTag: string[];
  noindex: boolean;
  noai: boolean;
  noimageai: boolean;
}

export interface CheckResult {
  url: string;
  origin: string;
  score: number;
  findings: Finding[];
  robots: RobotsAudit;
  llms: LlmsAudit;
  markdown: MarkdownAudit;
  discovery: DiscoveryAudit;
}

export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_USER_AGENT =
  "agent-crawler-check/0.2.0 (+https://github.com/MD-Spot/agent-crawler-check)";

export const AI_CRAWLER_CATALOG = [
  {
    name: "GPTBot",
    vendor: "OpenAI",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "Crawls content that may be used to train OpenAI generative AI foundation models. Disallowing GPTBot signals that content should not be used for that training.",
    docsUrl: "https://developers.openai.com/api/docs/bots",
  },
  {
    name: "OAI-SearchBot",
    vendor: "OpenAI",
    purpose: "search-index",
    honorsRobotsTxt: true,
    summary:
      "Surfaces websites in ChatGPT search features. Sites opted out of OAI-SearchBot are not shown in ChatGPT search answers, though they can still appear as navigational links.",
    docsUrl: "https://developers.openai.com/api/docs/bots",
  },
  {
    name: "ChatGPT-User",
    vendor: "OpenAI",
    purpose: "user-triggered",
    honorsRobotsTxt: false,
    summary:
      "Fetches pages for certain user actions in ChatGPT and Custom GPTs. It is not used for automatic crawling. Because a user initiates the visit, robots.txt rules may not apply.",
    docsUrl: "https://developers.openai.com/api/docs/bots",
  },
  {
    name: "OAI-AdsBot",
    vendor: "OpenAI",
    purpose: "ads",
    honorsRobotsTxt: true,
    summary:
      "Validates the safety of landing pages submitted as ads on ChatGPT and may use landing-page content to decide when to show an ad. It only visits pages submitted as ads, and collected data is not used to train generative AI foundation models.",
    docsUrl: "https://developers.openai.com/api/docs/bots",
  },
  {
    name: "ClaudeBot",
    vendor: "Anthropic",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "Collects web content that could contribute to training Anthropic generative AI models. Restricting ClaudeBot signals that future materials should be excluded from those training datasets.",
    docsUrl:
      "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
  },
  {
    name: "Claude-SearchBot",
    vendor: "Anthropic",
    purpose: "search-index",
    honorsRobotsTxt: true,
    summary:
      "Navigates the web to improve Claude search result quality. Disabling it prevents indexing for search optimization and may reduce visibility and accuracy in user search results.",
    docsUrl:
      "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
  },
  {
    name: "Claude-User",
    vendor: "Anthropic",
    purpose: "user-triggered",
    honorsRobotsTxt: true,
    summary:
      "Fetches websites when people ask Claude questions. Disabling Claude-User prevents retrieval in response to a user query and may reduce visibility for user-directed web search.",
    docsUrl:
      "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
  },
  {
    name: "PerplexityBot",
    vendor: "Perplexity",
    purpose: "search-index",
    honorsRobotsTxt: true,
    summary:
      "Surfaces and links websites in Perplexity search results. It is not used to crawl content for AI foundation models.",
    docsUrl: "https://docs.perplexity.ai/docs/resources/perplexity-crawlers",
  },
  {
    name: "Perplexity-User",
    vendor: "Perplexity",
    purpose: "user-triggered",
    honorsRobotsTxt: false,
    summary:
      "Fetches pages when users ask Perplexity a question. It is not used for web crawling or foundation-model training. Because a user requested the fetch, this fetcher generally ignores robots.txt rules.",
    docsUrl: "https://docs.perplexity.ai/docs/resources/perplexity-crawlers",
  },
  {
    name: "Google-Extended",
    vendor: "Google",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "A robots.txt product token, not a separate crawler, that controls whether content crawled by Google may be used to train Gemini and Vertex AI generative models and for grounding in those products aside from Search. It does not affect Google Search inclusion or ranking.",
    docsUrl: "https://developers.google.com/crawling/docs/google-extended",
  },
  {
    name: "Google-CloudVertexBot",
    vendor: "Google",
    purpose: "other",
    honorsRobotsTxt: true,
    summary:
      "Crawls requested by site owners for building Vertex AI Agents. Blocking it has no effect on Google Search or other products.",
    docsUrl:
      "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers",
  },
  {
    name: "Applebot-Extended",
    vendor: "Apple",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "A secondary user agent that does not crawl pages. Disallowing it opts content crawled by Applebot out of training Apple foundation models. Search visibility in Spotlight, Siri, and Safari is controlled by Applebot, not Applebot-Extended.",
    docsUrl: "https://support.apple.com/en-us/119829",
  },
  {
    name: "CCBot",
    vendor: "Common Crawl",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "Common Crawl's crawler for an open web dataset used for research and analysis, including by others who train models. CCBot checks robots.txt before fetching a page.",
    docsUrl: "https://commoncrawl.org/ccbot",
  },
  {
    name: "Amazonbot",
    vendor: "Amazon",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "Crawls to improve Amazon products and services and may be used to train Amazon AI models.",
    docsUrl: "https://developer.amazon.com/docs/amazonbot/amazonbot",
  },
  {
    name: "Amzn-SearchBot",
    vendor: "Amazon",
    purpose: "search-index",
    honorsRobotsTxt: true,
    summary:
      "Crawls to improve search experiences in Amazon products such as Alexa. It does not crawl content for generative AI model training.",
    docsUrl: "https://developer.amazon.com/docs/amazonbot/amazonbot",
  },
  {
    name: "Amzn-User",
    vendor: "Amazon",
    purpose: "user-triggered",
    honorsRobotsTxt: false,
    summary:
      "Fetches live web information for user actions such as Alexa queries. Because a user can initiate the action, it may not follow all robots.txt directives. It does not crawl content for generative AI model training.",
    docsUrl: "https://developer.amazon.com/docs/amazonbot/amazonbot",
  },
  {
    name: "Meta-ExternalAgent",
    vendor: "Meta",
    purpose: "training",
    honorsRobotsTxt: true,
    summary:
      "Crawls the web for use cases such as training foundation AI models or improving products by indexing content directly.",
    docsUrl:
      "https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers",
  },
  {
    name: "Meta-ExternalFetcher",
    vendor: "Meta",
    purpose: "user-triggered",
    honorsRobotsTxt: false,
    summary:
      "Fetches individual links at a user's request and supports agentic AI features. This crawler may bypass robots.txt rules.",
    docsUrl:
      "https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers",
  },
  {
    name: "Bytespider",
    vendor: "ByteDance",
    purpose: "search-index",
    honorsRobotsTxt: true,
    summary:
      "Toutiao Search crawler operated by ByteDance. Official documentation describes fetching pages, building a search index, and serving search results.",
    docsUrl: "https://zhanzhang.toutiao.com/docs/intro/26899",
  },
  {
    name: "DuckAssistBot",
    vendor: "DuckDuckGo",
    purpose: "search-index",
    honorsRobotsTxt: true,
    summary:
      "Crawls pages in real time for DuckDuckGo AI-assisted answers that cite their sources. The data is not used to train AI models. Opting out does not affect organic DuckDuckGo rankings.",
    docsUrl: "https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot",
  },
  {
    name: "MistralAI-User",
    vendor: "Mistral AI",
    purpose: "user-triggered",
    honorsRobotsTxt: true,
    summary:
      "Fetches pages for user actions in Vibe. It is not used for automatic crawling or generative AI training. Mistral documents robots.txt tags so webmasters can manage which sites these user requests can reach.",
    docsUrl: "https://docs.mistral.ai/robots",
  },
] as const satisfies readonly AiCrawlerInfo[];

export const AI_CRAWLERS = AI_CRAWLER_CATALOG.map((crawler) => crawler.name);

export type AiCrawler = (typeof AI_CRAWLER_CATALOG)[number]["name"];

export function getCrawlerInfo(bot: string): AiCrawlerInfo | undefined {
  return AI_CRAWLER_CATALOG.find(
    (crawler) => crawler.name.toLowerCase() === bot.toLowerCase(),
  );
}
