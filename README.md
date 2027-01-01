# agent-crawler-check

Check whether a domain or URL is reachable for AI crawlers and usable by agents. `agent-crawler-check` audits `robots.txt` rules for major AI bots, validates `llms.txt` / `llms-full.txt`, tests Markdown content negotiation, and inspects discovery metadata such as sitemaps, canonical tags, and `noindex` / `noai` directives.

It ships as a CLI, a TypeScript library, and a GitHub Action. The result is a deterministic 0–100 score plus structured `pass` / `warn` / `fail` findings with fix suggestions.

## Quickstart

```bash
npx agent-crawler-check example.com
npx agent-crawler-check https://example.com/docs
```

Node.js 20 or newer is required.

## How to check if GPTBot / ClaudeBot can crawl my site

Run the CLI against the domain or a specific URL. The robots.txt audit reports whether `GPTBot`, `ClaudeBot`, and the other supported AI crawlers are allowed to fetch that path.

```bash
npx agent-crawler-check https://example.com
npx agent-crawler-check https://example.com/docs --json
```

Look for findings with ids such as `robots.bot.GPTBot` and `robots.bot.ClaudeBot`. A `pass` means robots.txt allows the fetch. Blocking a training bot such as `GPTBot` or `ClaudeBot` does not by itself remove the site from AI search answers; blocking a search-index bot such as `OAI-SearchBot` or `Claude-SearchBot` can.

## How to validate llms.txt

The same check fetches `/llms.txt` and `/llms-full.txt` and validates HTTP 200, a non-HTML text or Markdown content type, an H1 title, a blockquote summary, Markdown links, and a useful byte size.

```bash
npx agent-crawler-check https://example.com --json
```

In the JSON result, inspect `llms.llmsTxt` and findings whose ids start with `llms.txt.`. A missing `/llms.txt` is a failing finding.

## How to test Markdown content negotiation (Accept: text/markdown)

The checker requests the target URL with `Accept: text/markdown`. A passing `markdown.negotiate` finding means the response was Markdown. It also looks for `<link rel="alternate" type="text/markdown">`, a `Link` header alternate, or a `.md` mirror.

```bash
npx agent-crawler-check https://example.com/docs
curl -sI -H "Accept: text/markdown" https://example.com/docs
```

## How to fail CI when agent-readiness drops (GitHub Action example)

Use `fail-below` so the workflow fails when the score drops under the threshold.

```yaml
name: Agent readiness
on:
  pull_request:
  workflow_dispatch:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: MD-Spot/agent-crawler-check@v0.2.0
        with:
          url: https://example.com
          fail-below: 70
```

The same gate works from the CLI: `npx agent-crawler-check https://example.com --fail-below 70` exits with code `1` when the score is below 70.

## Supported AI crawlers

| User-agent | Vendor | Purpose | Honors robots.txt |
| --- | --- | --- | --- |
| `GPTBot` | OpenAI | training | yes |
| `OAI-SearchBot` | OpenAI | search-index | yes |
| `ChatGPT-User` | OpenAI | user-triggered | no; vendor says robots.txt may not apply |
| `OAI-AdsBot` | OpenAI | ads | yes |
| `ClaudeBot` | Anthropic | training | yes |
| `Claude-SearchBot` | Anthropic | search-index | yes |
| `Claude-User` | Anthropic | user-triggered | yes |
| `PerplexityBot` | Perplexity | search-index | yes |
| `Perplexity-User` | Perplexity | user-triggered | no; vendor says it generally ignores robots.txt |
| `Google-Extended` | Google | training | yes (robots.txt product token) |
| `Google-CloudVertexBot` | Google | other (Vertex AI Agents) | yes |
| `Applebot-Extended` | Apple | training | yes (robots.txt product token) |
| `CCBot` | Common Crawl | training | yes |
| `Amazonbot` | Amazon | training | yes |
| `Amzn-SearchBot` | Amazon | search-index | yes |
| `Amzn-User` | Amazon | user-triggered | no; vendor says it may not follow all directives |
| `Meta-ExternalAgent` | Meta | training | yes |
| `Meta-ExternalFetcher` | Meta | user-triggered | no; vendor says it may bypass robots.txt |
| `Bytespider` | ByteDance | search-index | yes |
| `DuckAssistBot` | DuckDuckGo | search-index | yes |
| `MistralAI-User` | Mistral AI | user-triggered | yes |

