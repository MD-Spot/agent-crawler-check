import { looksLikeHtml } from "./http.js";
import type { FetchResult } from "./types.js";

export function looksLikeSitemap(result: FetchResult): boolean {
  if (result.status !== 200) return false;
  if (looksLikeHtml(result.body, result.contentType)) return false;
  const body = result.body.trimStart().slice(0, 500).toLowerCase();
  return (
    body.includes("<urlset") ||
    body.includes("<sitemapindex") ||
    body.includes("<url>") ||
    body.includes("<sitemap>")
  );
}
