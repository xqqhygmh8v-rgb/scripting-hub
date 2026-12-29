import { chineseNumber, syncPreferencesOf } from './natural'
import type { CurrentKind } from './kinds'
import type { ParsedItem, Settings, SyncDestination } from './types'

const pad = (n: number) => (n < 10 ? '0' + n : String(n))

function tzOffset(d: Date): string {
  const mins = -d.getTimezoneOffset()
  const sign = mins >= 0 ? '+' : '-'
  const abs = Math.abs(mins)
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function formatDateTime(d: Date): string {
  return `${formatDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${tzOffset(d)}`
}

function validCivilDate(year: number, month: number, day: number): Date | null {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const d = new Date(year, month - 1, day, 0, 0, 0, 0)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null
  return d
}

const WEEKDAY_MAP: Record<string, number> = { 日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }
const RELATIVE_DAY: Record<string, number> = { 前天: -2, 昨天: -1, 今天: 0, 明天: 1, 后天: 2, 大后天: 3 }
const SHORTHAND_DAY: Record<string, { offset: number; period: string }> = {
  今早: { offset: 0, period: '早上' },
  今晨: { offset: 0, period: '早上' },
  今晚: { offset: 0, period: '晚上' },
  明早: { offset: 1, period: '早上' },
  明晨: { offset: 1, period: '早上' },
  明晚: { offset: 1, period: '晚上' },
  昨早: { offset: -1, period: '早上' },
  昨晚: { offset: -1, period: '晚上' },
  后晚: { offset: 2, period: '晚上' },
}

function resolveWeekday(prefix: string, dayChar: string, now: Date): Date {
  const target = WEEKDAY_MAP[dayChar]
  const current = now.getDay()
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const curMon = (current + 6) % 7
  const tgtMon = (target + 6) % 7
  let diff: number
  if (prefix === '下') diff = 7 - curMon + tgtMon
  else if (prefix === '本' || prefix === '这') diff = tgtMon - curMon
  else diff = (target - current + 7) % 7
  base.setDate(base.getDate() + diff)
  return base
}

type DateParseResult =
  | { status: 'valid'; date: Date; raw: string; period?: string }
  | { status: 'invalid' }
  | { status: 'none' }

function parseDateMatch(text: string, now: Date): DateParseResult {
  // 1. Explicit full date YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD
  const fullIso = text.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (fullIso) {
    const d = validCivilDate(Number(fullIso[1]), Number(fullIso[2]), Number(fullIso[3]))
    return d ? { status: 'valid', date: d, raw: fullIso[0] } : { status: 'invalid' }
  }
  // 2. Explicit Chinese full date YYYY年M月D日/号
  const fullCn = text.match(/(20\d{2})年(\d{1,2})月(\d{1,2})[日号]/)
  if (fullCn) {
    const d = validCivilDate(Number(fullCn[1]), Number(fullCn[2]), Number(fullCn[3]))
    return d ? { status: 'valid', date: d, raw: fullCn[0] } : { status: 'invalid' }
  }
  // 3. Relative-year + M月D日/号 (去年 / 今年 / 明年 / 后年)
  const relYearMd = text.match(/(去年|今年|明年|后年)(\d{1,2})月(\d{1,2})[日号]/)
  if (relYearMd) {
    const yearDelta = relYearMd[1] === '去年' ? -1 : relYearMd[1] === '今年' ? 0 : relYearMd[1] === '明年' ? 1 : 2
    const d = validCivilDate(now.getFullYear() + yearDelta, Number(relYearMd[2]), Number(relYearMd[3]))
    return d ? { status: 'valid', date: d, raw: relYearMd[0] } : { status: 'invalid' }
  }
  // 4. Ambiguous/unsupported relative year or month expressions (e.g., 下个月底, 明年春天)
  if (/(?:大明年|明年|后年|去年|下个月|上个月|下月|上月)(?!\d{1,2}月)/.test(text)) {
    return { status: 'invalid' }
  }
  // 5. Explicit M月D日/号 (validate strictly; e.g., 2月30日 is invalid!)
  const monthDay = text.match(/(\d{1,2})月(\d{1,2})[日号]/)
  if (monthDay) {
    const d = validCivilDate(now.getFullYear(), Number(monthDay[1]), Number(monthDay[2]))
    return d ? { status: 'valid', date: d, raw: monthDay[0] } : { status: 'invalid' }
  }
  // 6. Shorthand day+period (今早 / 今晚 / 明早 / 明晚 / 昨早 / 昨晚 / 后晚)
  const shortHit = text.match(/今早|今晨|今晚|明早|明晨|明晚|昨早|昨晚|后晚/)
  if (shortHit) {
    const info = SHORTHAND_DAY[shortHit[0]]
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + info.offset)
    return { status: 'valid', date: d, raw: shortHit[0], period: info.period }
  }
  // 7. Relative day (大后天 / 前天 / 昨天 / 今天 / 明天 / 后天)
  const rel = text.match(/大后天|前天|昨天|今天|明天|后天/)
  if (rel) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + RELATIVE_DAY[rel[0]])
    return { status: 'valid', date: d, raw: rel[0] }
  }
  // 8. Weekday
  const wd = text.match(/(下|本|这)?(?:周|星期|礼拜)([一二三四五六日天])/)
  if (wd) {
    return { status: 'valid', date: resolveWeekday(wd[1] ?? '', wd[2], now), raw: wd[0] }
  }
  return { status: 'none' }
}

