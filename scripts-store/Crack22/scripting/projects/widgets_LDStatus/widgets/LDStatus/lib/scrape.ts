import { t } from "./i18n"
declare const WebViewController: any
import type { Requirement, Snapshot, SiteConfig } from "./model"

export type ExtractResult = {
  stage: string
  url: string
  title: string
  username: string
  level: number
  window: string
  allMet: boolean | null
  reqs: Requirement[]
  diagnostic?: string
}

// 序列化后在网页内独立执行。所有读数都来自页面，缺失与 0 严格区分。
function pageExtract(): ExtractResult {
  const out: ExtractResult = {
    stage: "unknown", url: location.href, title: document.title,
    username: "", level: -1, window: "", allMet: null, reqs: [],
  }
  if (!document.body) return out
  const root = document.body.cloneNode(true) as HTMLElement
  root.querySelectorAll('script,style,noscript,template,[hidden],.tl3-veto-item').forEach(e => e.remove())
  const clean = (s: string) => s.normalize("NFKC").replace(/[\s\u200b]+/g, "")
  // 无关表格的纯数字行（如日历）连入文本也会污染相邻等级、上限。
  root.querySelectorAll("tr").forEach(row => {
    if (/^\d+$/.test(clean(row.querySelector("td,th")?.textContent || ""))) row.remove()
  })
  const body = clean(root.textContent || "")
  if (/justamoment|checkingyourbrowser|verifyyouarehuman|正在检查|请稍候/i.test(clean(out.title) + body.slice(0, 400))) {
    out.stage = "challenge"
    return out
  }
  // 仅明确的登录界面才标记为未登录。网络异常和陌生页面不能作为登出证据。
  const signIn = /^(?:登录|登入|请先登录|請先登入|登录linux\.do|登入linux\.do|log(?:in|on)|signin|ログイン)$/i
  const prompt = /请先登录|請先登入|登录后方可|需要重新登录|pleasesignin|pleaselogin/i
  if (!/访问天数|阅读帖子|浏览话题|已完成:?\d+\//.test(body) && (
    signIn.test(body) || prompt.test(body.slice(0,220)) ||
    /^https:\/\/(?:connect\.)?linux\.do\/(?:login|session\/login)(?:[/?#]|$)/i.test(out.url) ||
    Array.from(root.querySelectorAll('button,a,[role="button"]')).some(el => signIn.test(clean(el.textContent || '')))
  )) { out.stage = "not-logged-in"; return out }
  // 等级是展示信息，不作为读取升级指标的前置条件。优先采用明确的本人信息。
  const hello = body.match(/(?:你好|您好|欢迎回来),?[^()]{0,64}\(([^()]{1,40})\)[:·,]?(?:信任级别|信任等级|TL)?([0-4])级/i)
  out.username = hello ? hello[1].replace(/^@/, "") : (root.textContent || "").match(/@([\w.-]{1,32})/)?.[1] || ""
  out.window = body.match(/过去\d+天(?:内)?|\d+天内/)?.[0] || ""
  const levels = new Set<number>(), current = new Set<number>()
  if (hello) current.add(Number(hello[2]))
  const levelRe = /((?:当前|目前|你的|您的|我的|本账号|本帐号|现有|current)(?:的)?(?:信任)?(?:等级|等級|级别|級別|level)?|信任(?:等级|等級|级别|級別)|trustlevel|TL)[:·]?(?:为|是)?(?:TL|LV\.?|第)?([0-4])(?!\d)/gi
  let m: RegExpExecArray | null
  while ((m = levelRe.exec(body))) {
    const before = body.slice(Math.max(0,m.index-12),m.index)
    const after = body.slice(levelRe.lastIndex)
    if (/(?:目标|下[一个]*等级|下一级|升级至|升级到|达到|成为|距离|维持|保留|申请|到达|升至|升到|→)[:·]?$/.test(before) || /^(?:级)?的?[·:•-]?(?:升级|晋级|保级)?(?:要求|条件|目标|标准|门槛)/.test(after)) continue
    const explicit = /^(?:当前|目前|你的|您的|我的|本帐|本账|现有|current)/i.test(m[1])
    if (explicit && !/等|级|級|level|TL|LV/i.test(m[0]) && !after.startsWith('级')) continue
    ;(explicit ? current : levels).add(Number(m[2]))
  }
  // 单独读取账号节点，避免相邻的数字徽章或 TL 字样被并入用户名。
  const badgeLevels = new Set<number>()
  const userNodes = Array.from(root.querySelectorAll('span,b,strong,div,p,a,small,h1,h2,h3,li,header,[title],[aria-label],[data-current-trust-level]'))
  const handle = userNodes.find(e => !e.children.length && /^@[\w.-]{1,32}$/.test((e.textContent || '').trim()))
  if (!hello && handle) out.username = (handle.textContent || '').trim().slice(1)
  for (const el of userNodes) {
    const attr = el.getAttribute('data-current-trust-level')
    if (attr && /^[0-4]$/.test(attr)) current.add(Number(attr))
    const label = clean(el.textContent || '')
    const prev = clean(el.previousElementSibling?.textContent || '')
    const next = clean(el.nextElementSibling?.textContent || '')
    if (/(?:目标|下一级|下个等级|升级至|升至|达到|申请|→)[:：]?$/.test(prev) || /^(?:的)?(?:要求|条件|目标|标准|门槛)/.test(next)) continue
    const nearAccount = !!out.username && (prev.endsWith('@'+out.username) || next.startsWith('@'+out.username) || !!el.closest('header,.user-info,.user-card,.profile-info'))
    for (const token of [label,clean(el.getAttribute('title') || ''),clean(el.getAttribute('aria-label') || '')]) {
      const badge = token.match(/^(?:(?:当前|我的|您的)?信任(?:等级|等級|级别|級別)|trustlevel|TL|LV\.?|L)?[:：]?([0-4零一二三四])(?:级|級)?(?:用户|會員|会员)?$/i)
      if (!badge) continue
      const n = '零一二三四'.includes(badge[1]) ? '零一二三四'.indexOf(badge[1]) : Number(badge[1])
      if (/^(?:当前|我的|您的)信任/.test(token) || /^(?:当前|我的|您的)信任(?:等级|级别):?$/.test(prev)) current.add(n)
      else if (/信任|trustlevel/i.test(token) || (nearAccount && /级|級|TL|^L/i.test(token)) || /^信任(?:等级|级别):?$/.test(prev)) badgeLevels.add(n)
    }
  }
  const candidates = current.size ? current : badgeLevels.size ? badgeLevels : levels
  if (candidates.size === 1) out.level = Array.from(candidates)[0]
  if (out.level < 0 && !/访问天数|浏览话题|阅读帖子|已读帖子|升级指标|信任等|信任级|活跃程度|tl\d的?要求/i.test(body)) return out
  out.stage = "partial"
  let total: number | undefined, met: number | undefined
  const summary = /(?:已完成|已达成|已达标):?(\d+)\/(\d+)|(\d+)\/(\d+)项指标/g
  while ((m = summary.exec(body))) {
    const a = Number(m[1] || m[3]), b = Number(m[2] || m[4])
    if (total !== undefined && (a !== met || b !== total)) return out
    met = a
    total = b
  }
  out.diagnostic = 'S'
  if (total === undefined && /(?:已完成|已达成):?(?:[-—?]+|\d+)\//.test(body)) return out

  const names = ["访问天数", "浏览话题", "阅读帖子", "回复话题", "点赞", "获赞", "获赞天数", "获赞用户",
    "累计浏览话题", "累计阅读帖子", "举报获认可的帖子", "举报人数", "阅读时间"]
  const alias: Record<string, string> = {
    访问次数: "访问天数", 浏览的话题: "浏览话题", 已读帖子: "阅读帖子", 浏览帖子: "阅读帖子",
    回复的话题: "回复话题", 送出赞: "点赞", "获赞:单日最高数量": "获赞天数", "获赞:点赞用户数量": "获赞用户",
    举报获认可帖子: "举报获认可的帖子", 被举报的帖子: "举报获认可的帖子", 被举报帖子: "举报获认可的帖子", 发起举报的用户: "举报人数", 举报用户: "举报人数",
    累计浏览的话题: "累计浏览话题", 累计已读帖子: "累计阅读帖子",
  }
  for (const name of names) alias[name] = name
  const keys = Object.keys(alias).sort((a, b) => b.length - a.length).join("|")
  const digits = "(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?[kKmM千万亿]?"
  const value = new RegExp("^(?:上限|目标|当前|至少|最多|[≤≥])?:?(" + digits + ")(?:分钟|天|人|个|次|帖)?(?:未?达标|未?满足|✔|✅|✘|❌)?$")
  const num = (s: string) => {
    const raw = value.exec(clean(s))?.[1]
    if (!raw) return NaN
    const scale: Record<string, number> = { k: 1e3, m: 1e6, 千: 1e3, 万: 1e4, 亿: 1e8 }
    return Math.round(parseFloat(raw.replace(/,/g, "")) * (scale[raw.slice(-1).toLowerCase()] || 1))
  }
  const found = new Map<string, Requirement>()
  let invalid = false
  function add(key: string, current: number, required: number) {
    const name = alias[key], reverse = name.startsWith("举报")
    const prev = found.get(name)
    if (!Number.isSafeInteger(current) || !Number.isSafeInteger(required) || (!reverse && !required) ||
        (prev && (prev.current !== current || prev.required !== required))) {
      invalid = true
      return
    }
    found.set(name, { name, current, required, reverse, ok: reverse ? current <= required : current >= required })
  }

  const pair = new RegExp("(?:当前)?:?(" + digits + ")(?:分钟|天|人|个|次|帖)?[/|](?:上限|目标|至少|最多|[≤≥])?:?(" + digits + ")(?![\\d.,%])")
  const label = new RegExp("^(?:信任级别\\d)?(" + keys + "):?$")
  const text = (e?: Element | null) => clean(e?.textContent || "")
  // 表格列和旧卡片是独立边界，先读取再从副本移除，避免扁平化后数字粘连。
  root.querySelectorAll("tr").forEach(row => {
    const cells = row.querySelectorAll("th,td")
    const key = label.exec(text(cells[0]))?.[1]
    if (!key || !row.querySelector("td") || cells.length < 2) return
    const p = pair.exec(text(cells[1]))
    add(key, num(p ? p[1] : text(cells[1])), num(p ? p[2] : text(cells[2])))
    row.remove()
  })
  function field(el: Element, attrs: string, vars: string) {
    for (const attr of attrs.split(" ")) {
      const raw = el.getAttribute(attr)
      if (raw) return raw
    }
    for (const v of vars.split(" ")) {
      const raw = (el as HTMLElement).style?.getPropertyValue("--" + v)
      if (raw) return raw
    }
    return ""
  }
  root.querySelectorAll(".tl3-ring-item,.tl3-ring,.tl3-bar-item,.tl3-quota-card").forEach(item => {
    if (!root.contains(item)) return
    const key = label.exec(text(item.querySelector(".tl3-ring-label,.tl3-bar-label,.tl3-quota-label")))?.[1]
    if (!key) return
    const el = item.querySelector(".tl3-ring-circle,.tl3-bar-fill") || item
    const p = pair.exec(text(item.querySelector(".tl3-bar-nums,.tl3-quota-nums") || item))
    const a = p?.[1] || text(item.querySelector(".tl3-ring-current")) || field(el, "aria-valuenow data-value data-current data-val", "val value current now")
    const b = p?.[2] || text(item.querySelector(".tl3-ring-target")) || field(el, "aria-valuemax data-max data-target data-required", "max target required total")
    add(key, num(a), num(b))
    item.remove()
  })

  // Connect 移动版把三组圆环数值放在名称前面，后面的横条仍是名称在前。
  // 只按整组三个相邻标签识别，避免把下个圆环的读数当成上一个的。
  const ringKeys = ['访问天数','浏览话题','阅读帖子']
  const ringPair = '(?:^|[^0-9,./+%-])' + pair.source + '(?:天|个|次|帖)?'
  let remaining = text(root).split(/处罚记录|被禁言|被封禁/)[0]
  const rings = new RegExp(ringPair + '访问天数' + pair.source + '浏览话题' + pair.source + '阅读帖子')
  remaining = remaining.replace(rings, (...args: string[]) => {
    ringKeys.forEach((name,i) => add(name, num(args[1+i*2]), num(args[2+i*2])))
    return ' '
  })
  // 不依赖换行或布局类名。按最长名称切分，不能跨到下一指标借数。
  const parts = remaining.split(new RegExp("(" + keys + ")"))
  for (let i = 1; i < parts.length; i += 2) {
    const p = pair.exec(parts[i + 1])
    if (p && !/[\d.,/+-]/.test(parts[i + 1].slice(0, p.index))) add(parts[i], num(p[1]), num(p[2]))
  }
  out.diagnostic = `M${found.size}/${total ?? "?"} · ${names.map(n => found.has(n) ? '1' : '0').join('')}`
  if (invalid) {
    out.stage = "conflict"
    return out
  }
  const reqs = Array.from(found.values())
  const done = reqs.filter(r => r.ok).length
  if (total !== undefined) {
    if (reqs.length !== total || !total) return out
    if (done !== met) {
      out.stage = "conflict"
      return out
    }
  } else {
    // 无汇总的历史页面只接受完整的一组，旧版没有两项累计值。
    const expected = out.level === 0 ? [1, 2, 12] : out.level === 1 ? [0, 1, 2, 3, 4, 5, 12] : [0, 1, 2, 3, 4, 5, 6, 7, 10, 11]
    if (expected.some(i => !found.has(names[i])) || found.has(names[8]) !== found.has(names[9])) return out
  }
  out.stage = "ok"
  out.allMet = done === reqs.length
  out.reqs = reqs
  return out
}

const EXTRACT_JS = "return (" + pageExtract.toString() + ")()"
export type ScrapeResult = { ok: boolean; stage: string; snapshot?: Snapshot; message?: string }

export function buildSnapshot(raw: ExtractResult, site: SiteConfig): Snapshot {
  if (raw.stage !== "ok" || !raw.reqs.length) throw new Error(t("partial"))
  return {
    v: 2, site: site.id, username: raw.username, level: raw.level,
    allMet: raw.reqs.every(r => r.ok), reqs: raw.reqs, fetchedAt: Date.now(), window: raw.window,
  }
}

export async function scrape(site: SiteConfig, interactive: boolean): Promise<ScrapeResult> {
  const messages: Record<string, string> = {
    challenge: t("challenge"), "not-logged-in": t("loginExpiredBody"), level: t("level"),
    partial: t("partial"), conflict: t("conflict"),
  }
  if (typeof WebViewController === "undefined" || !WebViewController) {
    return { ok: false, stage: "no-webview", message: t("web") }
  }
  const webView = new WebViewController({ preferredContentMode: "mobile" })
  async function load() {
    await webView.loadURL(site.connectUrl)
    await webView.waitForLoad()
  }
  async function read(): Promise<ExtractResult | undefined> {
    let raw: ExtractResult | undefined
    for (const delay of [0, 250, 550, 900]) {
      if (delay && typeof setTimeout === "function") await new Promise<void>(resolve => setTimeout(resolve, delay))
      raw = await webView.evaluateJavaScript(EXTRACT_JS)
      if (raw?.stage === "ok" || raw?.stage === "challenge") break
    }
    return raw
  }
  const needsLogin = (raw?: ExtractResult) => !raw || raw.stage === "unknown" || raw.stage === "not-logged-in" || raw.stage === "challenge"
  try {
    await load()
    let raw = await read()
    if (interactive && raw?.stage !== "ok") {
      await webView.present({ navigationTitle: t("sign") })
      // 用户可能刚好关在已加载完成的指标页，先读，勿直接刷新。
      raw = await read()
      if (needsLogin(raw)) {
        await load()
        raw = await read()
      }
    }
    if (!raw || raw.stage !== "ok") {
      const stage = raw?.stage || "unknown"
      return { ok: false, stage, message: (messages[stage] || t("retry")) + (raw?.diagnostic ? `\n${raw.diagnostic}` : "") }
    }
    // Connect 不提供本级时，仅查询同名账号的公开资料。缺失或不可访问不影响指标。
    if (raw.level < 0 && /^[A-Za-z0-9_][\w.-]{0,31}$/.test(raw.username)) {
      try {
        const response = await fetch(`https://linux.do/u/${encodeURIComponent(raw.username)}.json`, {
          timeout: 5, headers: { Accept: 'application/json' }, handleRedirect: () => null,
        } as any)
        const user = response.ok ? (await response.json())?.user : null
        if (typeof user?.username === 'string' && user.username.toLowerCase() === raw.username.toLowerCase() &&
            Number.isInteger(user.trust_level) && user.trust_level >= 0 && user.trust_level <= 4) raw.level = user.trust_level
      } catch {}
    }
    return { ok: true, stage: "ok", snapshot: buildSnapshot(raw, site) }
  } catch {
    return { ok: false, stage: "error", message: t("retry") }
  } finally {
    try { webView.dispose() } catch {}
  }
}