Blocking a search-index bot can reduce AI search visibility. Blocking a training bot opts the site out of that training crawl. User-triggered bots that vendors say may ignore robots.txt are reported, but a robots.txt Disallow for those bots does not change the score.

## CLI

```bash
agent-crawler-check <url> [options]
```

| Flag | Description |
| --- | --- |
| `--json` | Print the full result as JSON |
| `--fail-below <0-100>` | Exit with code `1` if the score is below the threshold |
| `--timeout <ms>` | Per-request timeout (default `10000`) |
| `--user-agent <ua>` | Override the outbound `User-Agent` header |
| `--help` | Show usage |
| `--version` | Show the package version |

Examples:

```bash
npx agent-crawler-check https://example.com --json
npx agent-crawler-check https://example.com --fail-below 70
npx agent-crawler-check https://example.com --timeout 5000 --user-agent "MyBot/1.0"
```

Exit codes:

- `0` — check completed, and the score meets `--fail-below` when that flag is set
- `1` — score is below `--fail-below`
- `2` — invalid usage or the check could not start

## Checks

1. **robots.txt AI crawler audit** — fetches `/robots.txt`, parses `User-agent`, `Allow`, `Disallow`, and `Sitemap`, then evaluates explicit and effective access for the supported AI crawlers listed above and the `*` fallback. Path matching follows longest-match rules, including `*` wildcards and `$` end anchors. A specific bot group overrides `*`. Findings include vendor, purpose, and whether the vendor says the bot honors robots.txt, so the report can explain the impact of blocking.
2. **llms.txt and llms-full.txt** — checks HTTP 200, a non-HTML text/markdown content type, H1 title, blockquote summary, Markdown links, and byte size.
3. **Markdown / content negotiation** — requests the target URL with `Accept: text/markdown`, then looks for `<link rel="alternate" type="text/markdown">`, a `Link` header alternate, or a `.md` mirror (`/page.md`, `/page.html.md`, `/index.md`).
4. **Discovery and metadata** — checks sitemap reachability (`/sitemap.xml` or a `Sitemap:` URL from robots.txt), the canonical tag, and `robots` meta / `X-Robots-Tag` values such as `noindex`, `noai`, and `noimageai`.

## GitHub Action

```yaml
name: Agent readiness
on:
  pull_request:
  workflow_dispatch:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: MD-Spot/agent-crawler-check@v0.2.0
        with:
          url: https://example.com
          fail-below: 70
```

Inputs:

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `url` | yes | | Domain or URL to check |
| `fail-below` | no | | Fail the step if the score is below this value |
| `timeout` | no | `10000` | Request timeout in milliseconds |
| `user-agent` | no | | Custom `User-Agent` header |
| `json` | no | `false` | Print JSON instead of the terminal report |

The action exposes a `score` output.

## Programmatic API

```ts
import { check } from "agent-crawler-check";

const result = await check("https://example.com", {
  timeoutMs: 10_000,
  userAgent: "agent-crawler-check/0.2.0",
});

console.log(result.score);
for (const finding of result.findings) {
  console.log(finding.status, finding.message);
}
```

`check()` uses native `fetch`. Pass `options.fetch` to inject a custom implementation, which is useful in tests.

Other exports include `parseRobotsTxt`, `evaluateBotAccess`, `parseLlmsStructure`, `scoreCheck`, `formatReport`, `AI_CRAWLERS`, `AI_CRAWLER_CATALOG`, and `getCrawlerInfo`.

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
```

Tests mock HTTP responses and do not call the live network.

## License

MIT

Maintained by [mdspot](https://www.md-spot.com). Full GEO and agent-readiness support is available from mdspot.
