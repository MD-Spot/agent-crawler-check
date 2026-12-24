export interface MockRoute {
  status?: number;
  headers?: Record<string, string>;
  body?: string;
  error?: string;
}

export type MockHandler = (
  url: string,
  init?: RequestInit,
) => MockRoute | Promise<MockRoute>;

function headerValue(
  headers: RequestInit["headers"] | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  if (Array.isArray(headers)) {
    const found = headers.find(
      ([key]) => key !== undefined && key.toLowerCase() === name.toLowerCase(),
    );
    return found?.[1];
  }
  const record = headers as Record<string, string>;
  const key = Object.keys(record).find(
    (item) => item.toLowerCase() === name.toLowerCase(),
  );
  return key === undefined ? undefined : record[key];
}

export function acceptOf(init?: RequestInit): string {
  return headerValue(init?.headers, "accept") ?? "";
}

export function createMockFetch(
  routes: Record<string, MockRoute | MockHandler>,
): typeof fetch {
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const handler = routes[url] ?? routes["*"];
    if (!handler) {
      return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
    }

    const route = typeof handler === "function" ? await handler(url, init) : handler;
    if (route.error) {
      throw new Error(route.error);
    }

    return new Response(route.body ?? "", {
      status: route.status ?? 200,
      headers: route.headers ?? { "content-type": "text/plain; charset=utf-8" },
    });
  };

  return fetchImpl;
}

export const SAMPLE_LLMS = `# Example Site

> Example Site publishes product documentation for agents and people.

## Docs

- [Getting started](https://example.com/docs.md): Setup guide
`;

export const SAMPLE_HTML = `<!doctype html>
<html>
  <head>
    <title>Example</title>
    <link rel="canonical" href="https://example.com/">
    <link rel="alternate" type="text/markdown" href="https://example.com/index.md">
    <meta name="robots" content="index,follow">
  </head>
  <body><h1>Example</h1></body>
</html>
`;

export const SAMPLE_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://example.com/</loc></url>
</urlset>
`;

export const SAMPLE_ROBOTS = `User-agent: *
Allow: /

Sitemap: https://example.com/sitemap.xml
`;
