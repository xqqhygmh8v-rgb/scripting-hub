declare const WebViewController: any

import { REVERSE_RE, targetsForLevel } from "./model"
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
}

/**
 * 在网页里执行的抓取脚本。
 * 注意：这个函数会被 toString() 后送进 WebView，不能引用外部变量。
 */
function pageExtract() {
  const result: any = {
    stage: "unknown",
    url: location.href,
    title: document.title,
    username: "",
    level: -1,
    window: "",
    allMet: null,
    reqs: [],
  }

  const body = document.body
    ? (document.body as HTMLElement).innerText || (document.body as HTMLElement).textContent || ""
    : ""
  const head = (document.title || "") + " " + body.slice(0, 600)
  if (/just a moment|checking your browser|verify you are human|正在检查|请稍候/i.test(head)) {
    result.stage = "challenge"
    return result
  }

  const trustText = /信任级别|信任等級|trust\s*level/i.test(body)
  if (!trustText) {
    result.stage = "not-logged-in"
    return result
  }
  result.stage = "partial"

  const alias: Record<string, string> = {
    访问天数: "访问次数",
    浏览话题: "浏览的话题",
    浏览帖子: "已读帖子",
    回复话题: "回复的话题",
    获赞天数: "获赞：单日最高数量",
    获赞用户: "获赞：点赞用户数量",
    被举报帖子: "被举报的帖子",
    举报用户: "发起举报的用户",
    被禁言: "被禁言（过去 6 个月）",
    被封禁: "被封禁（过去 6 个月）",
  }
  const REV = /被举报|发起举报|禁言|封禁/

  const normName = (n: any) => {
    let s = String(n == null ? "" : n).replace(/\s+/g, " ").trim()
    s = s.replace(/^.*?信任级[别別]\s*\d+\s*/, "")
    return alias[s] || s
  }

  const num = (t: any) => {
    if (t == null) return 0
    const s = String(t).replace(/,/g, "")
    const m = s.match(/([\d.]+)\s*([kKmM万亿])?/)
    if (!m) return 0
    let v = parseFloat(m[1])
    const u = (m[2] || "").toLowerCase()
    if (u === "k" || u === "万") v *= 1000
    if (u === "m" || u === "亿") v *= 1000000
    return Math.round(v)
  }

  const push = (rawName: any, cur: any, req: any, okFlag?: boolean | null) => {
    const name = normName(rawName)
    if (!name || name.length > 40) return
    const reverse = REV.test(name)
    const current = num(cur)
    const required = num(req)
    const ok =
      typeof okFlag === "boolean"
        ? okFlag
        : reverse
          ? current <= required
          : current >= required
    const list = result.reqs as any[]
    const hit = list.find(r => r.name === name)
    if (hit) {
      hit.current = Math.max(hit.current, current)
      if (required > 0) hit.required = required
      hit.ok = hit.ok && ok
    } else {
      list.push({ name, current, required, reverse, ok })
    }
  }

  // ---- 用户 / 等级 ----
  const h1 = document.querySelector("h1")
  const h1Text = h1
    ? (h1 as HTMLElement).innerText || (h1 as HTMLElement).textContent || ""
    : ""
  let m = h1Text.match(/你好[，,]\s*.*?[（(]([^）)]+)[）)]\s*(\d+)\s*级/)
  if (m) {
    result.username = m[1].trim().replace(/^@+/, "")
    result.level = parseInt(m[2], 10)
  }
  if (!result.username) {
    const um = body.match(/@([A-Za-z0-9_.\-]{2,32})/)
    if (um) result.username = um[1]
  }
  if (result.level < 0) {
    const lm = body.match(/(?:信任级别|信任等級|trust\s*level)\s*(\d+)/i)
    if (lm) result.level = parseInt(lm[1], 10)
  }
  const wm = body.match(/过去\s*\d+\s*天[^\n，。]{0,20}/)
  if (wm) result.window = wm[0].trim()

  const section =
    Array.from(document.querySelectorAll(".bg-white.p-6.rounded-lg, .card, section, div")).find(
      el => {
        const t = (el.textContent || "").slice(0, 400)
        return /信任级别|信任等級|trust\s*level/i.test(t)
      },
    ) || document.body

  // ---- 旧版表格 ----
  const rows = section.querySelectorAll("table tr")
  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i].querySelectorAll("td")
    if (cells.length < 2) continue
    const name = (cells[0].textContent || "").trim()
    const cur = cells[1].textContent || ""
    const req = cells.length > 2 ? cells[2].textContent || "" : ""
    const okCell = cells[1]
    let ok: boolean | null = null
    if (okCell.className && /green|success|text-success/i.test(okCell.className)) ok = true
    if (/✔|✅|达标|满足/.test((cells[1].textContent || "") + (cells[1].innerHTML || ""))) ok = true
    if (/✘|❌|未达标|未满足/.test((cells[1].textContent || "") + (cells[1].innerHTML || ""))) ok = false
    if (!name) continue
    push(name, cur, req, ok)
  }

  const attr = (el: Element | null, names: string[]) => {
    if (!el) return 0
    for (const n of names) {
      const raw = el.getAttribute(n)
      if (raw) {
        const v = num(raw)
        if (v || String(raw).indexOf("0") >= 0) return v
      }
    }
    return 0
  }

  const styleVar = (el: Element | null, names: string[]) => {
    if (!el) return 0
    const st = el.getAttribute("style") || ""
    for (const n of names) {
      const mm = st.match(new RegExp("--" + n + ":\\s*([^;]+)"))
      if (mm) {
        const v = num(mm[1])
        if (v || String(mm[1]).indexOf("0") >= 0) return v
      }
    }
    return 0
  }

  const pair = (text: string | null | undefined): number[] => {
    const s = String(text || "")
    const mm = s.match(/([\d.,]+[kKmM万亿]?)\s*[\/／|]\s*([\d.,]+[kKmM万亿]?)/)
    if (mm) return [num(mm[1]), num(mm[2])]
    return [0, 0]
  }

  const cls = (el: Element | null) => (el && el.className ? String(el.className) : "")

  // ---- 新版：环形 ----
  section.querySelectorAll(".tl3-ring, .tl3-ring-item").forEach(item => {
    const nameEl = item.querySelector(".tl3-ring-label")
    const circle = item.querySelector(".tl3-ring-circle")
    let cur = num(item.querySelector(".tl3-ring-current")?.textContent)
    let req = num(item.querySelector(".tl3-ring-target")?.textContent)
    if (!cur) cur = attr(circle, ["aria-valuenow", "data-value", "data-current", "data-val"])
    if (!req) req = attr(circle, ["aria-valuemax", "data-max", "data-target", "data-required"])
    if (!cur) cur = styleVar(circle, ["val", "value", "current", "now"])
    if (!req) req = styleVar(circle, ["max", "target", "required", "total"])
    if (!cur && !req) {
      const p = pair(item.textContent)
      cur = p[0]
      req = p[1]
    }
    let ok: boolean | null = null
    if (/met|success|ok/.test(cls(circle))) ok = true
    if (/unmet|fail/.test(cls(circle))) ok = false
    push(nameEl?.textContent, cur, req, ok)
  })

  // ---- 新版：条形 ----
  section.querySelectorAll(".tl3-bar-item").forEach(item => {
    const nameEl = item.querySelector(".tl3-bar-label")
    const numsEl = item.querySelector(".tl3-bar-nums")
    const fillEl = item.querySelector(".tl3-bar-fill")
    let p = pair(numsEl?.textContent)
    let cur = p[0]
    let req = p[1]
    if (!cur) cur = attr(fillEl, ["aria-valuenow", "data-value", "data-current", "data-val"])
    if (!req) req = attr(fillEl, ["aria-valuemax", "data-max", "data-target", "data-required"])
    if (!cur) cur = styleVar(fillEl, ["val", "value", "current", "now"])
    if (!req) req = styleVar(fillEl, ["max", "target", "required", "total"])
    if (!cur && !req) {
      const p2 = pair(item.textContent)
      cur = p2[0]
      req = p2[1]
    }
    let ok: boolean | null = null
    if (/met|success|ok/.test(cls(numsEl)) || /met|success|ok/.test(cls(fillEl))) ok = true
    if (/unmet|fail/.test(cls(numsEl)) || /unmet|fail/.test(cls(fillEl))) ok = false
    push(nameEl?.textContent, cur, req, ok)
  })

  // ---- 新版：配额 ----
  section.querySelectorAll(".tl3-quota-card").forEach(item => {
    const nameEl = item.querySelector(".tl3-quota-label")
    const p = pair(item.querySelector(".tl3-quota-nums")?.textContent)
    let cur = p[0]
    let req = p[1]
    if (!cur && !req) {
      const p2 = pair(item.textContent)
      cur = p2[0]
      req = p2[1]
    }
    let ok: boolean | null = null
    if (/met|success|ok/.test(cls(item))) ok = true
    if (/unmet|fail/.test(cls(item))) ok = false
    push(nameEl?.textContent, cur, req, ok)
  })

  // ---- 新版：一票否决 ----
  section.querySelectorAll(".tl3-veto-item").forEach(item => {
    const nameEl = item.querySelector(".tl3-veto-label")
    const cur = num(item.querySelector(".tl3-veto-value")?.textContent)
    let ok: boolean | null = null
    if (/met|success|ok/.test(cls(item))) ok = true
    if (/unmet|fail/.test(cls(item))) ok = false
    push(nameEl?.textContent, cur, 0, ok)
  })

  // ---- 兜底：纯文本 "名称 当前 / 目标" ----
  if (!result.reqs.length) {
    const lines = body.split("\n")
    for (const line of lines) {
      const mm = line.match(/^(.{2,20}?)\s*([\d.,]+[kKmM万亿]?)\s*[\/／]\s*([\d.,]+[kKmM万亿]?)/)
      if (mm) push(mm[1], mm[2], mm[3], null)
    }
  }

  if (result.reqs.length) {
    result.stage = "ok"
    result.allMet = result.reqs.every((r: any) => r.ok)
  } else if (result.username || result.level >= 0) {
    result.stage = "no-requirements"
  }

  return result
}

