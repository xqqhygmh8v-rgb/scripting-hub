import { Divider, HStack, Image, Link, RoundedRectangle, Script, Spacer, Text, VStack, Widget, type ColorStringHex } from "scripting"
import { loadDB } from "./lib/store"
import { fmtDue, kindIcon } from "./lib/reminders"
import { isWidgetOverdue, largeWidgetGroups, widgetDateLabel, widgetItems } from "./lib/widget-items"
import type { WidgetItem } from "./lib/widget-items"

/** Restrained semantic tint matching the main app: amber for overdue, indigo for reminders, brand blue for calendar/events. */
function itemTint(item: WidgetItem, overdue: boolean): ColorStringHex {
  if (overdue) return "#C86D14"
  if (item.sync?.reminderId && !item.sync?.calendarEventId) return "#5856D6"
  return "#1973D2"
}

function isSameDay(ts: number, ref: Date): boolean {
  const d = new Date(ts)
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate()
}

function todayHeaderLabel(now: Date): string {
  const wd = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][now.getDay()]
  return `${now.getMonth() + 1}月${now.getDate()}日 ${wd}`
}

function detailText(item: WidgetItem, nowMs: number): string {
  return widgetDateLabel(item, nowMs) ?? fmtDue(item.dueAt, item.endAt, !!(item.allDay || item.dateOnly))
}

function SmallRow({ item, nowMs }: { item: WidgetItem; nowMs: number }) {
  const overdue = isWidgetOverdue(item, nowMs)
  const tint = itemTint(item, overdue)
  const detail = detailText(item, nowMs)
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Text font={13} fontWeight="medium" foregroundStyle="#141D2B" lineLimit={1} frame={{ maxWidth: Infinity, alignment: "leading" }}>
        {item.title}
      </Text>
      <HStack spacing={5} alignment="center">
        <Image systemName={kindIcon(item.kind)} font={9.5} foregroundStyle={tint} frame={{ width: 15 }} />
        <Text font={10.5} foregroundStyle={overdue ? "#C86D14" : "#64748B"} lineLimit={1}>
          {overdue ? `已逾期 · ${detail}` : detail}
        </Text>
      </HStack>
    </VStack>
  )
}

function MediumRow({ item, nowMs }: { item: WidgetItem; nowMs: number }) {
  const overdue = isWidgetOverdue(item, nowMs)
  const tint = itemTint(item, overdue)
  const detail = detailText(item, nowMs)
  return (
    <HStack spacing={10} alignment="center" frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Image
        systemName={kindIcon(item.kind)}
        font={11.5}
        foregroundStyle={tint}
        frame={{ width: 24, height: 24 }}
        background={<RoundedRectangle cornerRadius={7} fill={{ color: tint, opacity: 0.1 }} />}
      />
      <Text font={13.5} fontWeight="medium" foregroundStyle="#141D2B" lineLimit={1} frame={{ maxWidth: Infinity, alignment: "leading" }}>
        {item.title}
      </Text>
      <Text
        font={11.5}
        fontWeight={overdue ? "semibold" : "regular"}
        lineLimit={1}
        layoutPriority={1}
        foregroundStyle={overdue ? "#C86D14" : "#64748B"}
      >
        {detail}
      </Text>
    </HStack>
  )
}

function LargeRow({ item, nowMs }: { item: WidgetItem; nowMs: number }) {
  const overdue = isWidgetOverdue(item, nowMs)
  const tint = itemTint(item, overdue)
  const detail = detailText(item, nowMs)
  const targetLabel = item.sync?.calendarEventId ? "日历" : item.sync?.reminderId ? "提醒" : ""
  const targetColor: ColorStringHex = item.sync?.calendarEventId ? "#1973D2" : "#5856D6"
  return (
    <HStack spacing={10} alignment="center" frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Image
        systemName={kindIcon(item.kind)}
        font={12}
        foregroundStyle={tint}
        frame={{ width: 26, height: 26 }}
        background={<RoundedRectangle cornerRadius={7.5} fill={{ color: tint, opacity: 0.1 }} />}
      />
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
        <Text font={14} fontWeight="medium" foregroundStyle="#141D2B" lineLimit={1} frame={{ maxWidth: Infinity, alignment: "leading" }}>
          {item.title}
        </Text>
        <Text font={11.5} foregroundStyle={overdue ? "#C86D14" : "#64748B"} lineLimit={1}>
          {[overdue ? "已逾期" : "", detail, item.place].filter(Boolean).join(" · ")}
        </Text>
      </VStack>
      {targetLabel ? (
        <Text font={11} fontWeight="medium" foregroundStyle={targetColor} lineLimit={1} layoutPriority={1}>
          {targetLabel}
        </Text>
      ) : null}
    </HStack>
  )
}

function Header({ count, todayCount, small, large, now }: { count: number; todayCount: number; small: boolean; large: boolean; now: Date }) {
  return (
    <HStack spacing={6} alignment="center">
      <Image systemName="note.text" font={small ? 13 : 14} foregroundStyle="#1973D2" />
      <Text font={small ? 14 : 15} fontWeight="semibold" foregroundStyle="#141D2B">
        {large ? todayHeaderLabel(now) : "记得"}
      </Text>
      <Text font={12} fontWeight="medium" foregroundStyle="#64748B">
        {large ? `· 待办 ${count}` : !small && todayCount > 0 ? `今日 ${todayCount} · 共 ${count}` : String(count)}
      </Text>
      <Spacer minLength={0} />
      {/* 使用系统日历标准 URL Scheme，所有 iPhone 用户无需额外安装第三方日历即可跳转。 */}
      <Link url="calshow://" accessibilityLabel="打开日历">
        <HStack spacing={3}>
          <Image systemName="calendar" font={13} foregroundStyle="#1973D2" />
          {!small ? <Text font={12} fontWeight="medium" foregroundStyle="#1973D2">日历</Text> : null}
        </HStack>
      </Link>
    </HStack>
  )
}