function adjustHour(hour: number, period?: string): number {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return -1
  if (!period) return hour
  if (/下午|傍晚|晚上/.test(period)) {
    if (hour >= 1 && hour <= 11) return hour + 12
    return hour
  }
  if (period === '中午') {
    if (hour >= 1 && hour <= 5) return hour + 12
    return hour
  }
  if (period === '凌晨' && hour === 12) return 0
  return hour
}

function parseSingleClock(raw: string, fallbackPeriod?: string): { hour: number; minute: number } | null {
  const cleaned = raw.trim()
  const periodMatch = cleaned.match(/^(凌晨|早上|上午|中午|下午|傍晚|晚上)\s*/)
  const period = periodMatch?.[1] ?? fallbackPeriod
  const body = (periodMatch ? cleaned.slice(periodMatch[0].length) : cleaned).trim()

  const colon = body.match(/^(\d{1,2})\s*[:：]\s*(\d{2})$/)
  if (colon) {
    const h = adjustHour(Number(colon[1]), period)
    const m = Number(colon[2])
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return { hour: h, minute: m }
    return null
  }
  // Strict minute boundary: accept 整, 半, 一刻, 三刻, explicit "XX分", or 2-digit Arabic minutes (e.g. 9点15).
  // Never swallow bare trailing Chinese words like "一对一" in "9点一对一沟通".
  const cn = body.match(/^([0-9〇零一二两三四五六七八九十]{1,3})\s*[点时](?:\s*(整|半|一刻|三刻)|(?:\s*([0-9〇零一二两三四五六七八九十]{1,3})\s*分)|(?:\s*(\d{2})(?!\d)))?$/)
  if (cn) {
    const rawH = chineseNumber(cn[1])
    const h = adjustHour(rawH, period)
    let m = 0
    if (cn[2] === '半') m = 30
    else if (cn[2] === '一刻') m = 15
    else if (cn[2] === '三刻') m = 45
    else if (cn[3]) m = chineseNumber(cn[3])
    else if (cn[4]) m = Number(cn[4])
    if (h >= 0 && h <= 23 && Number.isInteger(m) && m >= 0 && m <= 59) return { hour: h, minute: m }
  }
  return null
}

