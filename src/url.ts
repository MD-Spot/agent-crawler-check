export function normalizeTargetUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("A URL or domain is required.");
  }

  const withProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }

  return parsed;
}

export function originOf(url: URL): string {
  return url.origin;
}

export function robotsUrl(origin: string): string {
  return new URL("/robots.txt", origin).href;
}

export function llmsTxtUrl(origin: string): string {
  return new URL("/llms.txt", origin).href;
}

export function llmsFullTxtUrl(origin: string): string {
  return new URL("/llms-full.txt", origin).href;
}

export function defaultSitemapUrl(origin: string): string {
  return new URL("/sitemap.xml", origin).href;
}

export function targetPath(url: URL): string {
  return `${url.pathname}${url.search}` || "/";
}

export function markdownMirrorCandidates(url: URL): string[] {
  const candidates: string[] = [];
  const path = url.pathname;

  if (path.endsWith("/")) {
    candidates.push(new URL(`${path}index.md`, url.origin).href);
    candidates.push(new URL(`${path}index.html.md`, url.origin).href);
  } else if (path === "" || path === "/") {
    candidates.push(new URL("/index.md", url.origin).href);
    candidates.push(new URL("/index.html.md", url.origin).href);
  } else {
    candidates.push(new URL(`${path}.md`, url.origin).href);
    const replaced = path.replace(/\.[^./]+$/, ".md");
    if (replaced !== path && replaced !== `${path}.md`) {
      candidates.push(new URL(replaced, url.origin).href);
    }
  }

  return [...new Set(candidates)];
}

export function resolveHref(href: string, base: string): string | null {
  try {
    return new URL(href, base).href;
  } catch {
    return null;
  }
}
