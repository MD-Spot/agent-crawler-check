import { llmsContentTypeOk } from "./llms.js";
import type {
  BotAccess,
  CheckResult,
  CrawlerPurpose,
  DiscoveryAudit,
  Finding,
  LlmsAudit,
  LlmsFileAudit,
  MarkdownAudit,
  RobotsAudit,
} from "./types.js";
import { getCrawlerInfo } from "./types.js";

function finding(
  partial: Omit<Finding, "deduction"> & { deduction?: number },
): Finding {
  return {
    ...partial,
    deduction: partial.status === "pass" ? 0 : (partial.deduction ?? 0),
  };
}

function crawlerImpact(bot: BotAccess): {
  status: Finding["status"];
  deduction: number;
  note: string;
  allowNote: string;
  suggestion: string;
} {
  if (bot.bot === "*") {
    return {
      status: "fail",
      deduction: 4,
      note: "",
      allowNote: "",
      suggestion:
        "If crawlers should read this URL, add a more specific Allow rule or remove the matching Disallow for User-agent: *.",
    };
  }

  const info = getCrawlerInfo(bot.bot);
  const purpose: CrawlerPurpose | undefined = bot.purpose ?? info?.purpose;
  const honors = bot.honorsRobotsTxt ?? info?.honorsRobotsTxt;
  const vendor = bot.vendor ?? info?.vendor;
  const label = vendor ? `${bot.bot} (${vendor})` : bot.bot;

  if (purpose === "user-triggered" && honors === false) {
    return {
      status: "warn",
      deduction: 0,
      note: ` ${label} is user-triggered and the vendor says robots.txt may not apply, so this rule may not stop fetches and does not change the score.`,
      allowNote: ` ${label} is user-triggered; the vendor says robots.txt may not apply.`,
      suggestion: `A robots.txt Disallow may not stop ${bot.bot}. Use authentication or network controls if those user-triggered fetches must be blocked.`,
    };
  }

  if (purpose === "search-index") {
    return {
      status: "fail",
      deduction: 3,
      note: ` Blocking this search-index bot can reduce AI search visibility.`,
      allowNote: ` This search-index bot supports AI search visibility.`,
      suggestion: `If ${bot.bot} should index this URL for AI search, add a more specific Allow rule or remove the matching Disallow for that user-agent.`,
    };
  }

  if (purpose === "training") {
    return {
      status: "warn",
      deduction: 1,
      note: ` Blocking this training bot opts the site out of that training crawl and does not by itself reduce AI search visibility.`,
      allowNote: ` This training bot does not control AI search visibility.`,
      suggestion: `Leave ${bot.bot} disallowed if you want to opt out of training. Allow it only if training use is intended.`,
    };
  }

  if (purpose === "ads") {
    return {
      status: "warn",
      deduction: 1,
      note: ` Blocking this ads bot can prevent ad landing-page review; it does not control AI search visibility.`,
      allowNote: ` This ads bot is used for ad landing-page checks.`,
      suggestion: `If you submit ads that use this URL as a landing page, allow ${bot.bot}.`,
    };
  }

  if (purpose === "user-triggered") {
    return {
      status: "warn",
      deduction: 1,
      note: ` Blocking this user-triggered fetcher can stop live answer fetches that honor robots.txt.`,
      allowNote: ` This user-triggered fetcher honors robots.txt.`,
      suggestion: `If ${bot.bot} should fetch this URL for user questions, add a more specific Allow rule or remove the matching Disallow.`,
    };
  }

  return {
    status: "warn",
    deduction: 1,
    note: ` Blocking this bot does not control general AI search visibility.`,
    allowNote: "",
    suggestion: `If ${bot.bot} should read this URL, add a more specific Allow rule or remove the matching Disallow for that user-agent.`,
  };
}