function WidgetView() {
  const now = new Date()
  const nowMs = now.getTime()
  const bg: { colors: ColorStringHex[]; startPoint: "topLeading"; endPoint: "bottomTrailing" } = {
    colors: ["#FFFFFF", "#F6F9FC"],
    startPoint: "topLeading",
    endPoint: "bottomTrailing",
  }

  let items: WidgetItem[]
  try {
    const db = loadDB()
    const deleting = new Set(db.pendingDeletions?.map(entry => entry.id))
    items = db.items.filter(item => !deleting.has(item.id))
  } catch {
    return (
      <VStack alignment="leading" padding={14} spacing={6} frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
        preferredColorScheme="light" widgetBackground={bg}>
        <Text font="headline" foregroundStyle="#141D2B">记得</Text>
        <Text font="caption" foregroundStyle="#64748B">暂时无法读取记录</Text>
        <Text font="caption2" foregroundStyle="#94A3B8">请打开「记得」查看</Text>
      </VStack>
    )
  }

  const pending = widgetItems(items, nowMs)
  const small = Widget.family === "systemSmall"
  const large = Widget.family === "systemLarge"
  const todayCount = pending.filter(i => i.dueAt != null && (isWidgetOverdue(i, nowMs) || isSameDay(i.dueAt, now))).length

  const emptyView = (
    <VStack alignment="leading" spacing={4} padding={{ top: 8 }} frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Text font={13.5} fontWeight="medium" foregroundStyle="#141D2B">
        {items.length ? "暂无近期日程或待办" : "还没有待办事项"}
      </Text>
      <Text font={11.5} foregroundStyle="#64748B">
        {items.length ? "打开「记得」查看全部记录" : "打开「记得」随手记一条"}
      </Text>
    </VStack>
  )

  if (small) {
    const list = pending.slice(0, 3)
    return (
      <VStack
        alignment="leading"
        spacing={9}
        padding={14}
        frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
        preferredColorScheme="light"
        widgetBackground={bg}
      >
        <Header count={pending.length} todayCount={todayCount} small large={false} now={now} />
        <Divider />
        {list.length ? (
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: Infinity, alignment: "leading" }}>
            {list.map(item => <SmallRow key={item.id} item={item} nowMs={nowMs} />)}
          </VStack>
        ) : emptyView}
        <Spacer minLength={0} />
      </VStack>
    )
  }

  if (large) {
    const { today: firstGroup, upcoming: secondGroup } = largeWidgetGroups(pending, now)
    const primaryList = firstGroup.length ? firstGroup : secondGroup
    const primaryTitle = firstGroup.length ? "今日安排" : "近期安排"
    const secondaryList = firstGroup.length ? secondGroup : []
    return (
      <VStack
        alignment="leading"
        spacing={10}
        padding={16}
        frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
        preferredColorScheme="light"
        widgetBackground={bg}
      >
        <Header count={pending.length} todayCount={todayCount} small={false} large now={now} />
        <Divider />
        {pending.length ? (
          <>
            <VStack alignment="leading" spacing={8.5} frame={{ maxWidth: Infinity, alignment: "leading" }}>
              <Text font={11.5} fontWeight="semibold" foregroundStyle="#64748B">
                {primaryTitle}
              </Text>
              {primaryList.map(item => <LargeRow key={item.id} item={item} nowMs={nowMs} />)}
            </VStack>
            {secondaryList.length ? (
              <>
                <Divider />
                <VStack alignment="leading" spacing={8.5} frame={{ maxWidth: Infinity, alignment: "leading" }}>
                  <Text font={11.5} fontWeight="semibold" foregroundStyle="#64748B">即将到来</Text>
                  {secondaryList.map(item => <LargeRow key={item.id} item={item} nowMs={nowMs} />)}
                </VStack>
              </>
            ) : null}
            <Spacer minLength={0} />
          </>
        ) : emptyView}
      </VStack>
    )
  }

  const list = pending.slice(0, 3)
  return (
    <VStack
      alignment="leading"
      spacing={10}
      padding={{ horizontal: 16, vertical: 14 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
      preferredColorScheme="light"
      widgetBackground={bg}
    >
      <Header count={pending.length} todayCount={todayCount} small={false} large={false} now={now} />
      <Divider />
      {list.length ? (
        <VStack alignment="leading" spacing={11} frame={{ maxWidth: Infinity, alignment: "leading" }}>
          {list.map(item => <MediumRow key={item.id} item={item} nowMs={nowMs} />)}
        </VStack>
      ) : emptyView}
      <Spacer minLength={0} />
    </VStack>
  )
}

// WidgetKit 决定实际刷新时机；定期申请刷新以重新计算当前时间边界。
try {
  Widget.present(<WidgetView />, { policy: "after", date: new Date(Date.now() + 5 * 60000) })
} finally {
  Script.exit()
}
