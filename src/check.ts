import {
  findCanonical,
  findMarkdownAlternate,
  findMarkdownAlternateFromLinkHeader,
  findRobotsMeta,
  hasDirective,
} from "./html.js";
import {
  fetchText,
  isMarkdownType,
  looksLikeHtml,
  type RequestOptions,
} from "./http.js";
import { auditLlmsFile } from "./llms.js";
import {
  auditBots,
  defaultAllowBots,
  defaultDisallowBots,
  parseRobotsTxt,
} from "./robots.js";
import { applyScore } from "./score.js";
import { looksLikeSitemap } from "./sitemap.js";
import {
  DEFAULT_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  type CheckOptions,
  type CheckResult,
  type DiscoveryAudit,
  type MarkdownAudit,
  type RobotsAudit,
} from "./types.js";
import {
  defaultSitemapUrl,
  llmsFullTxtUrl,
  llmsTxtUrl,
  markdownMirrorCandidates,
  normalizeTargetUrl,
  originOf,
  resolveHref,
  robotsUrl,
  targetPath,
} from "./url.js";

function requestOptions(options: CheckOptions): RequestOptions {
  return {
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    userAgent: options.userAgent ?? DEFAULT_USER_AGENT,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  };
}

async function auditRobots(
  origin: string,
  path: string,
  options: RequestOptions,
): Promise<RobotsAudit> {
  const url = robotsUrl(origin);
  const result = await fetchText(url, options);
  const base = {
    url,
    fetched: result.status !== null,
    status: result.status,
    ...(result.error ? { error: result.error } : {}),
    bytes: result.bytes,
    targetPath: path,
  };

  if (result.error || (result.status !== null && result.status >= 500)) {
    return { ...base, parsed: null, bots: defaultDisallowBots() };
  }

  if (result.status === 404 || result.status === 410) {
    return { ...base, parsed: null, bots: defaultAllowBots() };
  }

  if (result.status !== 200) {
    return { ...base, parsed: null, bots: defaultDisallowBots() };
  }

  const parsed = parseRobotsTxt(result.body);
  return { ...base, parsed, bots: auditBots(parsed, path) };
}

async function probeMarkdownMirror(
  target: URL,
  options: RequestOptions,
): Promise<{ url: string | null; found: boolean }> {
  for (const candidate of markdownMirrorCandidates(target)) {
    const result = await fetchText(candidate, options);
    if (
      result.status === 200 &&
      !looksLikeHtml(result.body, result.contentType) &&
      (isMarkdownType(result.contentType) ||
        result.body.trimStart().startsWith("#") ||
        result.body.includes("]("))
    ) {
      return { url: candidate, found: true };
    }
  }
  return { url: null, found: false };
}

async function auditMarkdown(
  target: URL,
  pageHtml: string,
  pageHeaders: Record<string, string>,
  options: RequestOptions,
): Promise<MarkdownAudit> {
  const negotiated = await fetchText(target.href, {
    ...options,
    headers: {
      accept: "text/markdown, text/x-markdown;q=0.9, text/plain;q=0.5, */*;q=0.1",
    },
  });

  const negotiatedOk =
    negotiated.status === 200 &&
    isMarkdownType(negotiated.contentType) &&
    !looksLikeHtml(negotiated.body, negotiated.contentType);

  const htmlAlternate = findMarkdownAlternate(pageHtml);
  const headerAlternate = findMarkdownAlternateFromLinkHeader(
    pageHeaders.link ?? negotiated.headers.link,
  );
  const alternateHrefRaw = htmlAlternate ?? headerAlternate;
  const alternateHref = alternateHrefRaw
    ? resolveHref(alternateHrefRaw, target.href)
    : null;
  const alternateSource = htmlAlternate
    ? ("html" as const)
    : headerAlternate
      ? ("header" as const)
      : null;

  let markdownMirrorUrl: string | null = null;
  let markdownMirrorFound = false;
  if (!alternateHref && !negotiatedOk) {
    const mirror = await probeMarkdownMirror(target, options);
    markdownMirrorUrl = mirror.url;
    markdownMirrorFound = mirror.found;
  }

  return {
    targetUrl: target.href,
    negotiated: negotiatedOk,
    negotiatedContentType: negotiated.contentType,
    negotiatedStatus: negotiated.status,
    alternateHref,
    alternateSource,
    markdownMirrorUrl,
    markdownMirrorFound,
  };
}

async function auditDiscovery(
  target: URL,
  origin: string,
  robotsSitemaps: string[],
  options: RequestOptions,
): Promise<{
  discovery: DiscoveryAudit;
  html: string;
  headers: Record<string, string>;
}> {
  const page = await fetchText(target.href, {
    ...options,
    headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8" },
  });

  const html = page.body;
  const robotsMeta = findRobotsMeta(html);
  const xRobotsTag = page.headers["x-robots-tag"]
    ? [page.headers["x-robots-tag"]]
    : [];
  const directiveSources = [...robotsMeta, ...xRobotsTag];

  const sitemapCandidates = [
    ...robotsSitemaps
      .map((href) => resolveHref(href, origin))
      .filter((href): href is string => Boolean(href)),
    defaultSitemapUrl(origin),
  ];
  const uniqueSitemaps = [...new Set(sitemapCandidates)];

  let sitemapUrl: string | null = uniqueSitemaps[0] ?? null;
  let sitemapReachable = false;
  let sitemapStatus: number | null = null;
  const sitemapSources: string[] = [];

  for (const candidate of uniqueSitemaps) {
    const result = await fetchText(candidate, options);
    if (looksLikeSitemap(result)) {
      sitemapUrl = candidate;
      sitemapReachable = true;
      sitemapStatus = result.status;
      sitemapSources.push(candidate);
      break;
    }
    if (sitemapStatus === null) {
      sitemapUrl = candidate;
      sitemapStatus = result.status;
    }
  }

  const canonicalHref = findCanonical(html);

  return {
    html,
    headers: page.headers,
    discovery: {
      pageUrl: target.href,
      pageStatus: page.status,
      ...(page.error ? { pageError: page.error } : {}),
      sitemapUrl,
      sitemapReachable,
      sitemapStatus,
      sitemapSources,
      canonical: canonicalHref ? resolveHref(canonicalHref, target.href) : null,
      robotsMeta,
      xRobotsTag,
      noindex: hasDirective(directiveSources, "noindex"),
      noai: hasDirective(directiveSources, "noai"),
      noimageai: hasDirective(directiveSources, "noimageai"),
    },
  };
}

export async function check(
  input: string,
  options: CheckOptions = {},
): Promise<CheckResult> {
  const target = normalizeTargetUrl(input);
  const origin = originOf(target);
  const path = targetPath(target);
  const req = requestOptions(options);

  const [robots, llmsTxtResult, llmsFullResult] = await Promise.all([
    auditRobots(origin, path, req),
    fetchText(llmsTxtUrl(origin), req),
    fetchText(llmsFullTxtUrl(origin), req),
  ]);

  const { discovery, html, headers } = await auditDiscovery(
    target,
    origin,
    robots.parsed?.sitemaps ?? [],
    req,
  );

  const markdown = await auditMarkdown(target, html, headers, req);

  return applyScore({
    url: target.href,
    origin,
    robots,
    llms: {
      llmsTxt: auditLlmsFile(llmsTxtUrl(origin), llmsTxtResult),
      llmsFullTxt: auditLlmsFile(llmsFullTxtUrl(origin), llmsFullResult),
    },
    markdown,
    discovery,
  });
}
