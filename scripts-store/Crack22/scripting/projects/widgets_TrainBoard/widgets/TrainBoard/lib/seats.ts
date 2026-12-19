/**
 * 余票字段映射（按 12306 实际返回，2026-12 实测）
 *
 * 返回的每一行是用 `|` 分隔的字符串，索引（0 起）：
 *   3  车次          例 G1
 *   4  出发站电报码  例 VNP
 *   5  到达站电报码  例 AOH
 *   6  实际出发站码（跨站时可能不同）
 *   7  实际到达站码
 *   8  出发时刻 HH:mm
 *   9  到达时刻 HH:mm
 *  10  历时 HH:mm
 *  11  "Y" 可预订 / "N" 暂停发售
 *  13  yyyyMMdd（乘车日）
 *  20  高级软卧（A9）
 *  21  其他
 *  23  软卧（A4）
 *  24  软座
 *  25  无座（WZ）
 *  26  硬座（A1）
 *  28  硬卧（A3）
 *  29  二等座（O）
 *  30  一等座（M）
 *  31  商务座（9）
 *  32  特等座（P）
 *  33  动卧（F）
 * data.map: { 电报码: 站名 }
 *
 * 值的形态：
 *   数字 "12" 剩余张数（12306 最多只给到 20 / "有"）
 *   "有"     有票，但数量未公开
 *   "无"     无票 —— 若该车次有其他可用席别，12306 常给出「候补」提示；本工具把「无可候补」一起显示
 *   "*"      未开售 / 暂停发售
 *   ""/"--"  该车次没有这种席别（不显示）
 */
import { T, seatLabelText, type Lang } from "./i18n"


export type SeatKey =
  | "business"   // 商务座
  | "first"      // 一等座
  | "second"     // 二等座
  | "softSleeper"   // 软卧
  | "hardSleeper"   // 硬卧
  | "hardSeat"      // 硬座
  | "noSeat"        // 无座
  | "premium"    // 特等/高级软卧/动卧/软座 合并为「其他」

export interface SeatDef {
  key: SeatKey
  /** 简体短标签（兼容/测试用；多语言请用 seatLabel(key, lang)） */
  label: string
  /** 简体全名 */
  name: string
  idx: number[]   // 12306 字段索引
}

/** 展⽰顺序：高铁优先，其次卧铺，最后普速座席 */
export const SEAT_DEFS: SeatDef[] = [
  { key: "second", label: "二等", name: "二等座", idx: [30] },
  { key: "first", label: "一等", name: "一等座", idx: [31] },
  { key: "business", label: "商务", name: "商务座", idx: [32] },
  { key: "hardSleeper", label: "硬卧", name: "硬卧", idx: [28] },
  { key: "softSleeper", label: "软卧", name: "软卧", idx: [23] },
  { key: "hardSeat", label: "硬座", name: "硬座", idx: [29] },
  { key: "noSeat", label: "无座", name: "无座", idx: [26] },
  { key: "premium", label: "其他", name: "特等/动卧/软座", idx: [33, 20, 24] },
]

/** 席别短标签（多语言） */
export function seatLabel(key: SeatKey | string, lang: Lang = "zh-Hans"): string {
  return seatLabelText(lang, String(key), false)
}

/** 席别全名（多语言） */
export function seatName(key: SeatKey | string, lang: Lang = "zh-Hans"): string {
  return seatLabelText(lang, String(key), true)
}

export const SEAT_KEYS: SeatKey[] = SEAT_DEFS.map(s => s.key)

export type SeatStatus =
  | "num"      // 有明确张数
  | "many"     // 「有」
  | "none"     // 「无」
  | "star"     // 「*」未开售
  | "absent"   // 该车次无此席别

export interface SeatValue {
  status: SeatStatus
  count: number   // status=num 时的张数
  raw: string     // 原始值
}

export function parseSeatRaw(raw: string | undefined): SeatValue {
  const v = (raw ?? "").trim()
  if (v === "") return { status: "absent", count: 0, raw: v }
  if (v === "*" || v === "--") return { status: "star", count: 0, raw: v }
  if (v === "有") return { status: "many", count: 0, raw: v }
  if (v === "无" || v === "0") return { status: "none", count: 0, raw: v }
  if (/^\d+$/.test(v)) {
    const n = parseInt(v, 10)
    return n > 0 ? { status: "num", count: n, raw: v } : { status: "none", count: 0, raw: v }
  }
  // 其他非预期值（如 "沪" 等）：当作有票但不显示数量
  return { status: "many", count: 0, raw: v }
}

export interface Train {
  code: string         // G1
  fromCode: string     // 查询站（VNP）
  toCode: string       // 查询站（AOH）
  fromStation: string  // 实际出发站名（可能是北京南）
  toStation: string    // 实际到达站名
  queryFrom: string    // 查询出发站
  queryTo: string      // 查询到达站
  depart: string       // 06:30
  arrive: string       // 11:24
  duration: string     // 04:54
  bookable: boolean    // flag[11] === "Y"
  date: string         // 乘车日（请求的日期）
  seats: Partial<Record<SeatKey, SeatValue>>
  /** 候补：有席别缺票但 12306 允许候补 */
  waitlist: boolean
  /** 没有任何有票席别，也不可候补（全空白 / 全是「*」/ 暂停发售） */
  soldOut: boolean
}

