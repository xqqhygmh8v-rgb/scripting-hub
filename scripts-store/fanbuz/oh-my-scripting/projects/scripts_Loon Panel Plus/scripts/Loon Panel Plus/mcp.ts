// Loon iOS/macOS local loopback MCP client.
// Authentication stays on 127.0.0.1 and keys remain strictly in Keychain.
import { fetch } from "scripting"
import { getApiSecret, getApiUrl } from "./settings"

type Input = { type?: string; enum?: (string | number)[] }
type Tool = { name: string; inputSchema?: { properties?: Record<string, Input>; required?: string[] } }
export type Tools = { time: number; listed: boolean; list: Tool[] }
type Args = Record<string, string | number | boolean>
type Action = { name: string; args: Args }

export type Capabilities = {
  listed: boolean
  status: boolean
  policies: boolean
  policyDetail: boolean
  stats: boolean
  policyStats: boolean
  memory: boolean
  domains: boolean
  benchmark: boolean
  select: boolean
  mode: boolean
}

const TOOLS_KEY = "loonplus.tools.2"
let serial = 0

export const forgetTools = () => Storage.remove(TOOLS_KEY)

export function decode(text: string, id: number): any {
  const raw = text.trim()
  const packets = raw.startsWith("{")
    ? [raw]
    : raw.split(/\r?\n\r?\n/).map((frame) =>
        frame
          .split(/\r?\n/)
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trim())
          .join("\n"),
      )
  for (const packet of packets) {
    let value: any
    try {
      value = JSON.parse(packet)
    } catch {
      continue
    }
    if (value && String(value.id) === String(id) && (value.result || value.error)) return value
  }
  throw new Error("未收到有效的 MCP 回复，请核对本机端口")
}

function failure(tool: string, message: string): Error {
  if (/retention_disabled|request_enable|request.*disabled|请求记录.*[关未]/i.test(message)) {
    return new Error("Loon 没有开启请求记录")
  }
  if (/unauthori[sz]ed|authentication|invalid.token|鉴权/i.test(message)) {
    return new Error("MCP 密钥鉴权失败，请检查设置")
  }
  if (/ambiguous/i.test(message)) {
    return new Error("有重名的节点，Loon 不知道该测哪一个")
  }
  if (/denied|permission|forbidden|disabled|权限/i.test(message)) {
    return new Error(`Loon 未授权 ${tool}`)
  }
  if (/not found|unknown tool|not supported/i.test(message)) {
    return new Error(`当前 Loon 版本未提供 ${tool}`)
  }
  return new Error(`Loon 调用失败 · ${tool}`)
}

async function rpc(method: string, params: any, timeout: number) {
  const id = ++serial
  const name = params.name || "tools/list"
  const token = getApiSecret()
  const url = getApiUrl()
  let res
  try {
    res = await fetch(url, {
      method: "POST",
      timeout,
      allowInsecureRequest: true,
      handleRedirect: async () => null,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    })
  } catch {
    throw new Error("无法连接本机 Loon，请检查 MCP 开关与端口")
  }
  if (res.status === 401 || res.status === 403) throw new Error("MCP 鉴权失败，请检查密钥与权限")
  if (!res.ok) throw new Error(`Loon MCP HTTP ${res.status}`)
  let raw: string
  try {
    raw = await res.text()
  } catch {
    throw new Error("无法读取 MCP 响应内容")
  }
  const packet = decode(raw, id)
  if (packet.error || packet.result?.isError) throw failure(name, JSON.stringify(packet.error || packet.result?.content))
  return packet.result
}

export async function mcp(name: string, args: Args = {}, timeout = 5): Promise<any> {
  const result = await rpc("tools/call", { name, arguments: args }, timeout)
  let value = result.structuredContent
  if (!value) {
    const text = result.content?.find((c: any) => c.type === "text" || c.text)?.text || ""
    try {
      value = JSON.parse(text)
    } catch {
      if (/failed|error|disabled|denied|失败|权限/i.test(text)) throw failure(name, text)
      // Some write tools return a plain acknowledgement; caller performs readback.
      value = { text }
    }
  }
  if (value?.error || value?.success === false || value?.ok === false) throw failure(name, JSON.stringify(value))
  return value?.data && typeof value.data === "object" && !value.items ? value.data : value
}

