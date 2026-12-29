import { UserError } from "./ui-message"
import type { Item, ParsedItem } from "./types"

export type Command = {
  scope?: "recent" | "results" | "list"
  index?: number
  count?: number
  batch?: boolean
  target?: "calendar" | "reminder"
  op: "关联" | "移出" | "查询" | "修改" | "完成" | "删除" | "附件" | "提醒" | "澄清"
  key: string
  from?: string
  to?: string
  day?: string
  time?: string
  shift?: number
  place?: string
  recent?: boolean
  correction?: boolean
  clarify?: string
}

export const instruction = `如果用户要管理已有记录，不要新建。只提取用户实际说出的操作和限定条件，输出 {"command":{"op":"关联|移出|查询|修改|完成|删除|附件|提醒|澄清","key":"原话中的事项关键词，无则空串","from":"原日期YYYY-MM-DD","to":"原范围最后一天YYYY-MM-DD","day":"新的日期YYYY-MM-DD","time":"新的时刻HH:mm","shift":推迟为正、提前为负的分钟数,"place":"新地点","scope":"recent|results|list","index":用户明确说出的序号,"count":用户明确说出的条数,"target":"calendar|reminder"}}。无关字段省略。
规则：
1. 不提供历史记录或编号映射。禁止推测序号、关键词、范围；只有原话明确说“第几条”才填 index。刚才录入用 recent，查询结果用 results，当前列表用 list。
2. “改一下刚才添加的那个提醒时间，改到 9:15”是修改计划时刻；“提前30分钟提醒”“取消提前提醒”“关通知”是设置提醒，不修改计划时间，不删除记录。
3. 修改绝对时间与 shift 互斥，只改时刻不填 day。查询所有安排时 key 为空。
4. 给已有记录补图片用“附件”。加到系统日历/提醒事项用“关联”，只从其中一个移除用“移出”且填写 target。仅保留本地、否定、询问、引文或图片中的文字不构成删除命令。
5. 目标不清楚时用“澄清”。`

const UNCLEAR_MSG = "你想操作哪条记录？可以带上事项名称再试"
const CONFLICT_MSG = "记录的名称、日期或序号对不上，请核对后再试"
const RECENT_FALLBACK_MS = 15 * 60 * 1000
const MAX_BATCH = 10
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const RELATIVE: Record<string, number> = { 前天: -2, 昨天: -1, 今天: 0, 明天: 1, 后天: 2 }
const recentWords = /刚才|刚刚|上一条|上一个|刚加|刚记|刚建|最新录入|最新添加/
const resultWords = /(?:搜索|查询|查找|筛选|检索)(?:的)?结果|结果(?:里|内|中|的|第)/
const listWords = /(?:当前|这|此|屏幕上|页面上)(?:的|个)?(?:列表|页面)|列表(?:里|内|中|的|第)/
const multiWords = /全部|所有|这批|这些|这几|它们|(?:都|全)(?=加|写|补|同步|记到)|(?:条|项|个|结果|列表|记录)(?:都|全)/
const editWords = /改一下|更正|改成|改为|改到|修改|调整|调到|挪到|换成|推迟|提前|延后|延期|延迟|往[前后]移|移到/
const deleteWords = /删除|删掉|删了|删去|移除|去掉|取消/
const preserveWords = /(?:只|仅)(?:在|存|留|记|保留|保存|记录)|保留.{0,12}(?:记录|本地|记得)|(?:记得|本地).{0,10}(?:保留|留下)|(?:只|仅).{0,8}(?:本地|记得)|(?:不要|不用|别|无需|不再|停止)同步/
const cancellation = /取消|关闭|关掉|关了|关|停用|停止|撤销|撤掉|取消掉|去掉|删掉|删除|移除|移出|不要|不用|别|无需|不再|不必/
const alertWords = /提前(?:[\d零一二两三四五六七八九十百半]+(?:个?小时|分钟|分|天))?提醒|(?:提醒(?:的|消息)?|日历|系统)?通知|闹钟|提醒铃声|到点提醒|(?:(?:取消|关掉|关闭|关了|关|不要|不用|别|不再).{0,16}提醒)(?!事项|时间)/
const interrogative = /[?？]|(?:是否|能不能|可不可以|要不要|该不该|是不是|会不会|能否|可否)|(?:怎么|怎样|如何|何时).{0,20}(?:删|取消|移除|改|关|提醒|完成)|(?:吗|么)[的呀呢吧啊。！!\s]*$/
const negation = /(?:不想|不打算|并非|不是|不能|不可|不要|不用|别|不必|不需要|不可以|先不|暂不|无需|拒绝|不)(?:(?![。！!；;，,]).){0,20}(?:删除|删掉|删去|删了|删|移除|移出|去掉|取消|改一下|修改|改成|改为|改到|调整|更正|推迟|提前|挪到|完成|添加|同步|执行)/
const reported = /^(?:(?:记录|记下|写下|保存|摘录|引用)(?:一下)?(?:这句|原话|原文|笔记|[:：])|(?:原话|原文|摘录|引文|引用|示例|例句|笔记)[:：]|如果|假如|假设)|(?:他说|她说|别人说|文档写着|原话是|请转述|举个例子)/

