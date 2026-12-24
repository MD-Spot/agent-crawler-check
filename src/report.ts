import type { CheckResult, Finding, FindingCategory } from "./types.js";

const CATEGORY_TITLES: Record<FindingCategory, string> = {
  robots: "robots.txt AI crawler access",
  llms: "llms.txt",
  markdown: "Markdown / content negotiation",
  discovery: "Discovery and metadata",
};

const STATUS_LABEL: Record<Finding["status"], string> = {
  pass: "PASS",
  warn: "WARN",
  fail: "FAIL",
};

function colorEnabled(): boolean {
  return Boolean(process.stdout.isTTY) && process.env.NO_COLOR === undefined;
}

function paint(code: string, text: string): string {
  if (!colorEnabled()) return text;
  return `\u001b[${code}m${text}\u001b[0m`;
}

function statusPaint(status: Finding["status"], text: string): string {
  if (status === "pass") return paint("32", text);
  if (status === "warn") return paint("33", text);
  return paint("31", text);
}

function scorePaint(score: number): string {
  const text = `${score}/100`;
  if (score >= 80) return paint("32", text);
  if (score >= 50) return paint("33", text);
  return paint("31", text);
}

export function formatReport(result: CheckResult): string {
  const lines: string[] = [];
  lines.push(`agent-crawler-check  ${result.url}`);
  lines.push("");
  lines.push(`Score  ${scorePaint(result.score)}`);
  lines.push("");

  const categories: FindingCategory[] = [
    "robots",
    "llms",
    "markdown",
    "discovery",
  ];

  for (const category of categories) {
    lines.push(CATEGORY_TITLES[category]);
    const findings = result.findings.filter((item) => item.category === category);
    for (const item of findings) {
      const label = statusPaint(item.status, STATUS_LABEL[item.status].padEnd(4));
      lines.push(`  ${label}  ${item.message}`);
      if (item.suggestion && item.status !== "pass") {
        lines.push(`        Fix: ${item.suggestion}`);
      }
    }
    lines.push("");
  }

  const fails = result.findings.filter((item) => item.status === "fail").length;
  const warns = result.findings.filter((item) => item.status === "warn").length;
  const passes = result.findings.filter((item) => item.status === "pass").length;
  lines.push(`${passes} passed, ${warns} warnings, ${fails} failed`);

  return lines.join("\n");
}

export function formatJson(result: CheckResult): string {
  return `${JSON.stringify(result, null, 2)}\n`;
}
