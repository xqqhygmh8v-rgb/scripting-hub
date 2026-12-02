/** 网上国网接口返回的户号数据（只列出用到的字段）。 */
export type GridAccountPayload = {
  userInfo?: {
    consNo?: string
    consNo_dst?: string
    consName_dst?: string
    orgName?: string
    proNo?: string
  }
  arrearsOfFees?: boolean
  /** 后付费户才有 `accountBalance`（账户预存款）。 */
  eleBill?: { sumMoney?: number | string; accountBalance?: number | string }
  dayElecQuantity31?: {
    sevenEleList?: { day: string; dayElePq: number | string }[]
  }
  monthElecQuantity?: {
    mothEleList?: {
      month: string
      monthEleNum: number | string
      monthEleCost: number | string
    }[]
    dataInfo?: { totalEleNum?: number | string; totalEleCost?: number | string }
  }
  /** 当月累计用电量，由查询层直接返回。 */
  monthTotal?: number | string
}

export type DayUsage = { day: string; value: number }
export type MonthUsage = { month: string; pq: number; cost: number }
export type WeekStart = 'monday' | 'sunday'

export type CalendarMonthCell = {
  /** 0 表示用来补齐整周的空白格。 */
  day: number
  key: string
  value: number | null
  /** 当月最后一个有数据的日子，用琥珀色强调。 */
  isLatest: boolean
  isFuture: boolean
  isMax: boolean
  isMin: boolean
}

export type CalendarMonth = {
  leading: number
  /** 当月占用的周数，最少 5 行、最多 6 行。 */
  weeks: number
  cells: CalendarMonthCell[]
}

/** 小组件真正会用到的汇总数据。 */
export type UsageSummary = {
  hasArrears: boolean
  balance: string
  monthUsage: number
  yesterdayUsage: number
  /** 最近一条日数据的标签：昨日 / 前日 / M/D。 */
  latestLabel: string
  previousCost: string
  previousUsage: number
  yearUsage: number
  yearCost: string
  /** 计入年度阶梯的电量。 */
  tierUsage: number
  days: DayUsage[]
  months: MonthUsage[]
}

export type Tier = 1 | 2 | 3