const bad = (msg = UNCLEAR_MSG): never => { throw new UserError(msg) }
const compact = (s: string) => s.replace(/\s+/g, "")
const normalized = (s: string) => compact(s).toLowerCase().replace(/[，,。.!！、：:「」『』“”"‘’'《》]/g, "")

// Preserve quoted titles for matching, but do not let anything inside quotes authorize an operation.
function partsOf(text: string) {
  const quotes: string[] = []
  const plain = compact(text).replace(/「([^」]*)」|『([^』]*)』|“([^”]*)”|"([^"]*)"|‘([^’]*)’|'([^']*)'|《([^》]*)》/g,
    (_whole, ...groups: string[]) => {
      quotes.push(groups.slice(0, 7).find(v => v !== undefined) ?? "")
      return "◊"
    })
  return { plain, quotes, brokenQuote: /[「」『』“”"‘’'《》]/.test(plain) }
}

export function chineseNumber(s: string): number {
  if (/^\d+$/.test(s)) return Number(s)
  const d = (v: string) => "零一二三四五六七八九".indexOf(v.replace("两", "二").replace("〇", "零"))
  if (s.length === 1 && s !== "十") return d(s)
  const ten = s.match(/^([一二两三四五六七八九])?十([一二三四五六七八九])?$/)
  return ten ? (ten[1] ? d(ten[1]) : 1) * 10 + (ten[2] ? d(ten[2]) : 0) : NaN
}

const ordinalPattern = /第([0-9〇零一二两三四五六七八九十]+)(?:条|项|个|号(?=记录|事项|[，,。]|$))/g
export function hasOrdinal(text: string): boolean {
  return [...partsOf(text).plain.matchAll(ordinalPattern)].length > 0
}

function parseDate(s: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) return bad("日期对不上，请核对后再试")
  const [y, m, d] = s.split("-").map(Number)
  const v = new Date(y, m - 1, d)
  if (v.getMonth() !== m - 1 || v.getDate() !== d || v.getFullYear() !== y) return bad("日期对不上，请核对后再试")
  return v
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const nextDay = (day: number, count = 1) => {
  const d = new Date(day)
  return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + count)
}

function dateWords(s: string, now: number): string[] {
  const d = new Date(now)
  const datePattern = /前天|昨天|今天|明天|后天|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}[-/]\d{1,2}[-/]\d{1,2}/g
  return [...s.matchAll(datePattern)].map(([word]) => {
    if (word in RELATIVE) return iso(new Date(nextDay(now, RELATIVE[word])))
    const ns = word.match(/\d+/g)!.map(Number)
    const [year, month, day] = ns.length === 3 ? ns : [d.getFullYear(), ...ns]
    const value = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    parseDate(value)
    return value
  })
}

function editParts(s: string) {
  // A leading “改一下/把…修改一下” can be followed by a more specific “改到…”.
  const split = /改到|改成|改为|调整到|调整为|调整成|挪到|更正为|换成|移到|推迟|提前|延后|延期|延迟|往[前后]移/.exec(s)
    ?? /修改|改一下|更正|调整/.exec(s)
  if (!split) return { subject: s, change: "" }
  const prefix = s.slice(0, split.index)
  if (/^(?:请|麻烦|帮我|把|将|给我)*$/.test(prefix)) {
    const tail = s.slice(split.index + split[0].length)
    const nested = /改到|改成|改为|调到|调整到|调整为|挪到|更正为|换成|推迟|提前|延后/.exec(tail)
    if (nested) return { subject: tail.slice(0, nested.index), change: tail.slice(nested.index) }
    const destination = dateWordsStart(tail)
    if (destination > 0 && /(?:[到为成在，,]|日期|时间)$/.test(tail.slice(0, destination))) {
      return { subject: tail.slice(0, destination), change: tail.slice(destination) }
    }
    return { subject: tail, change: "" }
  }
  return { subject: prefix, change: s.slice(split.index) }
}

function dateWordsStart(s: string) {
  return s.search(/前天|昨天|今天|明天|后天|\d{1,4}[年月\-/]/)
}