const CLOCK_TOKEN = '(?:(?:凌晨|早上|上午|中午|下午|傍晚|晚上)\\s*)?(?:\\d{1,2}\\s*[:：]\\s*\\d{2}|[0-9〇零一二两三四五六七八九十]{1,3}\\s*[点时](?:\\s*(?:整|半|一刻|三刻)|\\s*[0-9〇零一二两三四五六七八九十]{1,3}\\s*分|\\s*\\d{2}(?!\\d))?)'
const RANGE_RE = new RegExp(`(${CLOCK_TOKEN})\\s*(?:-|—|–|~|～|至|到)\\s*(${CLOCK_TOKEN})`)
const SINGLE_TIME_RE = new RegExp(CLOCK_TOKEN)

function parseTimeMatch(text: string, defaultPeriod?: string): { start: { hour: number; minute: number }; end?: { hour: number; minute: number }; raw: string } | null {
  // Ignore advance-reminder phrases (with optional whitespace around numbers) so "提前 30 分钟提醒" is not mistaken for a clock time.
  const sanitized = text.replace(/(?:不要|不用|别|无需|不必|不需要)?\s*提前\s*[\d零一二两三四五六七八九十百半]+\s*(?:个?小时|分钟|分|天)\s*(?:再|来|给我)?\s*(?:提醒|通知)(?:我)?/g, m => ' '.repeat(m.length))
  const range = sanitized.match(RANGE_RE)
  if (range) {
    const startPeriod = range[1].trim().match(/^(凌晨|早上|上午|中午|下午|傍晚|晚上)/)?.[1] ?? defaultPeriod
    const start = parseSingleClock(range[1], defaultPeriod)
    const end = parseSingleClock(range[2], startPeriod)
    if (start && end) return { start, end, raw: range[0] }
  }
  const single = sanitized.match(SINGLE_TIME_RE)
  if (single) {
    const start = parseSingleClock(single[0], defaultPeriod)
    if (start) return { start, raw: single[0] }
  }
  return null
}

function parseAdvanceMinutes(text: string): number[] | undefined {
  const { noAlert } = syncPreferencesOf(text)
  if (noAlert) return []
  const compact = text.replace(/\s+/g, '')
  const m = compact.match(/提前(半|[\d零一二两三四五六七八九十百]+)(个?小时|分钟|分|天)(?:再|来|给我)?(?:提醒|通知)/)
  if (!m) return undefined
  const unit = m[2]
  if (m[1] === '半') {
    if (unit.includes('小时')) return [30]
    if (unit === '天') return [720]
    return undefined
  }
  const n = chineseNumber(m[1])
  if (!Number.isInteger(n) || n < 0) return undefined
  const mins = unit === '天' ? n * 1440 : unit.includes('小时') ? n * 60 : n
  return mins <= 525600 ? [mins] : undefined
}

const CURRENCY_AMOUNT_RE = /(?:¥|￥)\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:元|块|人民币)/

function detectKind(text: string): CurrentKind {
  if (/^(?:请|麻烦|帮我|给我)*(?:记账|记一笔)[：:，,\s]?/.test(text)) return 'expense'
  if (/^(?:请|麻烦|帮我|给我)*(?:记笔记|笔记|备忘)[：:，,\s]?/.test(text)) return 'note'
  if (/开会|会议|例会|评审会|验收会|周会|站会|讨论会|碰头会/.test(text)) return 'meeting'
  if (/考试|报考|准考证|考试报名|查成绩/.test(text)) return 'exam'
  if (/火车票|高铁|动车|航班|机票|登机|乘车|车次|出差/.test(text)) return 'travel'
  if (/酒店|入住|退房|民宿|宾馆|青旅/.test(text)) return 'stay'
  if (/演唱会|音乐会|电影|演出|聚餐|聚会|吃饭|运动会|婚礼|生日会|球赛/.test(text)) return 'activity'
  // Require explicit currency amount (not time digits like "9点") to classify as expense.
  if (CURRENCY_AMOUNT_RE.test(text) && /(?:支出|花费|花了|消费|收入|买|午餐|晚餐|早餐|打车|咖啡|报销|记账|记一笔|付款|交费|缴费)/.test(text)) return 'expense'
  if (/门票|入场券|兑换券|优惠券|票券/.test(text)) return 'ticket'
  if (/汇报|周报|合同|方案|提交|审批|签字|项目|交付|客户|加班|PPT|ppt|材料|报销/.test(text)) return 'work'
  if (/买菜|买药|购物|超市|快递|取快递|寄快递|水费|电费|燃气费|房租|物业|医院|看病|体检|复查|理发|洗车|加油|缴费|充话费/.test(text)) return 'life'
  if (/笔记|备忘|摘录|账号|网址|资料/.test(text)) return 'note'
  return 'todo'
}