function robotsFindings(robots: RobotsAudit): Finding[] {
  const findings: Finding[] = [];

  if (robots.error || (robots.status !== null && robots.status >= 500)) {
    findings.push(
      finding({
        id: "robots.fetch",
        category: "robots",
        status: "fail",
        message: robots.error
          ? `Could not fetch ${robots.url}: ${robots.error}`
          : `robots.txt returned HTTP ${robots.status}`,
        suggestion:
          "Serve /robots.txt with HTTP 200. When robots.txt is unreachable with a 5xx status, well-behaved crawlers treat the site as fully disallowed.",
        deduction: 10,
      }),
    );
  } else if (robots.status === 404 || robots.status === 410) {
    findings.push(
      finding({
        id: "robots.fetch",
        category: "robots",
        status: "warn",
        message: `No robots.txt found at ${robots.url} (HTTP ${robots.status}). Crawlers default to allow.`,
        suggestion:
          "Publish /robots.txt and state explicit Allow or Disallow rules for AI crawlers so the policy is intentional.",
        deduction: 4,
      }),
    );
  } else if (robots.status !== 200 || !robots.parsed) {
    findings.push(
      finding({
        id: "robots.fetch",
        category: "robots",
        status: "fail",
        message: `robots.txt was not usable (HTTP ${robots.status ?? "n/a"}).`,
        suggestion: "Serve a plain-text /robots.txt file with HTTP 200.",
        deduction: 10,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "robots.fetch",
        category: "robots",
        status: "pass",
        message: `Fetched robots.txt (${robots.bytes} bytes, ${robots.parsed.groups.length} group${robots.parsed.groups.length === 1 ? "" : "s"}).`,
      }),
    );
  }

  const unavailable =
    Boolean(robots.error) ||
    (robots.status !== null && robots.status >= 500) ||
    (robots.status !== 200 && robots.status !== 404 && robots.status !== 410);

  for (const bot of robots.bots) {
    const id = `robots.bot.${bot.bot === "*" ? "star" : bot.bot}`;
    const impact = crawlerImpact(bot);
    if (unavailable && bot.decision === "disallow") {
      findings.push(
        finding({
          id,
          category: "robots",
          status: impact.status,
          message: `${bot.bot} is treated as blocked because robots.txt could not be read.${impact.note}`,
          suggestion:
            "Restore /robots.txt so crawlers can read an explicit access policy.",
          deduction: impact.deduction,
        }),
      );
      continue;
    }

    if (bot.decision === "disallow") {
      const rule = bot.matchedRule
        ? `${bot.matchedRule.type === "allow" ? "Allow" : "Disallow"}: ${bot.matchedRule.path}`
        : "default policy";
      const via = bot.explicit
        ? `explicit group for ${bot.bot}`
        : bot.matchedUserAgent === "*"
          ? "User-agent: * fallback"
          : "no matching group";
      findings.push(
        finding({
          id,
          category: "robots",
          status: impact.status,
          message: `${bot.bot} is disallowed from ${robots.targetPath} (${via}; matched ${rule}).${impact.note}`,
          suggestion: impact.suggestion,
          deduction: impact.deduction,
        }),
      );
    } else {
      const via = bot.explicit
        ? `explicit group for ${bot.bot}`
        : bot.matchedUserAgent === "*"
          ? "User-agent: * fallback"
          : "no matching robots.txt group (default allow)";
      findings.push(
        finding({
          id,
          category: "robots",
          status: "pass",
          message: `${bot.bot} is allowed to fetch ${robots.targetPath} (${via}).${impact.allowNote}`,
        }),
      );
    }
  }

  return findings;
}