const requestPrefix = /^(?:请|麻烦|帮我|给我|把|将|我想|我要)+/
const beginCreate = /^(?:请|麻烦|帮我|给我)*(?:(?:新建|记下|记录|添加一个|新增|提醒我)|(?:前天|昨天|今天|明天|后天|(?:下|本|这)?(?:周|星期)[一二三四五六日天])[^，,。；;]{0,16}?提醒我)/
const alertChange = /(?:改|更正|调|设|提前|通知|提醒|闹钟)/
const scheduleToken = /(?:前天|昨天|今天|明天|后天|今早|今晚|明早|明晚|(?:下|本|这)?(?:周|星期|礼拜)[一二三四五六日天]|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}[-/]\d{1,2}[-/]\d{1,2}|凌晨|早上|上午|中午|下午|傍晚|晚上|\d{1,2}[:：]\d{2}|[\d零一二两三四五六七八九十]{1,3}[点时])/
const editTarget = /(?:改到|改成|改为|调整到|调整为|调整成|调到|挪到|更正为|移到)(?:.{0,12}?(?:前天|昨天|今天|明天|后天|今早|今晚|明早|明晚|下周|本周|下个月|(?:下|本|这)?(?:周|星期|礼拜)[一二三四五六日天]|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}[-/]\d{1,2}[-/]\d{1,2}|凌晨|早上|上午|中午|下午|傍晚|晚上|\d{1,2}[:：]\d{2}|[\d零一二两三四五六七八九十]{1,3}[点时]|线上|线下|远程|腾讯会议|飞书|钉钉|[A-Za-z]座|楼|室|厅|馆|站|院|店|中心|广场|大厦|路|街|区|号))|(?:推迟|延后|延期|延迟|往[前后]移)(?:半(?:个?小时|天)?|[\d零一二两三四五六七八九十]+(?:个?小时|分钟|分|天|周|星期|礼拜)|到)|提前(?:半(?:个?小时)?|[\d零一二两三四五六七八九十]+(?:个?小时|分钟|分|天))(?!.{0,4}(?:提醒|通知))/
const recordFieldWords = /(?:时间|日期|时刻|地点|日程|日历|提醒|记录|事项)/
const alertClause = /[，,；;。]?(?:(?:不要|不用|别|无需)?提前(?:[\d零一二两三四五六七八九十百半]+(?:个?小时|分钟|分|天))?(?:再|来|给我)?(?:提醒|通知)(?:我)?)/g

function hasRecordReference(s: string) {
  return [...s.matchAll(ordinalPattern)].length > 0 || recentWords.test(s) || listWords.test(s) || resultWords.test(s) || /(?:这|那)[条项个]/.test(s)
}

function isScheduledEntryWithAlert(s: string) {
  if (hasRecordReference(s)) return false
  if (/^(?:请|麻烦|帮我|给我)*(?:把|将|给|为|取消|关闭|关掉|关了|删掉|删除|移除)/.test(s)) return false
  if (/(?:设置|设定|改成|改为|调成|调整|加上|开启|打开).{0,6}提前/.test(s)) return false
  const stripped = s.replace(alertClause, '')
  if (stripped === s || !stripped.replace(/[，,；;。！!]/g, '')) return false
  return scheduleToken.test(stripped) && !editTarget.test(stripped) && !/标记完成|已完成/.test(stripped)
}

function isAlertRequest(s: string) {
  if (isScheduledEntryWithAlert(s)) return false
  if (cancellation.test(s) && (alertWords.test(s) || /提醒(?!事项|时间)/.test(s) && !/系统提醒/.test(s))) return true
  // “改到9点” is the scheduled time; “提前半小时提醒” is a notification offset.
  return /提前(?:[\d零一二两三四五六七八九十百半]+(?:个?小时|分钟|分|天))?(?:再|来|给我)?(?:提醒|通知)|(?:提醒|通知|闹钟).{0,12}(?:提前多久|提前[\d零一二两三四五六七八九十百半]|提前量)|提前提醒/.test(s)
    && alertChange.test(s)
}

export function isAttachImageCommand(text: string): boolean {
  const { plain: s, brokenQuote } = partsOf(text)
  if (!s || brokenQuote || reported.test(s) || isExplicitCreation(s)) return false
  // Talking about content inside the image ("给图片里的会议添加到日历") is image creation, not attaching to an old record.
  if (/(?:图片|截图|照片|图)(?:里|中|上)的/.test(s)) return false
  if (/(?:添加到|加到|加入|写入|同步到)(?:系统)?(?:日历|日程|提醒事项)/.test(s)) return false
  const attachVerb = /(?:补|添|附|加|贴)(?:一?张|个|份)?(?:附件|原?图|照片|截图)|(?:把|将)?(?:这|此)?(?:张|份)?(?:附件|原?图|照片|截图)(?:补|添|附|加|贴)(?:到|给|进)/.test(s)
  if (!attachVerb) return false
  return hasRecordReference(s) || /^(?:请|麻烦|帮我|给我)*(?:给|为|把|将)/.test(s)
}

function targetMention(s: string): Command["target"] {
  const calendar = /日历|日程/.test(s)
  const reminder = /提醒事项|系统提醒|(?:加到|加入|添加|补上|加上|同步到)提醒/.test(s)
  return calendar === reminder ? undefined : calendar ? "calendar" : "reminder"
}

function isRemoveRequest(s: string) {
  return /(?:从|在).{0,14}(?:系统)?(?:日历|日程|提醒事项).{0,5}(?:里|中)?(?:移除|移出|删掉|删除|去掉)|(?:取消|移除|移出|删掉|删除|去掉|撤掉|撤回).{0,20}(?:的|系统|同步到|与)(?:系统)?(?:日历|日程|提醒事项)(?:关联|同步)?|(?:取消|移除|移出|撤回)(?:系统)?(?:日历|日程|提醒事项)(?:关联|同步)|(?:取消|移除|撤回).{0,16}(?:日历|日程|提醒事项)(?:关联|同步)/.test(s)
}

