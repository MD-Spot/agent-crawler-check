# Changelog

## 0.2.0

- Added verified AI crawlers: `OAI-AdsBot`, `Meta-ExternalFetcher`, `Amzn-SearchBot`, `Amzn-User`, `Bytespider`, `DuckAssistBot`, `MistralAI-User`, and `Google-CloudVertexBot`.
- Added per-crawler metadata (vendor, purpose, whether the vendor says the bot honors robots.txt) on `AI_CRAWLER_CATALOG` and on robots.txt bot results.
- Updated scoring so search-index blocks weigh more than training blocks, and user-triggered bots that vendors say may ignore robots.txt do not change the score.
- Documented How to workflows and a supported-crawler table in the README.