function llmsFileFindings(
  file: LlmsFileAudit,
  kind: "llms.txt" | "llms-full.txt",
): Finding[] {
  const required = kind === "llms.txt";
  const prefix = kind === "llms.txt" ? "llms.txt" : "llms-full.txt";
  const findings: Finding[] = [];

  if (!file.present) {
    findings.push(
      finding({
        id: `${prefix}.present`,
        category: "llms",
        status: required ? "fail" : "warn",
        message: file.error
          ? `Could not fetch ${file.url}: ${file.error}`
          : `${file.url} returned HTTP ${file.status ?? "n/a"}.`,
        suggestion: required
          ? "Publish /llms.txt as Markdown with an H1 title, a blockquote summary, and links to key pages."
          : "Optionally publish /llms-full.txt with the expanded Markdown corpus for agents that want the full text.",
        deduction: required ? 15 : 3,
      }),
    );
    return findings;
  }

  findings.push(
    finding({
      id: `${prefix}.present`,
      category: "llms",
      status: "pass",
      message: `${file.url} returned HTTP 200 (${file.bytes} bytes).`,
    }),
  );

  if (file.looksLikeHtml) {
    findings.push(
      finding({
        id: `${prefix}.content-type`,
        category: "llms",
        status: required ? "fail" : "warn",
        message: `${kind} looks like HTML rather than plain text or Markdown.`,
        suggestion: `Serve /${kind} with Content-Type text/plain or text/markdown, and return the Markdown body.`,
        deduction: required ? 8 : 2,
      }),
    );
    return findings;
  }

  if (!llmsContentTypeOk(file) && file.contentType) {
    findings.push(
      finding({
        id: `${prefix}.content-type`,
        category: "llms",
        status: "warn",
        message: `${kind} Content-Type is ${file.contentType}; expected text/plain or text/markdown.`,
        suggestion: `Set Content-Type: text/plain; charset=utf-8 or text/markdown for /${kind}.`,
        deduction: required ? 3 : 1,
      }),
    );
  } else {
    findings.push(
      finding({
        id: `${prefix}.content-type`,
        category: "llms",
        status: "pass",
        message: `${kind} is served as non-HTML text${file.contentType ? ` (${file.contentType})` : ""}.`,
      }),
    );
  }

  if (file.bytes < 20) {
    findings.push(
      finding({
        id: `${prefix}.size`,
        category: "llms",
        status: "warn",
        message: `${kind} is only ${file.bytes} bytes, which is too small to be useful.`,
        suggestion: `Expand /${kind} with a title, summary, and links.`,
        deduction: required ? 2 : 1,
      }),
    );
  } else {
    findings.push(
      finding({
        id: `${prefix}.size`,
        category: "llms",
        status: "pass",
        message: `${kind} size is ${file.bytes} bytes.`,
      }),
    );
  }

  if (!file.hasH1) {
    findings.push(
      finding({
        id: `${prefix}.h1`,
        category: "llms",
        status: "warn",
        message: `${kind} is missing an H1 title (\`# Title\`).`,
        suggestion: "Start the file with an H1 containing the site or project name.",
        deduction: required ? 2 : 1,
      }),
    );
  } else {
    findings.push(
      finding({
        id: `${prefix}.h1`,
        category: "llms",
        status: "pass",
        message: `${kind} has an H1 title${file.title ? `: ${file.title}` : ""}.`,
      }),
    );
  }

  if (!file.hasBlockquote) {
    findings.push(
      finding({
        id: `${prefix}.summary`,
        category: "llms",
        status: "warn",
        message: `${kind} is missing a blockquote summary (\`> summary\`).`,
        suggestion: "Add a Markdown blockquote under the H1 with a short site summary.",
        deduction: required ? 2 : 1,
      }),
    );
  } else {
    findings.push(
      finding({
        id: `${prefix}.summary`,
        category: "llms",
        status: "pass",
        message: `${kind} includes a blockquote summary.`,
      }),
    );
  }

  if (file.markdownLinkCount === 0) {
    findings.push(
      finding({
        id: `${prefix}.links`,
        category: "llms",
        status: "warn",
        message: `${kind} contains no Markdown links.`,
        suggestion: "Add a file list of Markdown links such as `- [Docs](/docs.md)`.",
        deduction: required ? 2 : 1,
      }),
    );
  } else {
    findings.push(
      finding({
        id: `${prefix}.links`,
        category: "llms",
        status: "pass",
        message: `${kind} contains ${file.markdownLinkCount} Markdown link${file.markdownLinkCount === 1 ? "" : "s"}.`,
      }),
    );
  }

  return findings;
}

function llmsFindings(llms: LlmsAudit): Finding[] {
  return [
    ...llmsFileFindings(llms.llmsTxt, "llms.txt"),
    ...llmsFileFindings(llms.llmsFullTxt, "llms-full.txt"),
  ];
}

function markdownFindings(markdown: MarkdownAudit): Finding[] {
  const findings: Finding[] = [];

  if (markdown.negotiated) {
    findings.push(
      finding({
        id: "markdown.negotiate",
        category: "markdown",
        status: "pass",
        message: `Content negotiation returned Markdown (${markdown.negotiatedContentType ?? "text/markdown"}).`,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "markdown.negotiate",
        category: "markdown",
        status: "warn",
        message: `Accept: text/markdown on ${markdown.targetUrl} did not return Markdown${markdown.negotiatedContentType ? ` (got ${markdown.negotiatedContentType})` : ""}.`,
        suggestion:
          "Serve a Markdown representation when the request includes Accept: text/markdown.",
        deduction: 10,
      }),
    );
  }

  if (markdown.alternateHref) {
    findings.push(
      finding({
        id: "markdown.alternate",
        category: "markdown",
        status: "pass",
        message: `Found rel="alternate" type="text/markdown" via ${markdown.alternateSource}: ${markdown.alternateHref}.`,
      }),
    );
  } else if (markdown.markdownMirrorFound && markdown.markdownMirrorUrl) {
    findings.push(
      finding({
        id: "markdown.alternate",
        category: "markdown",
        status: "pass",
        message: `Found a Markdown mirror at ${markdown.markdownMirrorUrl}.`,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "markdown.alternate",
        category: "markdown",
        status: "warn",
        message:
          "No Markdown alternate link, Link header, or .md mirror was discovered.",
        suggestion:
          'Add `<link rel="alternate" type="text/markdown" href="...">` or publish a `.md` version of the page (`/page.md` or `/page.html.md`).',
        deduction: 10,
      }),
    );
  }

  return findings;
}