function isDirectDelete(s: string) {
  if (/^(?:取消|关闭)(?:通知|提醒|日历|日程|同步|闹钟)/.test(s.replace(requestPrefix, ""))) return false
  const bare = s.replace(requestPrefix, "").replace(/[。！!]+$/, "")
  const explicitRemove = /^(?:删除|删掉|删了|删去|移除|去掉).+/.test(bare)
    || /^(?:(?:把|将)|(?:刚才|刚刚|上一条|上一个|第|这条|那条))/.test(s.replace(/^(?:请|麻烦|帮我|给我|我想|我要)+/, ""))
       && /^(?:[^，,；;。]+?)(?:删除|删掉|删了|删去|移除|去掉)(?:掉|了|吧)?$/.test(bare)
  if (explicitRemove) return true
  // Natural tasks like "取消自动续费" or "取消酒店预订" default to new items unless referencing a stored/scheduled record.
  const scheduledCancel = scheduleToken.test(s) && /(?:会议|周会|例会|评审会|验收会|开会|日程|安排|聚餐|聚会|活动|复查|体检|预约|出差)/.test(s)
  if (hasRecordReference(s) || /(?:记录|事项|日程|待办)/.test(s) || scheduledCancel) {
    return /^取消[^，,；;。]+$/.test(bare)
      || /^(?:(?:把|将)|(?:刚才|刚刚|上一条|上一个|第|这条|那条))/.test(s.replace(/^(?:请|麻烦|帮我|给我|我想|我要)+/, ""))
         && /^(?:[^，,；;。]+?)取消(?:掉|了|吧)?$/.test(bare)
  }
  return false
}

function sourceSubject(op: Command["op"], plain: string) {
  return op === "修改" ? editParts(plain).subject : plain
}

/** Only fixed, validated counts can be transferred. */
export function buildCommandContext(
  activeItems: readonly Item[], shownIds: readonly string[], lastAdded: readonly string[],
): { text: string } {
  return { text: `记录条数：${activeItems.length}；当前列表条数：${shownIds.length}；刚录入条数：${lastAdded.length}。` }
}

export function safeCommandContext(context?: string) {
  return context && /^记录条数：[0-9]+；当前列表条数：[0-9]+；刚录入条数：[0-9]+。$/.test(context) ? context : ""
}

const stringField = (c: Record<string, unknown>, field: string): string | undefined => {
  if (c[field] == null || c[field] === "") return undefined
  const value = c[field]
  if (typeof value !== "string" || value.length > 80 || !value.trim()) return bad()
  return value.trim()
}

function scopeAndIndex(c: Record<string, unknown>, s: string) {
  const ordinals = [...s.matchAll(ordinalPattern)].map(m => chineseNumber(m[1]))
  if (ordinals.some(n => !Number.isSafeInteger(n) || n < 1) || new Set(ordinals).size > 1 || ordinals.length > 1) bad("请一次指定一个序号")
  const index: number | undefined = ordinals[0]
  if (c.index != null && c.index !== index) bad(CONFLICT_MSG)
  const recent = recentWords.test(s)
  const results = resultWords.test(s)
  const list = listWords.test(s)
  // “查询结果列表” is a single scope, not a contradiction.
  if (recent && (results || list)) bad("请指定是刚录入的记录，还是当前列表里的记录")
  const scope = recent ? "recent" : results ? "results" : list || index != null ? "list" : undefined
  if (c.scope != null && c.scope !== scope && !(index != null && !recent && !results && !list && c.scope === "results")) bad(CONFLICT_MSG)
  return { index, scope, recent } as const
}

function isGenericKey(key: string) {
  return /^(?:(?:刚才|刚刚|刚添加|刚录入|上一条|上一个|这条|那条|这项|那项|这件|那件|这个|那个|的)*(?:记录|事项|待办|日程|日历|提醒(?:事项)?|通知|安排|计划|活动|笔记)?(?:时间|日期)?)$/.test(key)
}

function countOf(s: string) {
  const counts = [...s.matchAll(/(?:这|那|刚才|刚刚|(?:今|昨|前|明|后)天)?的?([0-9〇零一二两三四五六七八九十]+)(?:条|项)(?!码)/g)]
    .filter(m => s[m.index! - 1] !== "第")
    .map(m => chineseNumber(m[1]))
  if (new Set(counts).size > 1 || counts.some(n => !Number.isInteger(n) || n < 1 || n > MAX_BATCH)) bad("请核对要操作的条数，一次最多 10 条")
  return counts[0]
}