export interface TrainQuery {
  date: string
  fromCode: string
  toCode: string
  fromName: string
  toName: string
  trains: Train[]
  /** 12306 的 data.flag */
  flag?: string
}

export function parseRow(line: string, map: Record<string, string>, date: string): Train | null {
  const f = line.split("|")
  if (f.length < 33) return null
  const code = (f[3] || "").trim()
  if (!code) return null
  const fromCode = (f[6] || f[4] || "").trim()
  const toCode = (f[7] || f[5] || "").trim()
  const seats: Partial<Record<SeatKey, SeatValue>> = {}
  for (const def of SEAT_DEFS) {
    // 多个索引合并：取第一个非 absent 的值（premium 合并席别）
    let chosen: SeatValue | null = null
    for (const idx of def.idx) {
      const v = parseSeatRaw(f[idx])
      if (v.status !== "absent") {
        chosen = v
        break
      }
    }
    if (chosen) seats[def.key] = chosen
  }
  const values = Object.values(seats) as SeatValue[]
  const any = values.some(v => v.status === "num" || v.status === "many")
  const allNone = values.every(v => v.status === "none" || v.status === "star")
  // 候补：没有任何有票席别，但至少一个席别是「无」（12306 只有在有候补可能时才会把缺票席别标「无」而不是留空）
  const waitlist = !any && values.some(v => v.status === "none")
  return {
    code,
    fromCode,
    toCode,
    fromStation: map[fromCode] ?? (f[4] || ""),
    toStation: map[toCode] ?? (f[5] || ""),
    queryFrom: "",
    queryTo: "",
    depart: (f[8] || "").trim(),
    arrive: (f[9] || "").trim(),
    duration: (f[10] || "").trim(),
    bookable: (f[11] || "").trim() === "Y",
    date,
    seats,
    waitlist,
    // 卖光：没有任何有票席别，也没有可候补的席别（全空白或全是「*」）
    soldOut: !any && !waitlist,
  }
}

export interface RawQueryResponse {
  status?: boolean
  httpstatus?: number
  messages?: string
  data?: { result?: string[]; flag?: string; map?: Record<string, string>; message?: string }
}

export function parseQueryResponse(json: unknown, req: { date: string; fromCode: string; toCode: string; fromName: string; toName: string }): TrainQuery {
  const r = (json ?? {}) as RawQueryResponse
  if (!r.data || !Array.isArray(r.data.result)) {
    // 典型失败：{ "status": false, "messages": [...] } 或 data 不是对象（被反爬/要求登录）
    const msg = Array.isArray((r as any).messages) ? ((r as any).messages as any).join(" ") : String((r as any).messages ?? "")
    throw new QueryError("bad_payload", `12306 返回异常：${msg || "缺少 data.result"}`)
  }
  const map = r.data.map ?? {}
  const trains: Train[] = []
  for (const line of r.data.result) {
    const t = parseRow(line, map, req.date)
    if (!t) continue
    t.queryFrom = req.fromName
    t.queryTo = req.toName
    // 站名回退：如果 map 没给，就用查询站名
    if (!t.fromStation) t.fromStation = req.fromName
    if (!t.toStation) t.toStation = req.toName
    trains.push(t)
  }
  return {
    date: req.date,
    fromCode: req.fromCode,
    toCode: req.toCode,
    fromName: req.fromName,
    toName: req.toName,
    trains,
    flag: r.data.flag,
  }
}

export type QueryErrorCode =
  | "network"     // fetch 失败 / 超时
  | "blocked"     // 302 / 登录 / 非 JSON 页
  | "bad_payload" // JSON 结构不对
  | "station"     // 站名无法匹配
  | "date"        // 日期不合法
  | "rate_limit"  // 12306 限流
  | "not_found"   // 查询路径 404（会回退 queryZ）
  | "unknown"

