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

export interface BotAccess {
  bot: string;
  explicit: boolean;
  matchedUserAgent: string | null;
  decision: AccessDecision;
  matchedRule: RobotsRule | null;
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
  "agent-crawler-check/0.1.0 (+https://github.com/MD-Spot/agent-crawler-check)";

export const AI_CRAWLERS = [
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
] as const;

export type AiCrawler = (typeof AI_CRAWLERS)[number];
