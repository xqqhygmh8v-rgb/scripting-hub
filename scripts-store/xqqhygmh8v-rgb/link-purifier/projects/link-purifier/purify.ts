/**
 * 链接净化 —— 核心逻辑（纯函数，不依赖 UI / 全局对象，方便单元测试）。
 *
 * 做三件事：
 *   1. extractLinks(text)   从分享文案或任意文字里抠出所有 http/https 链接，
 *                           自动去掉粘在末尾的标点、括号、引号、中文标点；
 *   2. purifyLink(url)      解析查询参数，只移除常见跟踪参数（utm_*、spm、share_*、
 *                           from、ref、fbclid、gclid 等），保留 id、token 等必要参数，
 *                           其余参数顺序与原始编码原样保留；
 *   3. analyzeText(text)    串起上面两步，汇总提取数量、去掉参数数量与逐条前后对比。
 *
 * 纯本地计算，不联网、不读写文件、不碰剪贴板（剪贴板只由界面层按用户操作调用）。
 */

export type RemovedCategory = "utm" | "spm" | "share" | "ad" | "referral" | "app"

export interface RemovedParam {
  /** 解码后的参数名（原样大小写） */
  name: string
  /** 原始参数值（未解码，仅作展示/排查） */
  value: string
  category: RemovedCategory
  /** 中文原因说明，直接展示给用户 */
  reason: string
}

export interface KeptParam {
  name: string
  value: string
}

export interface PurifyResult {
  /** 提取出来的原始链接（已去尾部标点） */
  before: string
  /** 净化后的链接 */
  after: string
  paramsBefore: number
  paramsAfter: number
  removed: RemovedParam[]
  removedCount: number
  kept: KeptParam[]
  changed: boolean
}

export interface CleanSummary {
  links: PurifyResult[]
  totalLinks: number
  totalRemoved: number
  /** 净化前后有变化的链接数 */
  changedLinks: number
}

export interface Example {
  id: string
  title: string
  subtitle: string
  text: string
}

// ---------------------------------------------------------------------------
// 参数规则
// ---------------------------------------------------------------------------

const REASON: Record<RemovedCategory, string> = {
  utm: "UTM 投放跟踪",
  spm: "淘宝 / 阿里推广位",
  share: "分享来源追踪",
  ad: "广告点击标识",
  referral: "来源 / 推荐追踪",
  app: "App 分享 / 会话追踪",
}

/** 常见的广告点击 / 渠道标识（全名匹配，小写）。 */
const AD_EXACT = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "gbraid",
  "wbraid",
  "gad_source",
  "msclkid",
  "yclid",
  "twclid",
  "ttclid",
  "li_fat_id",
  "igshid",
  "srsltid",
  "mc_cid",
  "mc_eid",
  "_hsenc",
  "_hsmi",
  "_ga",
  "_gl",
  "_gac",
  "mkt_tok",
  "s_cid",
  "rb_clickid",
  "_openstat",
  "vero_id",
  "vero_conv",
  "elqtrackid",
  "elqtrack",
  "wickedid",
  "oly_anon_id",
  "oly_enc_id",
  "ml_subscriber",
  "ml_subscriber_hash",
  "_branch_match_id",
  "_branch_referrer",
])

/** 来源 / 推荐类（全名匹配）。 */
const REFERRAL_EXACT = new Set([
  "from",
  "ref",
  "referer",
  "referrer",
  "referrer_url",
  "ref_src",
  "ref_url",
  "ref_source",
  "source",
])

/** 各平台 App 分享文案里常见的附加跟踪参数（全名匹配）。 */
const APP_EXACT = new Set([
  "vd_source",
  "xsec_source",
  "xhsshare",
  "author_share",
  "appuid",
  "apptime",
  "isappinstalled",
  "track_id",
  "trackid",
  "tracking_id",
  "trackingid",
])

/**
 * 明确保护的必要参数：就算以后规则扩张，也绝不误删。
 * 只放「去掉会改变资源指向」的核心参数；带 id 的跟踪参数（如 utm_id、share_id）
 * 不在此列，仍会被规则删掉。
 */
const PROTECTED = new Set([
  "id",
  "item_id",
  "itemid",
  "goods_id",
  "goodsid",
  "product_id",
  "productid",
  "sku_id",
  "skuid",
  "spu_id",
  "spuid",
  "order_id",
  "orderid",
  "user_id",
  "userid",
  "uid",
  "vid",
  "bvid",
  "aid",
  "cid",
  "mid",
  "oid",
  "page",
  "p",
  "pn",
  "tk",
  "xsec_token",
  "token",
  "url",
  "q",
  "wd",
  "keyword",
])

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "))
  } catch {
    return value
  }
}

