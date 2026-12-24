#!/usr/bin/env node

import { check } from "./check.js";
import { formatJson, formatReport } from "./report.js";
import { DEFAULT_TIMEOUT_MS, DEFAULT_USER_AGENT } from "./types.js";

export interface CliIo {
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
}

export interface CliArgs {
  url?: string;
  json: boolean;
  failBelow?: number;
  timeoutMs: number;
  userAgent: string;
  help: boolean;
  version: boolean;
}

const VERSION = "0.1.0";

export function helpText(): string {
  return `agent-crawler-check — check AI crawler access, llms.txt, and Markdown agent-readiness

Usage:
  agent-crawler-check <url> [options]
  npx agent-crawler-check <url> [options]

Options:
  --json                 Print machine-readable JSON
  --fail-below <0-100>   Exit with code 1 if the score is below this threshold
  --timeout <ms>         Request timeout in milliseconds (default: ${DEFAULT_TIMEOUT_MS})
  --user-agent <ua>      User-Agent header for outbound requests
  --help                 Show this help
  --version              Show version
`;
}

export function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    json: false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    userAgent: DEFAULT_USER_AGENT,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;

    if (token === "--help" || token === "-h") {
      args.help = true;
      continue;
    }
    if (token === "--version" || token === "-v") {
      args.version = true;
      continue;
    }
    if (token === "--json") {
      args.json = true;
      continue;
    }
    if (token === "--fail-below") {
      const value = argv[++i];
      if (value === undefined) {
        throw new Error("--fail-below requires a number between 0 and 100.");
      }
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        throw new Error("--fail-below must be a number between 0 and 100.");
      }
      args.failBelow = parsed;
      continue;
    }
    if (token === "--timeout") {
      const value = argv[++i];
      if (value === undefined) {
        throw new Error("--timeout requires a millisecond value.");
      }
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error("--timeout must be a positive number of milliseconds.");
      }
      args.timeoutMs = parsed;
      continue;
    }
    if (token === "--user-agent") {
      const value = argv[++i];
      if (!value) {
        throw new Error("--user-agent requires a value.");
      }
      args.userAgent = value;
      continue;
    }
    if (token.startsWith("-")) {
      throw new Error(`Unknown option: ${token}`);
    }
    if (args.url) {
      throw new Error("Provide a single URL or domain.");
    }
    args.url = token;
  }

  return args;
}

export async function runCli(
  argv: string[],
  io: CliIo = { stdout: process.stdout, stderr: process.stderr },
  checkFn: typeof check = check,
): Promise<number> {
  let args: CliArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    io.stderr.write("Run with --help for usage.\n");
    return 2;
  }

  if (args.help) {
    io.stdout.write(helpText());
    return 0;
  }
  if (args.version) {
    io.stdout.write(`${VERSION}\n`);
    return 0;
  }
  if (!args.url) {
    io.stderr.write("A URL or domain is required.\n");
    io.stderr.write("Run with --help for usage.\n");
    return 2;
  }

  try {
    const result = await checkFn(args.url, {
      timeoutMs: args.timeoutMs,
      userAgent: args.userAgent,
    });

    io.stdout.write(args.json ? formatJson(result) : `${formatReport(result)}\n`);

    if (args.failBelow !== undefined && result.score < args.failBelow) {
      io.stderr.write(
        `Score ${result.score} is below --fail-below ${args.failBelow}.\n`,
      );
      return 1;
    }
    return 0;
  } catch (error) {
    io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
}

async function main(): Promise<void> {
  const code = await runCli(process.argv.slice(2));
  process.exit(code);
}

if (!process.env.VITEST) {
  void main();
}
