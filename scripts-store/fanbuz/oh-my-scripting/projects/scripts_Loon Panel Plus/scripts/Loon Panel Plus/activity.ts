import { discover, hasTool, mcp, Tools } from "./mcp"

/** A request that Loon handled, and the rule that decided where it went. */
export type Hit = {
  id: string
  t: number
  host: string
  /** Empty when Loon doesn't say. */
  rule: string
  kind: string
  /** The node or policy the request ended up on. */
  exit: string
  /** Every policy on the way there, starting with the one the rule names. */
  path: string[]
  result: "ok" | "failed" | "blocked"
}

export type Activity = { t: number; hits: Hit[]; error: string }

export const ACTIVITY_KEY = "loonplus.activity"
// The most Loon returns at once.
const LIMIT = 50
const EXPLAINED = 8

const text = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? String(value).trim() : "")

function timeOf(value: unknown): number {
  const time = typeof value === "string" && !/^\d+(\.\d+)?$/.test(value.trim()) ? Date.parse(value) : Number(value)
  if (!Number.isFinite(time) || time <= 0) return 0
  return time < 1e11 ? time * 1000 : time
}

/** "DOMAIN-SUFFIX,example.com,Proxy" or an object with the same parts. */
export function parseRule(raw: unknown): { rule: string; kind: string } {
  if (raw && typeof raw === "object") {
    const x = raw as Record<string, unknown>
    const inner = x.rule ?? x.matchedRule
    if (inner && inner !== raw && !x.type && !x.ruleType) return parseRule(inner)
    const kind = text(x.type ?? x.ruleType).toUpperCase()
    const value = text(x.name ?? x.tag ?? x.value ?? x.payload ?? x.content ?? x.rule)
    return name(kind, value)
  }
  const line = text(raw)
  const parts = line.split(",").map((part) => part.trim())
  return parts.length > 1 && /^[A-Z][A-Z0-9-]+$/i.test(parts[0]) ? name(parts[0].toUpperCase(), parts[1]) : name("", line)
}