/** 判断参数是否属于要移除的跟踪参数；返回 null 表示保留。 */
function classifyTrackingParam(rawName: string): { category: RemovedCategory; reason: string } | null {
  const name = safeDecode(rawName).trim().toLowerCase()
  if (!name) return null
  // 去掉数组记号 utm_source[] 之类，便于匹配
  const base = name.replace(/\[\]$/, "")
  if (PROTECTED.has(base)) return null

  if (base.startsWith("utm_")) return { category: "utm", reason: REASON.utm }
  if (
    base === "spm" ||
    base.startsWith("spm_") ||
    base === "spmid" ||
    base.startsWith("spmid_") ||
    base === "scm" ||
    base.startsWith("scm_")
  ) {
    return { category: "spm", reason: REASON.spm }
  }
  if (
    base === "share" ||
    base.startsWith("share_") ||
    base.startsWith("share-") ||
    base === "shareid" ||
    base.startsWith("shareid_") ||
    base === "shareredid"
  ) {
    return { category: "share", reason: REASON.share }
  }
  if (AD_EXACT.has(base) || base.startsWith("hsa_") || base.startsWith("ga_") || base.startsWith("vero_")) {
    return { category: "ad", reason: REASON.ad }
  }
  if (REFERRAL_EXACT.has(base) || base.startsWith("from_")) {
    return { category: "referral", reason: REASON.referral }
  }
  if (APP_EXACT.has(base)) return { category: "app", reason: REASON.app }
  return null
}

/** 供界面/测试查询规则说明：某参数名是否会被判定为跟踪参数。 */
export function explainParam(rawName: string): { removed: boolean; category?: RemovedCategory; reason?: string } {
  const hit = classifyTrackingParam(rawName)
  return hit ? { removed: true, ...hit } : { removed: false }
}

// ---------------------------------------------------------------------------
// 链接提取
// ---------------------------------------------------------------------------

/**
 * 候选链接字符集：从 http(s):// 开始，遇到空白、引号、尖括号、反引号、
 * 中文标点 / 全角符号、CJK 文字、省略号、智能引号就停下。
 * 这样分享文案里「链接后面紧跟中文或标点」也能准确截断。
 */
const URL_CANDIDATE =
  /https?:\/\/[^\s<>"'`\u2000-\u206f\u3000-\u303f\uff00-\uffef\ud800-\udfff\u3400-\u4dbf\u4e00-\u9fff]+/gi

const TRAILING_ASCII_PUNCT = new Set([".", ",", ";", ":", "!", "?", "'", '"', "`", "~", "…"])

const TRAILING_CJK_PUNCT = new Set([
  "，",
  "。",
  "；",
  "：",
  "！",
  "？",
  "、",
  "…",
  "）",
  "】",
  "」",
  "』",
  "》",
  "〉",
  "”",
  "’",
  "·",
])

function countChar(text: string, ch: string): number {
  let n = 0
  for (let i = 0; i < text.length; i++) if (text[i] === ch) n += 1
  return n
}

/**
 * 去掉 URL 尾部粘上的标点与不配对的右括号。
 * 配对的右括号保留（例如维基百科 .../Foo_(bar)），
 * 不配对的右括号去掉（例如「(https://a.com/x)」外层括号）。
 */
export function trimTrailingPunctuation(raw: string): string {
  let s = raw
  while (s.length > 0) {
    const last = s[s.length - 1]
    if (last === ")" || last === "]" || last === "}") {
      const open = last === ")" ? "(" : last === "]" ? "[" : "{"
      if (countChar(s, last) > countChar(s, open)) {
        s = s.slice(0, -1)
        continue
      }
      break
    }
    if (TRAILING_ASCII_PUNCT.has(last) || TRAILING_CJK_PUNCT.has(last)) {
      s = s.slice(0, -1)
      continue
    }
    break
  }
  return s
}

function looksLikeUrl(url: string): boolean {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url)
  if (!m) return false
  const authority = m[1]
  const hostPort = authority.replace(/^.*@/, "")
  const host = hostPort.replace(/:\d+$/, "")
  if (!host) return false
  if (/^\.+$/.test(host)) return false
  return true
}

/** 从一段文字里按出现顺序提取所有 http/https 链接，已清掉尾部标点。 */
export function extractLinks(text: string): string[] {
  if (!text) return []
  const out: string[] = []
  const re = new RegExp(URL_CANDIDATE.source, "gi")
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const start = m.index
    // 避免把 xhttps:// 这种粘连词误当链接
    if (start > 0 && /[A-Za-z0-9]/.test(text[start - 1])) continue
    const url = trimTrailingPunctuation(m[0])
    if (looksLikeUrl(url)) out.push(url)
  }
  return out
}

// ---------------------------------------------------------------------------
// 链接净化
// ---------------------------------------------------------------------------

interface UrlParts {
  base: string
  query: string
  hash: string
  hasQuestion: boolean
}