export async function discover(force = false): Promise<Tools> {
  const cached = Storage.get<Tools>(TOOLS_KEY)
  if (!force && cached && Date.now() - cached.time < 600_000) return cached
  const list: Tool[] = []
  let cursor = ""
  try {
    for (let page = 0; page < 8; page++) {
      const r = await rpc("tools/list", cursor ? { cursor } : {}, 4)
      if (!Array.isArray(r.tools)) throw new Error("缺少工具列表")
      for (const tool of r.tools) {
        if (!/^loon_(?:policy|mode|flow|set_mode|set_flow|benchmark_node|request_stats|request_list|rule_explain|memory|request_top|status|group)/.test(tool.name)) continue
        const fields: Record<string, Input> = {}
        for (const [k, v] of Object.entries(tool.inputSchema?.properties || {})) {
          const spec = v as Input
          fields[k] = { type: spec.type, enum: spec.enum }
        }
        list.push({ name: tool.name, inputSchema: { properties: fields, required: tool.inputSchema?.required || [] } })
      }
      if (!r.nextCursor || cursor === r.nextCursor) break
      cursor = r.nextCursor
    }
    const result: Tools = { time: Date.now(), listed: true, list }
    Storage.set(TOOLS_KEY, result)
    return result
  } catch {
    return { time: Date.now(), listed: false, list: [] }
  }
}

function match(tools: Tools, allowed: string[], fields: string[][], values: string[]): Action | undefined {
  for (const tool of tools.list) {
    if (!allowed.includes(tool.name)) continue
    const props = tool.inputSchema?.properties ?? {}
    const args: Args = {}
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i].find((k) => k in props && (!props[k].type || props[k].type === "string") && !(k in args))
      if (field) args[field] = values[i]
    }
    if (Object.keys(args).length === fields.length && tool.inputSchema?.required?.every((k) => k in args)) return { name: tool.name, args }
  }
}

const GROUP_FIELDS = ["group", "groupName", "policyGroup", "policyGroupName", "policyName", "name"]

export function details(tools: Tools, group: string): Action | undefined {
  return match(
    tools,
    ["loon_policy_get", "loon_policy_info", "loon_policy_detail", "loon_policy_group_get", "loon_group_get"],
    [[...GROUP_FIELDS, "policy"]],
    [group],
  )
}

export function selection(tools: Tools, group: string, node: string): Action | undefined {
  return match(
    tools,
    ["loon_policy_select", "loon_policy_group_select", "loon_policy_switch", "loon_policy_set", "loon_group_select", "loon_policy_set_selected"],
    [
      [...GROUP_FIELDS, "policy"],
      [
        "node",
        "nodeName",
        "member",
        "memberName",
        "selected",
        "selection",
        "select",
        "selectName",
        "target",
        "targetName",
        "policy",
        "policyName",
        "name",
      ],
    ],
    [group, node],
  )
}

export function modeArgument(tools: Tools, mode: number): Action | undefined {
  if (![0, 1, 2].includes(mode)) return
  for (const tool of tools.list) {
    if (!["loon_mode_set", "loon_mode_switch", "loon_flow_mode_set", "loon_set_flow_mode", "loon_set_mode", "loon_mode_set_flow"].includes(tool.name)) {
      continue
    }
    const props = tool.inputSchema?.properties ?? {}
    const k = ["flowMode", "mode", "flow", "runningMode"].find((x) => x in props)
    if (!k || !tool.inputSchema?.required?.every((x) => x === k)) continue
    const spec = props[k]
    const names = [["direct"], ["rule", "auto"], ["global", "proxy"]][mode]
    const val = spec.enum?.find((v) => typeof v === "string" && names.includes(v.toLowerCase()))
    if (val !== undefined) return { name: tool.name, args: { [k]: val } }
    if (spec.type === "string" && !spec.enum) return { name: tool.name, args: { [k]: names[0] } }
  }
}

export function hasTool(tools: Tools, name: string): boolean {
  return !tools.listed || tools.list.some((t) => t.name === name)
}

export function inspectCapabilities(tools: Tools, modeKnown: boolean): Capabilities {
  const statsTool = tools.list.find((t) => t.name === "loon_request_stats")
  return {
    listed: tools.listed,
    status: true,
    policies: hasTool(tools, "loon_policy_list"),
    policyDetail: !tools.listed || Boolean(details(tools, "")),
    stats: hasTool(tools, "loon_request_stats"),
    policyStats: !tools.listed || Boolean(statsTool?.inputSchema?.properties?.policy),
    memory: hasTool(tools, "loon_memory"),
    domains: hasTool(tools, "loon_request_top"),
    benchmark: hasTool(tools, "loon_benchmark_node"),
    select: Boolean(selection(tools, "", "")),
    mode: modeKnown && [0, 1, 2].every((i) => Boolean(modeArgument(tools, i))),
  }
}