function detectSyncDestination(text: string, kind: CurrentKind, hasDue: boolean, smartRouting: boolean): SyncDestination {
  const { localOnly, noCal, noRem, positiveText } = syncPreferencesOf(text)
  if (localOnly) return 'none'

  const wantCal = !noCal && /(?:(?:加|添加|加入|安排|写入|写|创建|建|记|同步)(?:到|进|入)?(?:系统)?(?:日历事件|日历|日程)|(?:日历|日程)[：:])/.test(positiveText)
  const wantRem = !noRem && /(?:提醒我|提醒事项|(?:加|添加|加入|写入|写|创建|建|记|同步)(?:到|进|入)?(?:系统)?提醒)/.test(positiveText)

  if (wantCal && wantRem) return 'both'
  if (wantCal) return 'calendar'
  if (wantRem) return 'reminder'
  if (!smartRouting) return 'none'

  let dest: SyncDestination
  if (hasDue && (kind === 'meeting' || kind === 'travel' || kind === 'stay' || kind === 'activity' || kind === 'exam')) {
    dest = 'calendar'
  } else if (kind === 'todo' || kind === 'work' || kind === 'life') {
    dest = 'reminder'
  } else {
    dest = 'none'
  }
  if (noCal && dest === 'calendar') return 'none'
  if (noRem && dest === 'reminder') return 'none'
  return dest
}

function extractAmount(text: string, kind: CurrentKind): number | null {
  if (kind !== 'expense') return null
  const m = text.match(CURRENCY_AMOUNT_RE)
  const raw = m?.[1] ?? m?.[2]
  if (!raw) return null
  const val = Number(raw)
  return Number.isFinite(val) ? val : null
}