function discoveryFindings(discovery: DiscoveryAudit): Finding[] {
  const findings: Finding[] = [];

  if (discovery.pageError || discovery.pageStatus === null) {
    findings.push(
      finding({
        id: "discovery.page",
        category: "discovery",
        status: "fail",
        message: discovery.pageError
          ? `Could not fetch ${discovery.pageUrl}: ${discovery.pageError}`
          : `Could not fetch ${discovery.pageUrl}.`,
        suggestion: "Make the target URL reachable over HTTP(S) so metadata can be inspected.",
        deduction: 8,
      }),
    );
  } else if (discovery.pageStatus >= 400) {
    findings.push(
      finding({
        id: "discovery.page",
        category: "discovery",
        status: "fail",
        message: `${discovery.pageUrl} returned HTTP ${discovery.pageStatus}.`,
        suggestion: "Return HTTP 200 for the URL agents and crawlers are expected to read.",
        deduction: 8,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "discovery.page",
        category: "discovery",
        status: "pass",
        message: `${discovery.pageUrl} returned HTTP ${discovery.pageStatus}.`,
      }),
    );
  }

  if (discovery.sitemapReachable) {
    findings.push(
      finding({
        id: "discovery.sitemap",
        category: "discovery",
        status: "pass",
        message: `Sitemap reachable at ${discovery.sitemapUrl}.`,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "discovery.sitemap",
        category: "discovery",
        status: "fail",
        message: discovery.sitemapUrl
          ? `Sitemap ${discovery.sitemapUrl} was not reachable or was not valid XML (HTTP ${discovery.sitemapStatus ?? "n/a"}).`
          : "No sitemap.xml was found and robots.txt did not list a Sitemap URL.",
        suggestion:
          "Publish /sitemap.xml and optionally list it in robots.txt with a Sitemap: directive.",
        deduction: 6,
      }),
    );
  }

  if (discovery.canonical) {
    findings.push(
      finding({
        id: "discovery.canonical",
        category: "discovery",
        status: "pass",
        message: `Canonical URL: ${discovery.canonical}.`,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "discovery.canonical",
        category: "discovery",
        status: "warn",
        message: "No canonical link tag found on the target page.",
        suggestion: 'Add `<link rel="canonical" href="https://example.com/path">` to the page.',
        deduction: 3,
      }),
    );
  }

  if (discovery.noindex) {
    findings.push(
      finding({
        id: "discovery.noindex",
        category: "discovery",
        status: "fail",
        message: "The page is marked noindex via robots meta or X-Robots-Tag.",
        suggestion:
          "Remove noindex if this URL should be available to search and AI retrieval systems.",
        deduction: 4,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "discovery.noindex",
        category: "discovery",
        status: "pass",
        message: "No noindex directive found in robots meta or X-Robots-Tag.",
      }),
    );
  }

  if (discovery.noai || discovery.noimageai) {
    const flags = [
      discovery.noai ? "noai" : null,
      discovery.noimageai ? "noimageai" : null,
    ]
      .filter(Boolean)
      .join(", ");
    findings.push(
      finding({
        id: "discovery.noai",
        category: "discovery",
        status: "fail",
        message: `The page advertises ${flags} via robots meta or X-Robots-Tag.`,
        suggestion:
          "Remove noai/noimageai if AI systems should be allowed to use this content.",
        deduction: 4,
      }),
    );
  } else {
    findings.push(
      finding({
        id: "discovery.noai",
        category: "discovery",
        status: "pass",
        message: "No noai or noimageai directive found.",
      }),
    );
  }

  return findings;
}

export function scoreCheck(input: {
  robots: RobotsAudit;
  llms: LlmsAudit;
  markdown: MarkdownAudit;
  discovery: DiscoveryAudit;
}): { score: number; findings: Finding[] } {
  const findings = [
    ...robotsFindings(input.robots),
    ...llmsFindings(input.llms),
    ...markdownFindings(input.markdown),
    ...discoveryFindings(input.discovery),
  ];

  const deducted = findings.reduce((sum, item) => sum + item.deduction, 0);
  const score = Math.max(0, Math.min(100, 100 - deducted));
  return { score, findings };
}

export function applyScore(
  result: Omit<CheckResult, "score" | "findings">,
): CheckResult {
  const { score, findings } = scoreCheck(result);
  return { ...result, score, findings };
}