export class QueryError extends Error {
  code: QueryErrorCode
  constructor(code: QueryErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

/** 每趟车在某一席别上的一行摘要（用于中等/大号组件、预览） */
export interface SeatCell {
  key: SeatKey
  label: string
  status: SeatStatus
  count: number
  /** 组件里用的短文本：「12」「有」「无」「候补」「*」「—」 */
  text: string
  /** 颜色语义 */
  tone: "good" | "few" | "bad" | "muted"
  raw: string
}

/** 把席别值转成显示文本与颜色。preferred 是偏好席别（决定「无票」时是否显示「候补」）。 */
export function seatCell(train: Train, def: SeatDef, preferred?: SeatKey, lang: Lang = "zh-Hans"): SeatCell {
  const v = train.seats[def.key]
  const label = seatLabel(def.key, lang)
  const dash = T(lang, "seat.dash")
  if (!v) return { key: def.key, label, status: "absent", count: 0, text: dash, tone: "muted", raw: "" }
  if (v.status === "num") {
    return {
      key: def.key, label, status: "num", count: v.count,
      text: v.count >= 20 ? "20+" : String(v.count),
      tone: v.count <= 3 ? "few" : "good",
      raw: v.raw,
    }
  }
  if (v.status === "many") return { key: def.key, label, status: "many", count: 0, text: T(lang, "seat.many"), tone: "good", raw: v.raw }
  if (v.status === "star") return { key: def.key, label, status: "star", count: 0, text: "*", tone: "muted", raw: v.raw }
  // none
  if (train.waitlist) return { key: def.key, label, status: "none", count: 0, text: T(lang, "seat.wait"), tone: "bad", raw: v.raw }
  return { key: def.key, label, status: "none", count: 0, text: T(lang, "seat.none"), tone: "bad", raw: v.raw }
}

/**
 * 组件的一行摘要：选「最值得展示」的两个席别。
 * 规则：
 *  1. 如果偏好席别有值，先放偏好席别
 *  2. 再按 SEAT_DEFS 顺序取下一个有值的席别
 *  3. 若全无值（罕见），放「—」
 */
export function summaryCells(train: Train, preferred?: SeatKey, max = 2, lang: Lang = "zh-Hans"): SeatCell[] {
  const out: SeatCell[] = []
  const pick = (key?: SeatKey) => {
    if (!key || out.some(c => c.key === key)) return
    const def = SEAT_DEFS.find(d => d.key === key)!
    out.push(seatCell(train, def, preferred, lang))
  }
  if (preferred) {
    const def = SEAT_DEFS.find(d => d.key === preferred)
    if (def && train.seats[def.key] && train.seats[def.key]!.status !== "absent") pick(def.key)
  }
  for (const def of SEAT_DEFS) {
    if (out.length >= max) break
    if (!train.seats[def.key] || train.seats[def.key]!.status === "absent") continue
    pick(def.key)
  }
  if (!out.length) {
    out.push({ key: "second", label: seatLabel("second", lang), status: "absent", count: 0, text: T(lang, "seat.dash"), tone: "muted", raw: "" })
  }
  return out.slice(0, max)
}

/** 该车次在偏好席别上是否「有票」（用于通知与排序） */
export function hasTicket(train: Train, pref: SeatKey): boolean {
  const v = train.seats[pref]
  if (!v) return false
  return v.status === "num" || v.status === "many"
}

/** 该车次任意席别有票 */
export function hasAnyTicket(train: Train): boolean {
  return Object.values(train.seats).some(v => v && (v.status === "num" || v.status === "many"))
}

export interface FilterOptions {
  favorites?: string[]      // 车次号（G1）或站名（北京南）
  timeFrom?: string         // "06:00"
  timeTo?: string           // "12:00"
  onlyTicket?: boolean      // 只保留偏好席别有票
  onlyPreferred?: SeatKey   // 仅用于 onlyTicket
  max?: number
}

/** 按出发时间段 / 收藏车次过滤并排序（按发车时间升序，T 字头/Z 字头/普速自然混排） */
export function filterTrains(trains: Train[], opt: FilterOptions = {}): Train[] {
  const fav = (opt.favorites ?? []).map(s => s.trim().toUpperCase()).filter(Boolean)
  const codes = fav.filter(x => /^[A-Z]/.test(x))
  const names = fav.filter(x => !/^[A-Z]/.test(x))
  const dateFixed = trains.map(t => ({ t, dep: normTime(t.depart) }))
  let out = dateFixed
  if (opt.timeFrom) out = out.filter(x => x.dep >= opt.timeFrom!)
  if (opt.timeTo) out = out.filter(x => x.dep <= opt.timeTo! + ":59")
  // 收藏：车次号或站名，命中任一即可（多选是并集）
  if (codes.length || names.length) {
    out = out.filter(x => {
      const code = (x.t.code || "").toUpperCase()
      if (codes.includes(code)) return true
      for (const nq of names) {
        if (x.t.fromStation === nq || x.t.toStation === nq || x.t.fromStation.includes(nq) || x.t.toStation.includes(nq)) return true
      }
      return false
    })
  }
  if (opt.onlyTicket && opt.onlyPreferred) out = out.filter(x => hasTicket(x.t, opt.onlyPreferred!))
  out.sort((a, b) => (a.dep < b.dep ? -1 : a.dep > b.dep ? 1 : (a.t.code < b.t.code ? -1 : 1)))
  if (opt.max) out = out.slice(0, opt.max)
  return out.map(x => x.t)
}

/** 把 6:30 这种不补零的时刻补成 06:30 */
export function padTime(t: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec((t || "").trim())
  if (!m) return t || ""
  return `${m[1].length === 1 ? "0" + m[1] : m[1]}:${m[2]}`
}

/** 把 0:00 补成 00:00，用于比较 */
export function normTime(t: string): string {
  return padTime(t)
}
