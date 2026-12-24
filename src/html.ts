export interface HtmlTag {
  name: string;
  attrs: Record<string, string>;
}

const TAG_RE = /<([a-zA-Z][\w:-]*)\b([^>]*)>/g;
const ATTR_RE =
  /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

export function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_RE.exec(raw)) !== null) {
    const name = match[1]?.toLowerCase();
    if (!name || name === "/") continue;
    attrs[name] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attrs;
}

export function findTags(html: string, tagName: string): HtmlTag[] {
  const tags: HtmlTag[] = [];
  TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  const wanted = tagName.toLowerCase();

  while ((match = TAG_RE.exec(html)) !== null) {
    const name = match[1]?.toLowerCase();
    if (name !== wanted) continue;
    tags.push({ name, attrs: parseAttributes(match[2] ?? "") });
  }

  return tags;
}

function relTokens(rel: string | undefined): string[] {
  return (rel ?? "")
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function findCanonical(html: string): string | null {
  for (const tag of findTags(html, "link")) {
    if (relTokens(tag.attrs.rel).includes("canonical") && tag.attrs.href) {
      return tag.attrs.href;
    }
  }
  return null;
}

export function findMarkdownAlternate(html: string): string | null {
  for (const tag of findTags(html, "link")) {
    const rel = relTokens(tag.attrs.rel);
    const type = (tag.attrs.type ?? "").toLowerCase();
    if (
      rel.includes("alternate") &&
      (type === "text/markdown" || type === "text/x-markdown") &&
      tag.attrs.href
    ) {
      return tag.attrs.href;
    }
  }
  return null;
}

export function findRobotsMeta(html: string): string[] {
  const values: string[] = [];
  for (const tag of findTags(html, "meta")) {
    const name = (tag.attrs.name ?? "").toLowerCase();
    if ((name === "robots" || name === "googlebot") && tag.attrs.content) {
      values.push(tag.attrs.content);
    }
  }
  return values;
}

export interface LinkHeaderEntry {
  href: string;
  rel: string[];
  type: string | null;
}

export function parseLinkHeader(header: string | undefined): LinkHeaderEntry[] {
  if (!header) return [];
  const entries: LinkHeaderEntry[] = [];

  for (const part of splitLinkHeader(header)) {
    const hrefMatch = part.match(/<([^>]+)>/);
    if (!hrefMatch?.[1]) continue;
    const params = part.slice(hrefMatch[0].length);
    const attrs = parseLinkParams(params);
    entries.push({
      href: hrefMatch[1],
      rel: relTokens(attrs.rel),
      type: attrs.type?.toLowerCase() ?? null,
    });
  }

  return entries;
}

function splitLinkHeader(header: string): string[] {
  const parts: string[] = [];
  let current = "";
  let inAngle = false;
  let inQuote = false;

  for (const char of header) {
    if (char === "<" && !inQuote) inAngle = true;
    if (char === ">" && !inQuote) inAngle = false;
    if (char === '"' && !inAngle) inQuote = !inQuote;
    if (char === "," && !inAngle && !inQuote) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseLinkParams(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /;\s*([^\s=;]+)(?:\s*=\s*(?:"([^"]*)"|([^;]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw)) !== null) {
    const name = match[1]?.toLowerCase();
    if (!name) continue;
    attrs[name] = (match[2] ?? match[3] ?? "").trim();
  }
  return attrs;
}

export function findMarkdownAlternateFromLinkHeader(
  header: string | undefined,
): string | null {
  for (const entry of parseLinkHeader(header)) {
    if (
      entry.rel.includes("alternate") &&
      (entry.type === "text/markdown" || entry.type === "text/x-markdown")
    ) {
      return entry.href;
    }
  }
  return null;
}

export function tokenizeDirectives(values: string[]): string[] {
  return values
    .flatMap((value) => value.split(/[,;]/))
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
}

export function hasDirective(values: string[], directive: string): boolean {
  const tokens = tokenizeDirectives(values);
  return tokens.includes(directive.toLowerCase());
}