function deriveDateRange(c: Record<string, unknown>, subject: string, now: number) {
  const days = [...new Set(dateWords(subject, now))]
  if (days.length > 2 || (days.length === 2 && (!/(?:至|到|~|～|—|–)/.test(subject) || days[1] < days[0]))) bad("请核对原日期范围")
  const from = days[0]
  const to = days.length === 2 ? days[1] : undefined
  const modelFrom = stringField(c, "from"), modelTo = stringField(c, "to")
  if (modelFrom) parseDate(modelFrom)
  if (modelTo) parseDate(modelTo)
  if ((modelFrom && from && modelFrom !== from) || (modelTo && to && modelTo !== to) || (modelTo && !modelFrom && !from) || (modelFrom && modelTo && modelTo < modelFrom)) bad(CONFLICT_MSG)
  // Support weekdays and other natural date forms only when there is a date qualifier in the input.
  if (!from && (modelFrom || modelTo) && !/(?:周|星期|礼拜|月|日|号|本年|今年|去年|下周|上周|下个月|上个月|这周|本周)/.test(subject)) bad(CONFLICT_MSG)
  if (!to && modelTo && modelTo !== (from ?? modelFrom) && !/(?:至|到|~|～|—|–)/.test(subject)) bad(CONFLICT_MSG)
  return { from: from ?? modelFrom, to: to ?? modelTo }
}

export function commandOf(content: string, text: string, now = Date.now()): Command | undefined {
  let raw: unknown
  try {
    const source = content.trim()
    const fence = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
    raw = JSON.parse(fence ? fence[1] : source)?.command
  } catch { return }
  if (raw === undefined) return
  if (!text || !raw || typeof raw !== "object" || Array.isArray(raw)) return bad()
  const c = raw as Record<string, unknown>
  const { plain, quotes, brokenQuote } = partsOf(text)
  if (c.op === "澄清") return { op: "澄清", key: "", clarify: UNCLEAR_MSG }
  let op = c.op as Command["op"]
  if (!["关联", "移出", "查询", "修改", "完成", "删除", "附件", "提醒"].includes(op)) return bad()
  if (brokenQuote || reported.test(plain) || !plain.replace(/[◊，,。！!]/g, "")) return bad()
  if (op !== "查询" && (interrogative.test(plain) || negation.test(plain) || /只(?:查|看)|仅(?:查|看)/.test(plain))) return bad()

  const notification = isAlertRequest(plain)
  const removal = isRemoveRequest(plain)
  const target = targetMention(plain)
  if (op !== "查询") {
    if (isExplicitCreation(plain) && op !== "附件") return bad()
    if (removal) {
      if (!target || (c.target != null && c.target !== target)) return bad("要从日历还是提醒事项移出？")
      if (/提前提醒|通知|闹钟/.test(plain) && notification) return bad("请选择要调整的提醒或要移出的记录")
      op = "移出"
    } else if (notification) {
      op = "提醒"
    } else if (op === "提醒" && (c.time || c.day || c.shift != null) && editWords.test(plain)) {
      op = "修改"
    }
  }
  if (op === "删除" && (!isDirectDelete(plain) || preserveWords.test(plain) || /同步|关联|提醒|日历|日程|闹钟|通知|附件|图片|备注|地点|时间|日期|重复|设置|还是|或者|只(?:删|取消)|仅(?:删|取消)/.test(plain))) return bad()
  if (op === "移出" && !removal) return bad()
  if (op === "提醒" && !notification) return bad()
  if (op === "完成" && !/完成|办完|搞定|勾选|勾掉|已交|交了|拿到|做完|付了|好了/.test(plain)) return bad()
  if (op === "修改" && !editWords.test(plain)) return bad()
  if (op === "附件" && !/(?:补|添|附|加|贴).{0,18}(?:附件|图|照片)|(?:附件|图|照片).{0,18}(?:补|添|附|加|贴)/.test(plain)) return bad()
  if (op === "关联" && (!target || c.target !== target || cancellation.test(plain) || preserveWords.test(plain) || !/(?:补|添加|加到|加上|加入|同步到|写入|记到)/.test(plain))) return bad("请说明要添加到日历还是提醒事项")

  const { index, scope, recent } = scopeAndIndex(c, plain)
  const count = countOf(plain)
  if (op === "关联" && c.count != null && c.count !== count) return bad(CONFLICT_MSG)
  if (index != null && (count != null || multiWords.test(plain))) return bad("请一次指定一个序号")
  if (op !== "关联" && op !== "查询" && (multiWords.test(plain) || (count != null && count > 1))) return bad("请选择一条记录操作")
  const { subject, change } = op === "修改" ? editParts(plain) : { subject: sourceSubject(op, plain), change: "" }
  const { from, to } = deriveDateRange(c, subject, now)
  const modelKey = stringField(c, "key") ?? ""
  if (quotes.length > 1 && op !== "查询") return bad("请一次指定一条记录")
  const subjectKey = normalized(subject)
  const hasRealKey = !isGenericKey(modelKey)
  if (hasRealKey && !subjectKey.includes(normalized(modelKey)) && !quotes.some(q => normalized(q).includes(normalized(modelKey)))) return bad(CONFLICT_MSG)
  // A missing model key must not erase a title next to a date or ordinal.
  const explicitSubject = (op === "修改" || op === "删除" || op === "完成") && (scope || from) ? subject
    .replace(requestPrefix, "").replace(/^(?:改一下|修改|更正|调整|删除|删掉|删去|移除|取消|标记完成|完成)/, "")
    .replace(/(?:刚才|刚刚)(?:添加|录入|记录|加|记)?|上一条|上一个|刚添加|刚录入|刚加|刚记|最新录入|最新添加/g, "")
    .replace(/(?:查询|搜索|筛选|查找)?结果(?:里|中|内)?|(?:当前|这个)?列表(?:里|中|内)?/g, "")
    .replace(ordinalPattern, "").replace(/前天|昨天|今天|明天|后天|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}[-/]\d{1,2}[-/]\d{1,2}/g, "")
    .replace(/^[的，,]+|[。！!，,]+$/g, "").replace(/(?:的?(?:时间|日期)|删掉|删除|完成)$/, "") : ""
  const key = quotes[0] || (hasRealKey ? modelKey : !isGenericKey(explicitSubject) ? explicitSubject : "")

  const out: Command = { op, key, from, to, index, scope, recent, correction: false }
  if (op === "关联" || op === "移出") out.target = target
  if (op === "关联") {
    out.count = count
    if (multiWords.test(plain) && !scope && !from) return bad("请说明是哪一天或哪个列表里的记录")
    if (count != null && count > 1 || multiWords.test(plain)) out.batch = true
  }
  if (op === "修改") {
    const outDay = stringField(c, "day"), time = stringField(c, "time"), place = stringField(c, "place")
    const [date, ...more] = [...new Set(dateWords(change, now))]
    if (outDay) parseDate(outDay)
    if (more.length || (date && outDay && date !== outDay)) return bad("新的日期对不上，请核对后再试")
    if (time && !TIME.test(time)) return bad("请核对新的时刻")
    const shift = c.shift
    if (shift != null && (typeof shift !== "number" || !Number.isInteger(shift) || Math.abs(shift) > 525600 || outDay || date || time)) return bad("请核对要提前或推迟多久")
    out.day = date ?? outDay
    out.time = time
    out.place = place
    if (typeof shift === "number") out.shift = shift
  }
  return out
}

