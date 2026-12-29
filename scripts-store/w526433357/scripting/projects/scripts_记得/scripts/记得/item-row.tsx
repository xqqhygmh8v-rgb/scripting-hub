import { Button, HStack, Image, Rectangle, RoundedRectangle, Text, VStack } from "scripting"
import { flags } from "./lib/home-context"
import type { Item } from "./lib/types"
import { fmtDue, kindIcon, kindLabel } from "./lib/reminders"

/** Pure presentation: previewing this row never reads storage or syncs system objects. */
export function ItemRow({ item, busy, issue, onOpen, onDelete, onComplete, picked, onAdd }: {
  picked?: boolean
  onAdd?: (target: "calendar" | "reminder") => Promise<void>
  item: Item
  busy: boolean
  issue: boolean
  onOpen: () => Promise<void>
  onDelete?: () => Promise<void>
  onComplete?: () => Promise<void>
}) {
  const hasAttachment = !!item.imagePath || !!item.attachments?.length
  const f = flags(item, issue)
  const badgeTone = f.check
    ? "#C86D14"
    : f.calendar
      ? "#1973D2"
      : f.reminder
        ? "#5856D6"
        : "#64748B"
  const iconTint = picked
    ? "#1973D2"
    : item.done
      ? "#8A96A8"
      : item.kind === "meeting"
        ? "#5856D6"
        : item.kind === "expense"
          ? "#1E8E5A"
          : "#1973D2"
  const due = item.dueAt != null ? fmtDue(item.dueAt, item.endAt, !!(item.allDay || item.dateOnly)) : null
  const subtitle = [due || kindLabel(item.kind), item.amount != null ? `¥${item.amount}` : ""].filter(Boolean).join(" · ")
  const canAddCalendar = !!(onAdd && !f.check && !busy && item.dueAt != null && !f.calendar)
  const canAddReminder = !!(onAdd && !f.check && !busy && !item.done && !f.reminder)

  return (
    <Button
      buttonStyle="plain"
      disabled={busy}
      action={onOpen}
      opacity={busy ? 0.55 : 1}
      listRowBackground={<Rectangle fill={{ color: picked ? "#E2EEFF" : "#FFFFFF", opacity: picked ? 0.96 : 0.88 }} />}
      listRowInsets={{ leading: 13, trailing: 13, top: 6, bottom: 6 }}
      leadingSwipeActions={
        canAddCalendar || canAddReminder
          ? {
              allowsFullSwipe: false,
              actions: [
                ...(canAddCalendar
                  ? [<Button key="cal" title="日历" systemImage="calendar.badge.plus" tint="systemBlue" action={() => onAdd!("calendar")} />]
                  : []),
                ...(canAddReminder
                  ? [<Button key="rem" title="提醒" systemImage="bell.badge" tint="systemIndigo" action={() => onAdd!("reminder")} />]
                  : []),
              ],
            }
          : undefined
      }
      trailingSwipeActions={
        onDelete || onComplete
          ? {
              allowsFullSwipe: false,
              actions: [
                ...(onDelete
                  ? [<Button key="del" title="删除" systemImage="trash" role="destructive" disabled={busy} action={onDelete} />]
                  : []),
                ...(onComplete
                  ? [
                      <Button
                        key="done"
                        title={item.done ? "恢复" : "完成"}
                        systemImage={item.done ? "arrow.uturn.backward" : "checkmark.circle"}
                        tint={item.done ? "systemBlue" : "systemGreen"}
                        disabled={busy}
                        action={onComplete}
                      />,
                    ]
                  : []),
              ],
            }
          : undefined
      }
      accessibilityLabel={[item.title, due, kindLabel(item.kind), f.label, item.done ? "已完成" : "", hasAttachment ? "含附件" : ""].filter(Boolean).join("，")}
    >
      <HStack spacing={10} frame={{ minHeight: 38, maxWidth: Infinity, alignment: "leading" }} contentShape="rect">
        <Image
          systemName={picked != null ? (picked ? "checkmark.circle.fill" : "circle") : item.done ? "checkmark" : kindIcon(item.kind)}
          font={14}
          foregroundStyle={iconTint}
          frame={{ width: 30, height: 30 }}
          background={<RoundedRectangle cornerRadius={9} fill={{ color: iconTint, opacity: 0.11 }} />}
        />
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
          <Text
            font={15.5}
            fontWeight={item.done ? "regular" : "medium"}
            lineLimit={2}
            foregroundStyle={item.done ? "#7A8699" : "#141D2B"}
          >
            {item.title}
          </Text>
          <HStack spacing={5}>
            <Text font="caption" lineLimit={1} foregroundStyle="#56667A">
              {subtitle}
            </Text>
            {hasAttachment ? <Image systemName="paperclip" font={10.5} foregroundStyle="#727E91" /> : null}
          </HStack>
        </VStack>
        <Text
          font={11.5}
          fontWeight="medium"
          lineLimit={1}
          layoutPriority={1}
          foregroundStyle={badgeTone}
          padding={{ horizontal: 7, vertical: 3 }}
          background={<RoundedRectangle cornerRadius={7} fill={{ color: badgeTone, opacity: 0.1 }} />}
        >
          {f.label}
        </Text>
      </HStack>
    </Button>
  )
}
