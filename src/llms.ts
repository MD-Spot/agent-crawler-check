import { looksLikeHtml, isPlainTextType } from "./http.js";
import type { FetchResult, LlmsFileAudit } from "./types.js";

const H1_RE = /^#\s+(.+)$/m;
const BLOCKQUOTE_RE = /^>\s+\S/m;
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\(([^)]+)\)/g;

export function parseLlmsStructure(body: string): {
  hasH1: boolean;
  hasBlockquote: boolean;
  markdownLinkCount: number;
  title: string | null;
} {
  const text = body.replace(/^\uFEFF/, "");
  const h1 = text.match(H1_RE);
  const links = text.match(MARKDOWN_LINK_RE) ?? [];

  return {
    hasH1: Boolean(h1),
    hasBlockquote: BLOCKQUOTE_RE.test(text),
    markdownLinkCount: links.length,
    title: h1?.[1]?.trim() ?? null,
  };
}

export function auditLlmsFile(url: string, result: FetchResult): LlmsFileAudit {
  const present = result.status === 200;
  const html = present ? looksLikeHtml(result.body, result.contentType) : false;
  const structure = present && !html ? parseLlmsStructure(result.body) : {
    hasH1: false,
    hasBlockquote: false,
    markdownLinkCount: 0,
    title: null,
  };

  return {
    url,
    present,
    status: result.status,
    ...(result.error ? { error: result.error } : {}),
    contentType: result.contentType,
    bytes: result.bytes,
    looksLikeHtml: html,
    hasH1: structure.hasH1,
    hasBlockquote: structure.hasBlockquote,
    markdownLinkCount: structure.markdownLinkCount,
    title: structure.title,
  };
}

export function llmsContentTypeOk(audit: LlmsFileAudit): boolean {
  if (!audit.present || audit.looksLikeHtml) return false;
  if (!audit.contentType) return true;
  return isPlainTextType(audit.contentType);
}