/** A reopened app has no batch ID. Show all plausible recent records rather than silently selecting a timestamp winner. */
export function recentItems(items: readonly Item[], last: readonly string[], now = Date.now()) {
  const byId = new Map(items.map(i => [i.id, i]))
  const recent = (i: Item) => i.createdAt <= now && i.createdAt >= now - RECENT_FALLBACK_MS
  if (last.length) return [...new Set(last)].flatMap(id => {
    const item = byId.get(id)
    return item && recent(item) ? [item] : []
  })
  return items.filter(recent).sort((a, b) => b.createdAt - a.createdAt)
}

function titleMatches(title: string, key: string): boolean {
  const text = normalized(title), query = normalized(key)
  if (text.includes(query)) return true
  const parts = query.split(/[去到带看在的把]/).filter(part => part.length >= 2)
  if (parts.length < 2) return false
  let offset = 0
  for (const part of parts) {
    const at = text.indexOf(part, offset)
    if (at < 0) return false
    offset = at + part.length
  }
  return true
}

function matchesDateRange(item: Item, from?: string, to?: string): boolean {
  if (!from) return true
  if (item.dueAt == null) return false
  const lo = +parseDate(from)
  const hi = nextDay(+parseDate(to || from))
  return item.dueAt >= lo && item.dueAt < hi
}

export type CommandTargetScope = { shownIds: readonly string[]; resultIds?: readonly string[] }

export function resolveCommandTargets(
  c: Command, items: Item[], last: string[], text: string,
  view: CommandTargetScope = { shownIds: [] }, now = Date.now(),
): Item[] {
  if (c.op === "澄清") return []
  const { plain, quotes } = partsOf(text)
  const qualifiers = scopeAndIndex(c, plain)
  const index = qualifiers.index
  const scope = qualifiers.scope
  const key = quotes[0] || (isGenericKey(c.key) ? "" : c.key)
  const subject = normalized(sourceSubject(c.op, plain))
  if (key && !quotes.length && !subject.includes(normalized(key))) bad(CONFLICT_MSG)
  if (c.op === "关联" && c.count != null && c.count !== countOf(plain)) bad(CONFLICT_MSG)
  if (c.op !== "查询" && !index && !scope && !key && !c.from) return []
  if (c.op !== "查询" && !index && (scope === "list" || scope === "results") && !key && !c.from && !(c.op === "关联" && (c.count || multiWords.test(plain)))) return []

  const byId = new Map(items.map(i => [i.id, i]))
  let pool = items
  if (scope === "recent") {
    if (index != null && !last.length) return bad("请在当前列表选择要操作的记录")
    pool = recentItems(items, last, now)
    if (index != null && pool.length !== new Set(last).size) return bad("刚录入的记录已变化，请重新选择")
  } else if (scope) {
    const ids = scope === "results" ? view.resultIds ?? [] : view.shownIds
    if (new Set(ids).size !== ids.length || ids.some(id => !byId.has(id))) return bad("列表已变化，请重新选择")
    pool = ids.map(id => byId.get(id)!)
  }
  const match = (i: Item) => {
    if (!matchesDateRange(i, c.from, c.to)) return false
    if (!key) return true
    if (quotes.length || c.op === "删除" || c.op === "移出" || c.op === "完成" || index != null) {
      return normalized(i.title).includes(normalized(key))
    }
    return titleMatches(i.title, key) || (c.op === "查询" && [i.place, i.note].some(v => v && normalized(v).includes(normalized(key))))
  }
  if (index != null) {
    const picked = pool[index - 1]
    if (!picked) return bad("这个序号不在当前列表里")
    if (!match(picked)) return bad(CONFLICT_MSG)
    return [picked]
  }
  const result = pool.filter(match)
  if ((scope && pool.length && !result.length && (key || c.from)) || (c.op === "关联" && c.count != null && c.count > 1 && result.length !== c.count)) return bad(CONFLICT_MSG)
  if (c.op === "关联" && multiWords.test(plain) && result.length > MAX_BATCH) return bad("一次最多添加 10 条，请缩小范围")
  return result
}

