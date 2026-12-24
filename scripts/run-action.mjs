import { appendFileSync } from "node:fs";
import { check } from "../dist/index.js";
import { formatJson, formatReport } from "../dist/index.js";

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

const url = required("INPUT_URL");
const failBelowRaw = process.env.INPUT_FAIL_BELOW ?? "";
const timeoutRaw = process.env.INPUT_TIMEOUT || "10000";
const userAgent = process.env.INPUT_USER_AGENT || undefined;
const json = (process.env.INPUT_JSON || "false").toLowerCase() === "true";

const timeoutMs = Number(timeoutRaw);
if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
  console.error("timeout must be a positive number of milliseconds");
  process.exit(2);
}

let failBelow;
if (failBelowRaw !== "") {
  failBelow = Number(failBelowRaw);
  if (!Number.isFinite(failBelow) || failBelow < 0 || failBelow > 100) {
    console.error("fail-below must be a number between 0 and 100");
    process.exit(2);
  }
}

const result = await check(url, {
  timeoutMs,
  ...(userAgent ? { userAgent } : {}),
});

process.stdout.write(json ? formatJson(result) : `${formatReport(result)}\n`);

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `score=${result.score}\n`);
}

if (failBelow !== undefined && result.score < failBelow) {
  console.error(`Score ${result.score} is below fail-below ${failBelow}.`);
  process.exit(1);
}