function splitUrl(url: string): UrlParts {
  const hashIndex = url.indexOf("#")
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ""
  const noHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const qIndex = noHash.indexOf("?")
  if (qIndex < 0) return { base: noHash, query: "", hash, hasQuestion: false }
  return {
    base: noHash.slice(0, qIndex),
    query: noHash.slice(qIndex + 1),
    hash,
    hasQuestion: true,
  }
}

function parseSegment(segment: string): { rawName: string; name: string; value: string } {
  const eq = segment.indexOf("=")
  const rawName = eq >= 0 ? segment.slice(0, eq) : segment
  const value = eq >= 0 ? segment.slice(eq + 1) : ""
  return { rawName, name: safeDecode(rawName), value }
}

/**
 * 净化单个链接：去掉跟踪参数，保留其余参数的顺序与原始写法（含编码、重复键）。
 * 不是 http/https 的输入原样返回、不做任何删除。
 */
export function purifyLink(rawUrl: string): PurifyResult {
  const before = rawUrl.trim()
  const unchanged: PurifyResult = {
    before,
    after: before,
    paramsBefore: 0,
    paramsAfter: 0,
    removed: [],
    removedCount: 0,
    kept: [],
    changed: false,
  }
  if (!/^https?:\/\//i.test(before)) return unchanged

  const { base, query, hash } = splitUrl(before)
  const segments = query.length > 0 ? query.split("&").filter(seg => seg.length > 0) : []

  const keptRaw: string[] = []
  const kept: KeptParam[] = []
  const removed: RemovedParam[] = []

  for (const seg of segments) {
    const parsed = parseSegment(seg)
    const hit = classifyTrackingParam(parsed.rawName)
    if (hit) {
      removed.push({
        name: parsed.name,
        value: parsed.value,
        category: hit.category,
        reason: hit.reason,
      })
    } else {
      keptRaw.push(seg)
      kept.push({ name: parsed.name, value: parsed.value })
    }
  }

  let after = base
  if (keptRaw.length > 0) after += "?" + keptRaw.join("&")
  after += hash

  return {
    before,
    after,
    paramsBefore: segments.length,
    paramsAfter: kept.length,
    removed,
    removedCount: removed.length,
    kept,
    changed: after !== before,
  }
}

/** 汇总分析一段文字里的全部链接。 */
export function analyzeText(text: string): CleanSummary {
  const links = extractLinks(text).map(purifyLink)
  let totalRemoved = 0
  let changedLinks = 0
  for (const link of links) {
    totalRemoved += link.removedCount
    if (link.changed) changedLinks += 1
  }
  return {
    links,
    totalLinks: links.length,
    totalRemoved,
    changedLinks,
  }
}

/** 多条净化结果拼成一段文本（每行一条），用于「复制全部」。 */
export function joinPurifiedLinks(results: PurifyResult[]): string {
  return results.map(r => r.after).join("\n")
}

// ---------------------------------------------------------------------------
// 内置示例
// ---------------------------------------------------------------------------

export const EXAMPLES: Example[] = [
  {
    id: "taobao",
    title: "淘宝分享",
    subtitle: "保留商品 id，去掉 spm / utm / share / scm 等推广参数",
    text: "【淘宝】https://item.taobao.com/item.htm?id=812345678901&spm=a1z10.5-c-s.w4002-2468101214.12.3f5a6b7c&utm_source=share&utm_medium=appshare&share_from=taobao&scm=1007.34131.389237.0 CZ0001 「316不锈钢保温杯 500ml」 点击链接直接打开 或者 淘宝搜索直接打开",
  },
  {
    id: "xiaohongshu",
    title: "小红书分享",
    subtitle: "保留笔记 id 与访问必需的 xsec_token，去掉分享来源与 App 追踪",
    text: "75 【周末去哪｜城市散步路线 - 阿树 | 小红书】 😆 https://www.xiaohongshu.com/explore/674f2a1b0000000002024c3d?xsec_token=ABCdef123456&xsec_source=pc_share&share_from_user_hidden=true&appuid=5f8a9b0c1d2e3f4a&apptime=1735000000 😆 复制本条信息，打开【小红书】App查看精彩内容！",
  },
  {
    id: "utm",
    title: "带 UTM 的链接",
    subtitle: "去掉 utm_* 全家桶、fbclid、gclid、ref，保留路径与锚点",
    text: "看看这篇文章：https://www.example.com/article/12345?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale&utm_term=shoes&utm_content=hero&fbclid=IwAR1234567890abcdef&gclid=abc123def456&ref=homepage#section-2",
  },
  {
    id: "multi",
    title: "多个链接混排",
    subtitle: "一段文案里两个链接分别净化，可逐个复制或一键复制全部，尾部标点自动去掉",
    text: "两个都看看：https://m.tb.cn/h.5AbCdEf?tk=K9m2QxZ1aBc&spm=a1z10.3-c.w4002.1.abc，还有 https://www.bilibili.com/video/BV1xx411c7mD?spm_id_from=333.999.0.0&vd_source=abcdef123456&share_source=copy_web 。",
  },
]
