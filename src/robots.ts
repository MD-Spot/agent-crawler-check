import {
  AI_CRAWLERS,
  getCrawlerInfo,
  type AccessDecision,
  type BotAccess,
  type ParsedRobots,
  type RobotsGroup,
  type RobotsRule,
} from "./types.js";

function stripComment(line: string): string {
  const hash = line.indexOf("#");
  return (hash === -1 ? line : line.slice(0, hash)).trim();
}

function parseDirective(line: string): { field: string; value: string } | null {
  const colon = line.indexOf(":");
  if (colon === -1) return null;
  const field = line.slice(0, colon).trim().toLowerCase();
  const value = line.slice(colon + 1).trim();
  if (!field) return null;
  return { field, value };
}

export function parseRobotsTxt(content: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let sawRule = false;

  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/);

  for (const raw of lines) {
    const line = stripComment(raw);
    if (!line) continue;

    const directive = parseDirective(line);
    if (!directive) continue;

    if (directive.field === "sitemap") {
      if (directive.value) sitemaps.push(directive.value);
      continue;
    }

    if (directive.field === "user-agent") {
      if (!current || sawRule) {
        current = { userAgents: [], rules: [] };
        groups.push(current);
        sawRule = false;
      }
      if (directive.value) {
        current.userAgents.push(directive.value);
      }
      continue;
    }

    if (directive.field === "allow" || directive.field === "disallow") {
      if (!current) {
        current = { userAgents: ["*"], rules: [] };
        groups.push(current);
      }
      current.rules.push({
        type: directive.field,
        path: directive.value,
      });
      sawRule = true;
    }
  }

  return { groups, sitemaps };
}

function escapeRegex(value: string): string {
  return value.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
}

export function robotsPatternMatches(pattern: string, path: string): boolean {
  if (pattern === "") return false;

  let source = pattern;
  let anchoredEnd = false;
  if (source.endsWith("$")) {
    anchoredEnd = true;
    source = source.slice(0, -1);
  }

  let regex = "^";
  for (const char of source) {
    regex += char === "*" ? ".*" : escapeRegex(char);
  }
  if (anchoredEnd) regex += "$";

  return new RegExp(regex).test(path);
}

function userAgentMatches(ruleAgent: string, bot: string): boolean {
  if (ruleAgent === "*") return bot === "*";
  return ruleAgent.toLowerCase() === bot.toLowerCase();
}

function groupsForBot(parsed: ParsedRobots, bot: string): {
  groups: RobotsGroup[];
  explicit: boolean;
  matchedUserAgent: string | null;
} {
  if (bot === "*") {
    const star = parsed.groups.filter((group) =>
      group.userAgents.some((agent) => agent === "*"),
    );
    return {
      groups: star,
      explicit: star.length > 0,
      matchedUserAgent: star.length > 0 ? "*" : null,
    };
  }

  const specific = parsed.groups.filter((group) =>
    group.userAgents.some((agent) => userAgentMatches(agent, bot)),
  );
  if (specific.length > 0) {
    return { groups: specific, explicit: true, matchedUserAgent: bot };
  }

  const star = parsed.groups.filter((group) =>
    group.userAgents.some((agent) => agent === "*"),
  );
  return {
    groups: star,
    explicit: false,
    matchedUserAgent: star.length > 0 ? "*" : null,
  };
}

function compareRules(a: RobotsRule, b: RobotsRule): number {
  if (b.path.length !== a.path.length) {
    return b.path.length - a.path.length;
  }
  if (a.type === b.type) return 0;
  return a.type === "allow" ? -1 : 1;
}

export function evaluatePathAccess(
  rules: RobotsRule[],
  path: string,
): { decision: AccessDecision; matchedRule: RobotsRule | null } {
  const matching = rules.filter((rule) => {
    if (rule.type === "disallow" && rule.path === "") return false;
    if (rule.path === "") return false;
    return robotsPatternMatches(rule.path, path);
  });

  if (matching.length === 0) {
    return { decision: "allow", matchedRule: null };
  }

  matching.sort(compareRules);
  const winner = matching[0]!;
  return {
    decision: winner.type === "allow" ? "allow" : "disallow",
    matchedRule: winner,
  };
}

function withCrawlerMetadata(access: BotAccess): BotAccess {
  const info = getCrawlerInfo(access.bot);
  if (!info) return access;
  return {
    ...access,
    vendor: info.vendor,
    purpose: info.purpose,
    honorsRobotsTxt: info.honorsRobotsTxt,
  };
}

export function evaluateBotAccess(
  parsed: ParsedRobots,
  bot: string,
  path: string,
): BotAccess {
  const { groups, explicit, matchedUserAgent } = groupsForBot(parsed, bot);
  const rules = groups.flatMap((group) => group.rules);
  const { decision, matchedRule } = evaluatePathAccess(rules, path);

  return withCrawlerMetadata({
    bot,
    explicit,
    matchedUserAgent,
    decision,
    matchedRule,
  });
}

export function auditBots(parsed: ParsedRobots, path: string): BotAccess[] {
  const bots = [...AI_CRAWLERS, "*"];
  return bots.map((bot) => evaluateBotAccess(parsed, bot, path));
}

export function defaultAllowBots(): BotAccess[] {
  return [...AI_CRAWLERS, "*"].map((bot) =>
    withCrawlerMetadata({
      bot,
      explicit: false,
      matchedUserAgent: null,
      decision: "allow" as const,
      matchedRule: null,
    }),
  );
}

export function defaultDisallowBots(): BotAccess[] {
  return [...AI_CRAWLERS, "*"].map((bot) =>
    withCrawlerMetadata({
      bot,
      explicit: false,
      matchedUserAgent: null,
      decision: "disallow" as const,
      matchedRule: null,
    }),
  );
}