const asNumber = (value: unknown) => {
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

function dayKey(date: Date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}${String(date.getDate()).padStart(2, '0')}`
}

function shiftDay(date: Date, offset: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

function monthKeyOf(date: Date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** 最近一条日数据距今几天，用来决定显示“昨日”还是真实日期。 */
function latestLabelFor(key: string, now: Date) {
  const year = Number(key.slice(0, 4))
  const month = Number(key.slice(4, 6))
  const day = Number(key.slice(6, 8))
  if (!year || !month || !day) return '昨日'
  const target = new Date(year, month - 1, day)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.round((today.getTime() - target.getTime()) / 86400000)
  if (diff === 1) return '昨日'
  if (diff === 2) return '前日'
  return `${month}/${day}`
}

/** 当前月每天的用电情况，按周一开头补齐六周。 */
export function calendarForMonth(
  days: DayUsage[],
  now = new Date(),
  weekStart: WeekStart = 'monday'
): CalendarMonth {
  const year = now.getFullYear()
  const monthIndex = now.getMonth()
  const monthKey = `${year}${String(monthIndex + 1).padStart(2, '0')}`
  const today = now.getDate()
  const firstWeekday = new Date(year, monthIndex, 1).getDay()
  const leading =
    weekStart === 'sunday' ? firstWeekday : (firstWeekday + 6) % 7
  const dayCount = new Date(year, monthIndex + 1, 0).getDate()
  const values: Record<string, number> = {}
  for (const item of days) {
    if (item.day.startsWith(monthKey)) values[item.day] = item.value
  }

  const known = Array.from({ length: today }, (_, index) => index + 1)
    .map((day) => values[`${monthKey}${String(day).padStart(2, '0')}`])
    .filter((value): value is number => Number.isFinite(value) && value > 0)
  const maximum = known.length ? Math.max(...known) : 0
  const minimum = known.length ? Math.min(...known) : 0
  const latestDay = Object.keys(values).reduce((latest, key) => {
    const dayNumber = Number(key.slice(-2))
    return dayNumber <= today && dayNumber > latest ? dayNumber : latest
  }, 0)
  const weeks = Math.max(5, Math.ceil((leading + dayCount) / 7))

  const cells: CalendarMonthCell[] = []
  for (let index = 0; index < leading; index++) {
    cells.push({
      day: 0,
      key: `blank-leading-${index}`,
      value: null,
      isLatest: false,
      isFuture: false,
      isMax: false,
      isMin: false
    })
  }
  for (let day = 1; day <= dayCount; day++) {
    const key = `${monthKey}${String(day).padStart(2, '0')}`
    const value = values[key]
    const hasValue = Number.isFinite(value) && day <= today
    cells.push({
      day,
      key,
      value: hasValue ? Number(value) : null,
      isLatest: hasValue && day === latestDay,
      isFuture: day > today,
      isMax: hasValue && known.length > 1 && Number(value) === maximum,
      isMin: hasValue && known.length > 1 && Number(value) === minimum
    })
  }
  while (cells.length < weeks * 7) {
    cells.push({
      day: 0,
      key: `blank-trailing-${cells.length}`,
      value: null,
      isLatest: false,
      isFuture: false,
      isMax: false,
      isMin: false
    })
  }
  return { leading, weeks, cells }
}

/** 当前阶梯，以及本阶梯剩余额度（第三阶梯改为显示本年总量）。 */
export function tierDisplay(
  usage: number,
  firstCap: number,
  secondCap: number
) {
  const tier = resolveTier(usage, firstCap, secondCap)
  const safeFirst = Math.max(1, firstCap)
  const safeSecond = Math.max(safeFirst + 1, secondCap)
  const ratio =
    tier === 1
      ? usage / safeFirst
      : tier === 2
        ? (usage - safeFirst) / (safeSecond - safeFirst)
        : (usage - safeSecond) / (safeSecond - safeFirst)
  const percent = Math.max(0, Math.min(1, ratio))
  const remaining = Math.max(0, (tier === 1 ? safeFirst : safeSecond) - usage)
  const amount = tier === 3 ? usage : remaining
  const detail =
    tier === 3
      ? `本年 ${Math.round(usage * 10) / 10} 度`
      : `本阶梯剩余 ${Math.round(remaining * 10) / 10} 度`
  const shortDetail =
    tier === 3
      ? detail
      : `剩余 ${Math.round(remaining * 10) / 10} 度`
  return {
    tier,
    percent,
    fraction: ((tier - 1) + percent) / 3,
    remaining,
    amount,
    label: tier === 3 ? '本年' : '本阶梯剩余',
    detail,
    shortDetail
  }
}

/** 把接口原始数据整理成组件直接可用的结构。 */
export function buildUsageSummary(payload: GridAccountPayload): UsageSummary {
  const { eleBill = {}, dayElecQuantity31 = {}, monthElecQuantity = {} } = payload

  /**
   * 本月 / 上月是两次日数据请求，接口若没按区间过滤会返回重叠日期。
   * 这里按日期去重，避免上月日合计被算两遍。
   */
  const dayMap = new Map<string, number>()
  for (const { day, dayElePq } of dayElecQuantity31.sevenEleList || []) {
    if (dayElePq === '' || dayElePq == null) continue
    const value = Number(dayElePq)
    if (!Number.isFinite(value)) continue
    dayMap.set(String(day), value)
  }
  const days = Array.from(dayMap, ([day, value]) => ({ day, value })).sort(
    (a, b) => a.day.localeCompare(b.day)
  )

  const monthMap = new Map<string, { pq: number; cost: number }>()
  for (const { month, monthEleNum, monthEleCost } of monthElecQuantity
    .mothEleList || []) {
    const key = String(month)
    const pq = asNumber(monthEleNum)
    const cost = asNumber(monthEleCost)
    const existing = monthMap.get(key)
    // 同一月份出现多条时保留已结算的那条（电量或金额更大）。
    if (!existing || pq > existing.pq || cost > existing.cost) {
      monthMap.set(key, {
        pq: existing ? Math.max(existing.pq, pq) : pq,
        cost: existing ? Math.max(existing.cost, cost) : cost
      })
    }
  }
  const months = Array.from(monthMap, ([month, item]) => ({
    month,
    pq: item.pq,
    cost: item.cost
  })).sort((a, b) => a.month.localeCompare(b.month))

  const now = new Date()
  const monthKey = monthKeyOf(now)
  const previousMonthKey = monthKeyOf(
    new Date(now.getFullYear(), now.getMonth() - 1, 1)
  )
  const yearKey = String(now.getFullYear())
  const todayKey = dayKey(now)
  const yesterdayKey = dayKey(shiftDay(now, -1))

  const sumDays = (prefix: string) =>
    days
      .filter(({ day }) => day.startsWith(prefix))
      .reduce((sum, { value }) => sum + value, 0)

  const monthRow = months.find(({ month }) => month === monthKey)
  const previousRow = months.find(({ month }) => month === previousMonthKey)
  const dailyMonthUsage = sumDays(monthKey)
  /**
   * 本月只信“本月日数据 / 本月台账”。接口的 totalPq 可能按最近 31 天统计，
   * 月初会把上个月的电量算进本月，导致后续和上月重复累加。
   */
  const monthUsage =
    dailyMonthUsage > 0
      ? dailyMonthUsage
      : monthRow && monthRow.pq > 0
        ? monthRow.pq
        : 0

  // 上月优先用日数据求和：月台账在月初常常还没结算完。
  const previousDailyUsage = sumDays(previousMonthKey)
  const previousUsage =
    previousDailyUsage > 0
      ? previousDailyUsage
      : previousRow
        ? previousRow.pq
        : 0
  const previousCost = previousRow ? previousRow.cost : 0

  /**
   * 年度累计不能直接信接口的 yearPq：月初它还没并入上个月的整月电量。
   * 这里按“上月之前的月台账 + 上月日用电 + 本月日用电”重算，再和接口值取大，
   * 避免任一来源短暂缺数时把阶梯算小。
   */
  const settledMonths = months.filter(
    ({ month }) => month.startsWith(yearKey) && month < previousMonthKey
  )
  const settledUsage = settledMonths.reduce((sum, { pq }) => sum + pq, 0)
  const settledCost = settledMonths.reduce((sum, { cost }) => sum + cost, 0)
  const previousInYear = previousMonthKey.startsWith(yearKey)
  const currentCost = monthRow ? monthRow.cost : 0
  const computedYearUsage =
    settledUsage + (previousInYear ? previousUsage : 0) + monthUsage
  const computedYearCost =
    settledCost +
    (previousInYear ? previousCost : 0) +
    currentCost
  const apiYearUsage = asNumber(monthElecQuantity.dataInfo?.totalEleNum)
  const apiYearCost = asNumber(monthElecQuantity.dataInfo?.totalEleCost)
  const yearUsage =
    computedYearUsage > 0
      ? Math.max(computedYearUsage, apiYearUsage)
      : apiYearUsage
  const yearCost =
    computedYearCost > 0 ? Math.max(computedYearCost, apiYearCost) : apiYearCost

  // 最近一条早于今天的日数据：月初还没出当天数据时，也可能落在上个月。
  const latestDay = [...days].reverse().find(({ day }) => day < todayKey)

  const hasArrears = !!payload.arrearsOfFees
  // 后付费用户的 sumMoney 是应缴账单，余额要取 accountBalance
  const isPostPaid = Object.prototype.hasOwnProperty.call(
    eleBill,
    'accountBalance'
  )
  const balance =
    isPostPaid && !hasArrears ? eleBill.accountBalance : eleBill.sumMoney

  return {
    hasArrears,
    balance: asNumber(balance).toFixed(2),
    monthUsage,
    yesterdayUsage: latestDay ? latestDay.value : 0,
    latestLabel: latestLabelFor(latestDay ? latestDay.day : yesterdayKey, now),
    previousCost: previousCost.toFixed(2),
    previousUsage,
    yearUsage,
    yearCost: yearCost.toFixed(2),
    tierUsage: Math.round(yearUsage),
    days,
    months
  }
}

export function resolveTier(
  total: number,
  firstCap: number,
  secondCap: number
): Tier {
  return total > secondCap ? 3 : total > firstCap ? 2 : 1
}

/**
 * 当前阶梯以及在该阶梯里的进度。第三阶梯没有上限，按和第二阶梯相同的
 * 宽度（`2 * secondCap - firstCap`）来归一化。
 */
export function tierPosition(
  usage: number,
  firstCap: number,
  secondCap: number
): { tier: Tier; percent: number } {
  const tier = resolveTier(usage, firstCap, secondCap)
  const cap = [firstCap, secondCap, secondCap * 2 - firstCap][tier - 1]
  const percent = cap > 0 ? Math.min(usage / cap, 1) : 0
  return { tier, percent }
}

export const TIER_CAPTIONS: Record<Tier, string> = { 1: '一', 2: '二', 3: '三' }
