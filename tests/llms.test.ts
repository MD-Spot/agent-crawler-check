import { describe, expect, it } from "vitest";
import { auditLlmsFile, parseLlmsStructure } from "../src/llms.js";
import type { FetchResult } from "../src/types.js";
import { SAMPLE_LLMS } from "./helpers.js";

function result(partial: Partial<FetchResult> & { body: string }): FetchResult {
  return {
    requestedUrl: "https://example.com/llms.txt",
    finalUrl: "https://example.com/llms.txt",
    ok: true,
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8" },
    bytes: new TextEncoder().encode(partial.body).byteLength,
    contentType: "text/plain; charset=utf-8",
    ...partial,
  };
}

describe("parseLlmsStructure", () => {
  it("detects H1, blockquote summary, and markdown links", () => {
    const parsed = parseLlmsStructure(SAMPLE_LLMS);
    expect(parsed.hasH1).toBe(true);
    expect(parsed.title).toBe("Example Site");
    expect(parsed.hasBlockquote).toBe(true);
    expect(parsed.markdownLinkCount).toBe(1);
  });

  it("accepts a leading BOM", () => {
    const parsed = parseLlmsStructure(`\uFEFF# Title\n\n> Summary\n`);
    expect(parsed.hasH1).toBe(true);
    expect(parsed.hasBlockquote).toBe(true);
  });

  it("reports missing structure", () => {
    const parsed = parseLlmsStructure("just some text");
    expect(parsed.hasH1).toBe(false);
    expect(parsed.hasBlockquote).toBe(false);
    expect(parsed.markdownLinkCount).toBe(0);
  });
});

describe("auditLlmsFile", () => {
  it("marks a well-formed llms.txt as present", () => {
    const audit = auditLlmsFile(
      "https://example.com/llms.txt",
      result({ body: SAMPLE_LLMS }),
    );
    expect(audit.present).toBe(true);
    expect(audit.looksLikeHtml).toBe(false);
    expect(audit.hasH1).toBe(true);
    expect(audit.bytes).toBeGreaterThan(20);
  });

  it("flags HTML bodies even when status is 200", () => {
    const audit = auditLlmsFile(
      "https://example.com/llms.txt",
      result({
        body: "<!doctype html><html><body>Not found</body></html>",
        contentType: "text/html",
        headers: { "content-type": "text/html" },
      }),
    );
    expect(audit.present).toBe(true);
    expect(audit.looksLikeHtml).toBe(true);
    expect(audit.hasH1).toBe(false);
  });

  it("treats non-200 responses as missing", () => {
    const audit = auditLlmsFile(
      "https://example.com/llms.txt",
      result({ body: "missing", status: 404, ok: false }),
    );
    expect(audit.present).toBe(false);
    expect(audit.status).toBe(404);
  });
});