export function changed(c: Command, i: Item): Partial<Item> {
  if (c.op !== "修改") return bad("请打开记录调整提醒")
  const patch: Partial<Item> = {}
  if (c.place) patch.place = c.place.slice(0, 80)
  if (c.day || c.time || c.shift != null) {
    if (i.sync?.alarmId) return bad("请在系统时钟里调整这条记录的闹钟")
    const allDay = !!(i.allDay || i.dateOnly)
    const start = i.dueAt
    if (c.shift != null) {
      if (c.day || c.time || !Number.isInteger(c.shift) || Math.abs(c.shift) > 525600) return bad("请核对要提前或推迟多久")
      if (allDay || start == null) return bad("这条记录没有具体时刻，请说明要改到几点")
      patch.dueAt = start + c.shift * 60000
      if (i.endAt != null) patch.endAt = i.endAt + patch.dueAt - start
    } else {
      if (start == null && !c.day) return bad("这条记录还没有日期，请同时说明日期")
      const d = new Date(start ?? +parseDate(c.day!))
      if (c.day) {
        const n = parseDate(c.day)
        d.setFullYear(n.getFullYear(), n.getMonth(), n.getDate())
      }
      if (c.time) {
        if (!TIME.test(c.time)) return bad("请核对新的时刻")
        const [h, m] = c.time.split(":").map(Number)
        d.setHours(h, m, 0, 0)
        if (allDay) {
          patch.allDay = false
          patch.dateOnly = false
        }
      } else if (allDay || start == null) {
        d.setHours(0, 0, 0, 0)
        if (start == null) {
          patch.allDay = true
          patch.dateOnly = true
        }
      }
      patch.dueAt = +d
      if (i.endAt != null && start != null && i.endAt > start) {
        if (allDay) {
          const utc = (t: number) => { const v = new Date(t); return Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) }
          const span = (utc(i.endAt) - utc(start)) / 86400000
          const end = new Date(d)
          end.setDate(end.getDate() + span)
          patch.endAt = c.time && span <= 1 ? null : span > 0 ? +end : i.endAt + +d - start
        } else {
          patch.endAt = i.endAt + +d - start
        }
      }
    }
  }
  if (!Object.keys(patch).length) bad("请说明新的时间或地点")
  return patch
}

const newEntry = /^(?:请|麻烦|帮我|给我)*(?:再|另外|另|又)?(?:记一条|记一个|记下|记录|新建|新增|加一条|加一个|添加一条|添加一个|建一条)/
const scheduleStart = /^(?:请|麻烦|帮我|给我)*(?:前天|昨天|今天|明天|后天|(?:下|本|这)?(?:周|星期|礼拜)[一二三四五六日天]|(?:\d{4}年)?(?:\d{1,2}月)?\d{1,2}[日号]|\d{4}[-/]\d{1,2}[-/]\d{1,2}|凌晨|早上|上午|中午|下午|傍晚|晚上|\d{1,2}[:：]\d{2}|[\d零一二两三四五六七八九十]{1,3}[点时])/
const noticeSuffix = /[，,；;。]?提前(?:[\d零一二两三四五六七八九十百半]+(?:个?小时|分钟|分|天))?(?:再|来|给我)?(?:提醒|通知)(?:我)?[。！!]*$/

export function isExplicitCreation(s: string) {
  if (newEntry.test(s)) return true
  if (hasRecordReference(s)) return false
  if (beginCreate.test(s)) return true
  if (isScheduledEntryWithAlert(s)) return true
  const event = s.replace(noticeSuffix, '')
  return event !== s && scheduleStart.test(event) && !!event.replace(scheduleStart, '')
    && !editTarget.test(event) && !cancellation.test(event) && !/标记完成|已完成/.test(event)
}