function cleanTitle(text: string, dateRaw?: string, timeRaw?: string): string {
  let s = text.trim()
  // Only strip explicit, unambiguous directive phrases (never standalone "加" or "记" as in "加油站"/"记得"/"加班").
  s = s.replace(
    /^(?:请|麻烦|帮我|给我)*(?:再|另外|另|又)?(?:(?:添加|新建|新增|创建|安排|写入)(?:一个|一条)?(?:系统)?(?:日程|日历|提醒事项|提醒|待办)|(?:加到|加入)(?:系统)?(?:日程|日历|提醒事项)|记一条|记一个|记一下|记下|记录(?:一下)?|记账|记一笔|记笔记|加一条|加一个|新建|新增)[：:，,\s]*/,
    '',
  )
  s = s.replace(/^(?:日程|日历|提醒事项|提醒|待办|笔记|备忘)[：:，,\s]+/, '')
  s = s.replace(/^(?:请|麻烦|帮我|给我)*提醒我[：:，,\s]*/, '')

  // Strip trailing sync / advance-reminder clauses cleanly (whole phrase first, no dangling "不要添加到").
  s = s.replace(/[，,；;。]?\s*(?:只(?:记|记录|存|保存|留|保留)(?:一下)?(?:在|到)?(?:本地|记得)|仅(?:记|记录|存|保存|留|保留)?(?:在|到)?(?:本地|记得)|(?:不要|不用|别|无需|不必|不需要|不)同步(?:(?:到|进|入)(?:系统)?(?:日历事件|日历|日程|提醒事项))?|(?:不要|不用|别|无需|不必|不需要)写入系统)\s*[。！!]*$/g, '')
  s = s.replace(/[，,；;。]?\s*(?:(?:不要|不用|别|无需|不必|不需要|关闭|取消)?\s*提前\s*[\d零一二两三四五六七八九十百半]+\s*(?:个?小时|分钟|分|天)\s*(?:再|来|给我)?\s*(?:提醒|通知)(?:我)?)\s*[。！!]*$/g, '')
  s = s.replace(/[，,；;。]?\s*(?:(?:不要|不用|别|不必|无需|不需要|不|取消)?(?:添加|加|加入|写入|写|同步|建|创建|安排|记)(?:到|进|入)?(?:系统)?(?:日历事件|日历|日程|提醒事项)(?:里|中)?)\s*[。！!]*$/g, '')
  s = s.replace(/[，,；;。]?\s*提醒我(?:就好|就行)?\s*[。！!]*$/g, '')

  let stripped = s
  if (dateRaw) stripped = stripped.replace(dateRaw, ' ')
  if (timeRaw) stripped = stripped.replace(timeRaw, ' ')
  stripped = stripped
    .replace(/^(?:在|于|的|到|去|提醒我|[，,；;。：:\s])+/, '')
    .replace(/[，,；;。：:\s]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim()

  const candidate = stripped.length >= 2 ? stripped : s.replace(/[。！!\s]+$/, '').trim()
  const finalTitle = candidate || text.trim()
  return finalTitle.length > 40 ? finalTitle.slice(0, 40) : finalTitle
}

/**
 * Local text parser used ONLY when no AI API key is configured.
 * Conservative by design: preserves original text via caller's `raw`, extracts only
 * clear dates/times/keywords, and leaves invalid or undated inputs with `dueAt: null`.
 */
export function parseLocalText(text: string, settings: Pick<Settings, 'smartRouting'>, now = new Date()): ParsedItem[] {
  const trimmed = text.trim()
  if (!trimmed) return []

  const dateRes = parseDateMatch(trimmed, now)
  const timeHit = dateRes.status === 'valid' ? parseTimeMatch(trimmed, dateRes.period) : null

  let dueAt: string | null = null
  let endAt: string | null = null
  let dateOnly = false
  let allDay = false

  if (dateRes.status === 'valid') {
    if (timeHit) {
      const start = new Date(
        dateRes.date.getFullYear(), dateRes.date.getMonth(), dateRes.date.getDate(),
        timeHit.start.hour, timeHit.start.minute, 0, 0,
      )
      dueAt = formatDateTime(start)
      if (timeHit.end) {
        const end = new Date(
          dateRes.date.getFullYear(), dateRes.date.getMonth(), dateRes.date.getDate(),
          timeHit.end.hour, timeHit.end.minute, 0, 0,
        )
        // Cross-midnight timed range (e.g. 23:00-01:00 -> next day 01:00, within 12h).
        if (end.getTime() <= start.getTime()) {
          end.setDate(end.getDate() + 1)
        }
        if (end.getTime() > start.getTime() && end.getTime() - start.getTime() <= 12 * 3600000) {
          endAt = formatDateTime(end)
        }
      }
    } else {
      dueAt = formatDate(dateRes.date)
      dateOnly = true
      allDay = true
    }
  }

  const kind = detectKind(trimmed)
  const syncDestination = detectSyncDestination(trimmed, kind, dueAt != null, settings.smartRouting !== false)
  const advanceMinutes = parseAdvanceMinutes(trimmed)
  const amount = extractAmount(trimmed, kind)
  const title = cleanTitle(trimmed, dateRes.status === 'valid' ? dateRes.raw : undefined, timeHit?.raw)

  return [{
    title,
    kind,
    dueAt,
    endAt,
    dateOnly,
    allDay,
    syncDestination,
    ...(advanceMinutes !== undefined ? { advanceMinutes } : {}),
    ...(amount != null ? { amount } : {}),
  }]
}