const EXTRACT_JS = "return (" + pageExtract.toString() + ")()"

export type ScrapeResult = {
  ok: boolean
  stage: string
  snapshot?: Snapshot
  message?: string
}

export function buildSnapshot(raw: ExtractResult, site: SiteConfig): Snapshot {
  const level = raw.level >= 0 ? raw.level : 0
  const targets = targetsForLevel(level)
  const reqs: Requirement[] = []

  for (const r of raw.reqs || []) {
    const name = r.name
    let required = r.required
    if (!required && targets[name] !== undefined) required = targets[name]
    const reverse = r.reverse || REVERSE_RE.test(name)
    const ok =
      reverse ? r.current <= required : required > 0 ? r.current >= required : r.current > 0
    const existed = reqs.find(x => x.name === name)
    if (existed) {
      existed.current = Math.max(existed.current, r.current)
      if (required) existed.required = Math.max(existed.required, required)
      existed.ok = existed.reverse ? existed.current <= existed.required : existed.current >= existed.required
      continue
    }
    reqs.push({ name, current: r.current, required, reverse, ok })
  }

  // 兜底补齐等级目标里缺失的指标，保证组件始终按等级口径展示
  for (const [name, required] of Object.entries(targets)) {
    if (reqs.some(r => r.name === name)) continue
    const reverse = REVERSE_RE.test(name)
    reqs.push({ name, current: 0, required, reverse, ok: reverse ? 0 <= required : false })
  }

  return {
    v: 1,
    site: site.id,
    username: raw.username || "",
    level,
    allMet: reqs.every(r => r.ok),
    reqs,
    fetchedAt: Date.now(),
    window: raw.window || "",
  }
}