function name(kind: string, value: string): { rule: string; kind: string } {
  if (/^(FINAL|MATCH)$/i.test(kind) || /^(FINAL|MATCH)$/i.test(value)) return { rule: "兜底规则", kind: "FINAL" }
  // Rule sets are named after their file.
  const file = value.match(/^https?:\/\/.*\/([^/?#]+)/i)?.[1]
  if (!file) return { rule: value || kind, kind: value ? kind : "" }
  let title = file
  try {
    title = decodeURIComponent(file)
  } catch {
    // Keep the name as written.
  }
  return { rule: title.replace(/\.(list|txt|conf|lsr|yaml|yml)$/i, ""), kind: kind || "RULE-SET" }
}

export function parseHit(x: any): Hit | undefined {
  const host = text(x?.host ?? x?.domain ?? x?.remoteHost ?? x?.url)
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/[/?#].*$/, "")
  if (!host) return undefined
  const path = (text(x.policyPath) || text(x.node) || text(x.policy)).split(/\s*(?:▶|->|→|>)\s*/).filter(Boolean)
  const exit = path[path.length - 1] ?? ""
  const status = text(x.status)
  const isBlocked = /reject|block/i.test(status) || /^REJECT/i.test(exit)
  return {
    id: text(x.id ?? x.requestId),
    t: timeOf(x.requestStartTime ?? x.startTime ?? x.startedAt ?? x.time),
    host,
    ...parseRule(x.matchedRule ?? x.rule),
    exit: exit || "DIRECT",
    path,
    result: isBlocked ? "blocked" : /fail|error|timeout/i.test(status) ? "failed" : "ok",
  }
}

/** How to ask for one request's rule, if this version of Loon can. */
function explainer(tools: Tools): ((id: string) => Promise<unknown>) | undefined {
  const tool = tools.list.find((item) => item.name === "loon_rule_explain")
  const fields = tool?.inputSchema?.properties ?? {}
  const field = ["requestId", "request_id", "request", "id"].find((key) => key in fields)
  if (!tool || !field || tool.inputSchema?.required?.some((key) => key !== field)) return undefined
  const isNumber = /^(integer|number)$/.test(fields[field].type ?? "")
  return (id) => mcp(tool.name, { [field]: isNumber ? Number(id) : id }, 4)
}

export function cachedActivity(): Activity | null {
  return Storage.get<Activity>(ACTIVITY_KEY)
}

/** Reads what Loon has recorded. Recording itself is never turned on from here. */
export async function loadActivity(): Promise<Activity> {
  try {
    const tools = await discover()
    if (tools.listed && !hasTool(tools, "loon_request_list")) throw new Error("Loon 没有开放请求记录")
    const data = await mcp("loon_request_list", { limit: LIMIT })
    const items = data.items ?? data.requests ?? data.results ?? data
    const hits = (Array.isArray(items) ? items : []).flatMap((item) => parseHit(item) ?? []).sort((a, b) => b.t - a.t)

    const explain = explainer(tools)
    if (explain) {
      const unknown = hits.slice(0, EXPLAINED).filter((hit) => !hit.rule && hit.id)
      await Promise.all(
        unknown.map(async (hit) => {
          try {
            Object.assign(hit, parseRule(await explain(hit.id)))
          } catch {
            // The host and the node still say something without the rule.
          }
        }),
      )
    }
    const activity = { t: Date.now(), hits, error: "" }
    Storage.set(ACTIVITY_KEY, activity)
    return activity
  } catch (e) {
    return { t: Date.now(), hits: cachedActivity()?.hits ?? [], error: e instanceof Error ? e.message : "没有读到请求记录" }
  }
}

export type RuleCount = { rule: string; kind: string; count: number }

/** The rules behind the recent requests, busiest first. */
export function countRules(hits: Hit[]): RuleCount[] {
  const counts = new Map<string, RuleCount>()
  for (const { rule, kind } of hits) {
    if (!rule) continue
    const known = counts.get(rule)
    if (known) known.count++
    else counts.set(rule, { rule, kind, count: 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
}

/** The policy groups that rules sent recent requests to, latest first. */
export function activeGroups(hits: Hit[], names: string[]): string[] {
  const known = new Set(names)
  return [...new Set(hits.flatMap((hit) => hit.path.find((name) => known.has(name)) ?? []))]
}

/** Made-up requests for widget previews. */
export function sampleActivity(): Activity {
  const now = Date.now()
  const groups = ["AI 服务", "流媒体", "", "国内直连", "国际研发", "Proxy", "Proxy"]
  const rows: [string, string, string, string, Hit["result"]][] = [
    ["OpenAI", "RULE-SET", "api.openai.com", "🇺🇸 硅谷 01", "ok"],
    ["YouTube", "RULE-SET", "i.ytimg.com", "🇭🇰 香港 IEPL 02", "ok"],
    ["广告拦截", "RULE-SET", "ads.example.com", "REJECT", "blocked"],
    ["CN", "GEOIP", "www.example.cn", "DIRECT", "ok"],
    ["github.com", "DOMAIN-SUFFIX", "api.github.com", "🇯🇵 东京 01", "ok"],
    ["兜底规则", "FINAL", "cdn.example.net", "🇸🇬 新加坡 01", "ok"],
    ["Telegram", "RULE-SET", "192.0.2.1", "🇸🇬 新加坡 01", "ok"],
  ]
  // Repeated unevenly, so that some rules come up more than others.
  const order = [0, 1, 2, 3, 4, 5, 6, 1, 0, 2, 1, 3, 0, 1, 2, 5, 1, 0, 3, 1, 4, 0, 1, 2]
  const hits = order.map((row, index) => {
    const [rule, kind, host, exit, result] = rows[row]
    return { id: String(index), t: now - index * 7_000, rule, kind, host, exit, path: [groups[row], exit].filter(Boolean), result }
  })
  return { t: now, hits, error: "" }
}
