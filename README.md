# agent-crawler-check

Check whether a domain or URL is reachable for AI crawlers and usable by agents. `agent-crawler-check` audits `robots.txt` rules for major AI bots, validates `llms.txt` / `llms-full.txt`, tests Markdown content negotiation, and inspects discovery metadata such as sitemaps, canonical tags, and `noindex` / `noai` directives.

It ships as a CLI, a TypeScript library, and a GitHub Action. The result is a deterministic 0–100 score plus structured `pass` / `warn` / `fail` findings with fix suggestions.

## Quickstart

```bash
npx agent-crawler-check example.com
npx agent-crawler-check https://example.com/docs
```

Node.js 20 or newer is required.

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

1. **robots.txt AI crawler audit** — fetches `/robots.txt`, parses `User-agent`, `Allow`, `Disallow`, and `Sitemap`, then evaluates explicit and effective access for `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Google-Extended`, `Applebot-Extended`, `CCBot`, `Amazonbot`, `Meta-ExternalAgent`, and the `*` fallback. Path matching follows longest-match rules, including `*` wildcards and `$` end anchors. A specific bot group overrides `*`.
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
      - uses: MD-Spot/agent-crawler-check@v0.1.0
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
  userAgent: "agent-crawler-check/0.1.0",
});

console.log(result.score);
for (const finding of result.findings) {
  console.log(finding.status, finding.message);
}
```

`check()` uses native `fetch`. Pass `options.fetch` to inject a custom implementation, which is useful in tests.

Other exports include `parseRobotsTxt`, `evaluateBotAccess`, `parseLlmsStructure`, `scoreCheck`, and `formatReport`.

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

Maintained by [mdspot](https://www.md-spot.com) — GEO & Agent-Readiness for E-Commerce
