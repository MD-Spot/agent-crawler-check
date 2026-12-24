import {
  DEFAULT_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  type FetchResult,
} from "./types.js";

export interface RequestOptions {
  timeoutMs?: number;
  userAgent?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  method?: string;
}

function headerMap(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

export function mediaType(contentType: string | null): string | null {
  if (!contentType) return null;
  const [type] = contentType.split(";");
  return type?.trim().toLowerCase() ?? null;
}

export function looksLikeHtml(body: string, contentType: string | null): boolean {
  const type = mediaType(contentType);
  if (type === "text/html" || type === "application/xhtml+xml") {
    return true;
  }
  const start = body.trimStart().slice(0, 64).toLowerCase();
  return start.startsWith("<!doctype html") || start.startsWith("<html");
}

export function isMarkdownType(contentType: string | null): boolean {
  const type = mediaType(contentType);
  return (
    type === "text/markdown" ||
    type === "text/x-markdown" ||
    type === "application/markdown"
  );
}

export function isPlainTextType(contentType: string | null): boolean {
  const type = mediaType(contentType);
  return type === "text/plain" || isMarkdownType(contentType);
}

export async function fetchText(
  url: string,
  options: RequestOptions = {},
): Promise<FetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const fetchImpl = options.fetch ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: options.method ?? "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": userAgent,
        accept: "*/*",
        ...options.headers,
      },
    });

    const body = await response.text();
    const headers = headerMap(response.headers);
    const bytes = new TextEncoder().encode(body).byteLength;

    return {
      requestedUrl: url,
      finalUrl: response.url || url,
      ok: response.ok,
      status: response.status,
      headers,
      body,
      bytes,
      contentType: headers["content-type"] ?? null,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.name === "AbortError"
          ? `Timed out after ${timeoutMs}ms`
          : error.message
        : String(error);

    return {
      requestedUrl: url,
      finalUrl: url,
      ok: false,
      status: null,
      headers: {},
      body: "",
      bytes: 0,
      contentType: null,
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}