const MESSAGES: Record<string, string> = {
  challenge: "页面停在 Cloudflare 验证，请在窗口里手动点一下验证后重试。",
  "not-logged-in": "还没有登录，请在窗口里登录论坛后重试。",
  "no-requirements": "已识别账号，但没找到升级要求表格，可能页面结构变化了。",
  unknown: "页面还没有准备好，请重试。",
}

/**
 * 抓取信任等级页。
 * interactive = true 时会弹出浏览器窗口，方便用户登录 / 过验证。
 */
export async function scrape(
  site: SiteConfig,
  interactive: boolean,
): Promise<ScrapeResult> {
  if (typeof WebViewController === "undefined" || !WebViewController) {
    return { ok: false, stage: "no-webview", message: "当前 Scripting 版本不支持网页容器，无法读取页面。" }
  }
  const webView = new WebViewController({ preferredContentMode: "mobile" })
  try {
    await webView.loadURL(site.connectUrl)
    await webView.waitForLoad()

    let raw = await webView.evaluateJavaScript<ExtractResult>(EXTRACT_JS)

    const needHuman =
      !raw || raw.stage === "challenge" || raw.stage === "not-logged-in"

    if (needHuman && interactive) {
      await webView.present({ navigationTitle: "登录 " + site.label })
      await webView.loadURL(site.connectUrl)
      await webView.waitForLoad()
      raw = await webView.evaluateJavaScript<ExtractResult>(EXTRACT_JS)
    }

    if (!raw) {
      return { ok: false, stage: "unknown", message: "没有拿到页面数据，请重试。" }
    }

    if (raw.stage !== "ok") {
      return {
        ok: false,
        stage: raw.stage,
        message:
          MESSAGES[raw.stage] ||
          "没有抓到升级要求，可能页面结构变化了，或账号权限不足。",
      }
    }

    const snapshot = buildSnapshot(raw, site)
    if (!snapshot.reqs.length) {
      return { ok: false, stage: "no-requirements", message: MESSAGES["no-requirements"] }
    }
    return { ok: true, stage: "ok", snapshot }
  } catch (error) {
    return {
      ok: false,
      stage: "error",
      message: "抓取失败：" + (error instanceof Error ? error.message : String(error)),
    }
  } finally {
    try {
      webView.dispose()
    } catch {}
  }
}