// The same routing gate controls both sharing the counts and blocking accidental creation.
export function mayManageRecords(text: string): boolean {
  const { plain: s, brokenQuote } = partsOf(text)
  if (!s || reported.test(s) || isExplicitCreation(s)) return false
  const bare = s.replace(requestPrefix, "")
  const hasReference = hasRecordReference(s)
  const startsBa = /^(?:把|将)/.test(s.replace(/^(?:请|麻烦|帮我|给我)+/, ""))
  const startsDirect = /^(?:改|调|更正|修改|推迟|提前|延期|延后|延迟|挪)/.test(bare) || startsBa
  const baRedirect = startsBa && /^(?:[^，,；;。]{1,24}?)(?:改到|改成|改为|调到|调整到|调整为|挪到)[^，,；;。]{1,24}$/.test(bare)
  // Default to creating new items: phrases like "修改合同" or "调整方案" without a schedule/field target or record reference are tasks, not edits.
  const edit = editWords.test(bare) && (
    hasReference ||
    editTarget.test(bare) ||
    baRedirect ||
    (startsDirect && recordFieldWords.test(bare))
  )
  return isDirectDelete(s) || isRemoveRequest(s) || isAlertRequest(s) || edit
    || (/取消|关闭|添加|加到|加入|加上|同步到|写入|补上|完成/.test(s) && (hasReference || !!targetMention(s) && (countOf(s) != null || multiWords.test(s) || /把|将|给|为/.test(s))))
    || /标为完成|标记(?:为)?完成|勾掉|(?:已|已经)完成了?[。！!]*$|^查|^搜索|^查询|有哪些/.test(bare)
    || /^(?:给|为).{1,30}(?:补|加|附).{0,12}(?:图|附件|照片)/.test(s)
    || negation.test(s) && /删除|删掉|删去|删了|移除|移出|取消|改到|改成|调整/.test(s)
    || (brokenQuote || interrogative.test(s)) && deleteWords.test(s)
}

const SYNC_NO_CAL_RE = /(?:不要|不用|别|不必|无需|不需要|不|取消)(?:添加|加|加入|写入|写|同步|建|创建|安排|记)?(?:到|进|入)?(?:系统)?(?:日历事件|日历|日程)/g
const SYNC_NO_REM_RE = /(?:不要|不用|别|不必|无需|不需要|不|取消)(?:添加|加|加入|写入|写|同步|建|创建|安排|记)?(?:到|进|入)?(?:系统)?(?:提醒事项|系统提醒)/g
const SYNC_LOCAL_ONLY_RE = /只(?:记|记录|存|保存|留|保留)(?:一下)?(?:在|到)?(?:本地|记得)|仅(?:记|记录|存|保存|留|保留)?(?:在|到)?(?:本地|记得)|(?:不要|不用|别|无需|不必|不需要|不)同步(?!(?:到|进|入)(?:系统)?(?:日历|日程|提醒事项))|(?:不要|不用|别|无需|不必|不需要)写入系统/
const SYNC_ADVANCE_NEG_RE = /(?:不要|不用|别|无需|不必|不需要|关闭|取消)(?:提前(?:[\d零一二两三四五六七八九十百半]+(?:个?小时|分钟|分|天))?(?:再|来|给我)?)?(?:提醒|通知)(?:我)?|不通知/
const SYNC_ADVANCE_CLAUSE_RE = /(?:不要|不用|别|无需|不必|不需要|关闭|取消)?提前[\d零一二两三四五六七八九十百半]+(?:个?小时|分钟|分|天)(?:再|来|给我)?(?:提醒|通知)(?:我)?/g

/** Shared negation & sync-preference parser used by both AI protection and No-AI local parsing. */
export function syncPreferencesOf(text: string) {
  const s = partsOf(text).plain
  const localOnly = SYNC_LOCAL_ONLY_RE.test(s)
  const noCal = new RegExp(SYNC_NO_CAL_RE.source).test(s)
  const noRem = new RegExp(SYNC_NO_REM_RE.source).test(s)
  const noAlert = SYNC_ADVANCE_NEG_RE.test(s)
  const positiveText = s
    .replace(SYNC_NO_CAL_RE, " ")
    .replace(SYNC_NO_REM_RE, " ")
    .replace(SYNC_ADVANCE_CLAUSE_RE, " ")
    .replace(new RegExp(SYNC_ADVANCE_NEG_RE.source, "g"), " ")
  return { localOnly, noCal, noRem, noAlert, positiveText }
}

export function protectedItems(items: ParsedItem[], text: string, options?: { allowCreateOnly?: boolean }) {
  const { plain: s, quotes } = partsOf(text)
  const { localOnly, noCal, noRem, noAlert } = syncPreferencesOf(text)
  if (!options?.allowCreateOnly && mayManageRecords(text)) return bad()
  // A standalone quoted management command is content, not an instruction to create or mutate.
  if (/^◊[。！!]*$/.test(s) && quotes.some(q => deleteWords.test(q) || editWords.test(q))) return []
  return items.map(i => {
    let dest = i.syncDestination ?? "none"
    if (localOnly) dest = "none"
    if (noCal) dest = dest === "both" ? "reminder" : dest === "calendar" ? "none" : dest
    if (noRem) dest = dest === "both" ? "calendar" : dest === "reminder" ? "none" : dest
    return {
      ...i,
      syncDestination: dest,
      advanceMinutes: noAlert || noRem ? [] : i.advanceMinutes,
      note: i.note?.trim() === text.trim() ? undefined : i.note,
    }
  })
}
