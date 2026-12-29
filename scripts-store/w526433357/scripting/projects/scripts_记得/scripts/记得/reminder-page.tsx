import {
  Button, Divider, HStack, Navigation, NavigationStack, Picker,
  ProgressView, ScrollView, Text, TextField, Toggle, VStack, Widget, ZStack, useRef, useState,
} from "scripting"
import { readout, reminderReadoutNotice } from './lib/inner-reminders'
import type { Readout } from './lib/inner-reminders'
import {creationOffsets} from './lib/advance'
import { Background, Card, InfoRow } from "./theme"
import {
  createReminderDraftRow, draftFromOffsets, validateReminderDraft,
} from "./lib/reminder-draft"
import type { ReminderDraftRow } from "./lib/reminder-draft"
import { synchronizeItem } from "./lib/sync-service"
import { withSyncLease } from './lib/sync-coordinator'
import { fmtLead, syncReminders } from "./lib/reminders"
import { reminderAlarmBase, sharedDateOf } from "./lib/sync-date"
import { loadDB, mutateDB, makeId } from "./lib/store"
import type { DB, Item } from "./lib/types"
import { userMessage, userMessages } from "./lib/ui-message"

export interface ReminderPageProps {
  actual?:Readout
  itemId: string
  onChanged: () => void
}

type SavedConfiguration = {
  offsets: number[]
  calendarBase: number | null
  reminderBase: number | null
}

function fingerprint(rows: ReminderDraftRow[], multi: boolean): string {
  // 隐藏的附加行也属于草稿；关闭开关不会将它们丢弃。
  return JSON.stringify({ multi, rows })
}

function configuration(item: Item, offsets: number[]): SavedConfiguration {
  const date = sharedDateOf(item, false)
  return {
    offsets: [...offsets],
    calendarBase: item.sync?.calendarEventId ? date.dueAt : null,
    reminderBase: item.sync?.reminderId ? reminderAlarmBase(date) : null,
  }
}

function fullDate(timestamp: number): string {
  const d = new Date(timestamp)
  if (!Number.isFinite(d.getTime())) return "日期超出可显示范围"
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function ReminderPage({ itemId, onChanged,actual }: ReminderPageProps) {
  const dismiss = Navigation.useDismiss()
  const [initial] = useState(() => {
    try {
      const db = loadDB()
      const item = db.items.find(it => it.id === itemId)
      if (!item || db.pendingDeletions?.some(p => p.id === itemId)) {
        return { rows: [] as ReminderDraftRow[], title: '提醒设置', error: '这条记录已不在列表中。', warning: '' }
      }
      try {
        const offsets = actual?.offsets ?? creationOffsets(item, db.settings, item.sync?.reminderId && !item.sync?.calendarEventId ? 'reminder' : 'calendar')
        return { rows: offsets.length ? draftFromOffsets(offsets) : [createReminderDraftRow('', 'minute')], title: item.title, error: '', warning: '' }
      } catch {
        return { rows: [createReminderDraftRow('', 'minute')], title: item.title, error: '', warning: '原提醒时间无法使用，请重新设置。' }
      }
    } catch (e) {
      return { rows: [] as ReminderDraftRow[], title: '提醒设置', error: userMessage(e, '暂时无法读取提醒设置，请稍后重试。'), warning: '' }
    }
  })
  const [rows, setRows] = useState(initial.rows)
  const [multi, setMulti] = useState(initial.rows.length > 1)
  const [baseline, setBaseline] = useState(() => fingerprint(initial.rows, initial.rows.length > 1))
  const [saved, setSaved] = useState<SavedConfiguration | null>(null)
  const [reading, setReading] = useState(actual)
  const knownReminderSummary = useRef(actual?.summary)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const operation = useRef(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const dirty = fingerprint(rows, multi) !== baseline

  function clearRowError(id: string) {
    setRowErrors(current => ({ ...current, [id]: '' }))
    setFeedback(undefined)
  }

  function changeRow(id: string, patch: Partial<Pick<ReminderDraftRow, "value" | "unit">>) {
    setRows(current => current.map(row => row.id === id ? { ...row, ...patch } : row))
    clearRowError(id)
  }

  function usePreset(minutes: number) {
    const preset = draftFromOffsets([minutes])[0]
    if (rows[0]) changeRow(rows[0].id, { value: preset.value, unit: preset.unit })
  }

  function changeMulti(value: boolean) {
    setMulti(value)
    setRowErrors({})
    setFeedback(undefined)
    if (!value) return
    setRows(current => {
      const next = [...current]
      if (next.length >= 3) return current
      const known = new Set<number>()
      for (const row of next) {
        const result = validateReminderDraft([row])
        if (result.ok) known.add(result.offsets[0])
      }
      for (const [minutes, unit] of [[1440, "day"], [60, "hour"]] as const) {
        if (next.length >= 3) break
        if (!known.has(minutes)) {
          next.push(createReminderDraftRow("1", unit))
          known.add(minutes)
        }
      }
      while (next.length < 3) next.push(createReminderDraftRow())
      return next
    })
  }

  async function cancel() {
    if (operation.current) return
    if (!dirty) { dismiss(); return }
    operation.current = true
    setConfirming(true)
    try {
      const discard = await Dialog.confirm({
        title: "放弃未保存的修改？",
        message: "本次草稿尚未保存。",
        cancelLabel: "继续编辑", confirmLabel: "放弃修改",
      })
      if (discard) dismiss()
    } catch (e) {
      setFeedback({ text: userMessage(e, '暂时无法关闭，请重试。'), error: true })
    } finally {
      operation.current = false
      setConfirming(false)
    }
  }

  async function save() {
    if (operation.current || initial.error || !dirty) return
    const valid = validateReminderDraft(multi ? rows : rows.slice(0, 1))
    if (!valid.ok) {
      setRowErrors(Object.fromEntries(valid.errors.map(e => [e.id, e.message])))
      setFeedback({ text: '请检查标出的提醒时间。', error: true })
      return
    }
    const { offsets } = valid
    operation.current = true
    setBusy(true)
    setRowErrors({})
    setFeedback(undefined)
    try {
      let db: DB
      try {
        const before = loadDB()
        const item = before.items.find(i => i.id === itemId)
        if (!item || before.pendingDeletions?.some(p => p.id === itemId)) {
          setFeedback({ text: '这条记录已不在列表中，提醒设置未保存。', error: true })
          return
        }
        const config = configuration(item, offsets)
        const invalidIds: string[] = []
        const activeRows = multi ? rows : rows.slice(0, 1)
        for (const row of activeRows) {
          const result = validateReminderDraft([row])
          if (result.ok && [config.calendarBase, config.reminderBase].some(base => base != null &&
            !Number.isFinite(new Date(base - result.offsets[0] * 60000).getTime()))) invalidIds.push(row.id)
        }
        if (invalidIds.length) {
          setRowErrors(Object.fromEntries(invalidIds.map(id => [id, '提醒时间太早，请缩短提前时间'])))
          setFeedback({ text: '请检查标出的提醒时间。', error: true })
          return
        }
        const hasTarget = !!(item.sync?.calendarEventId || item.sync?.reminderId)
        if (hasTarget && item.dueAt != null) {
          const current = await readout(item)
          setReading(current)
          // Also confirm when the system added alarms while the editor was open.
          const changed = knownReminderSummary.current !== current.summary
          const notice = reminderReadoutNotice(current.issues ?? [])
          if ((notice || changed) && !await Dialog.confirm({
            title: '替换系统提醒？',
            message: [notice, '保存后，日历或提醒事项里原有的提醒将被替换。'].filter(Boolean).join('\n'),
            confirmLabel: '替换', cancelLabel: '继续编辑',
          })) return
        }
        const token = makeId()
        db = await withSyncLease(async () => mutateDB(latest => {
          const target = latest.items.find(it => it.id === itemId)
          if (!target || latest.pendingDeletions?.some(p => p.id === itemId) || JSON.stringify(target) !== JSON.stringify(item))
            throw new Error('提醒设置期间记录已变化')
          delete target.advanceMinutes
          target.reminderOffsetsMinutes = [...offsets]
          target.leadMinutes = offsets[0]
          target.multiReminder = offsets.length > 1
          // A missing date is a saved preference, not a request to replace active alarms with none.
          if (hasTarget && target.dueAt != null) target.pendingReminderSync = {
            ...(target.sync?.calendarEventId ? { calendar: token } : {}),
            ...(target.sync?.reminderId ? { reminder: token } : {}),
          }
          else delete target.pendingReminderSync
        }))
      } catch (e) {
        setFeedback({ text: userMessage(e, '没能保存提醒设置，请重试。'), error: true })
        return
      }
      setBaseline(fingerprint(rows, multi))
      const item = db.items.find(it => it.id === itemId)!
      setSaved({ offsets, calendarBase: null, reminderBase: null })
      try { await syncReminders(db.items, db.settings) } catch { /* No new alarms are scheduled here. */ }
      if (item.dueAt == null) {
        setFeedback({ text: '提醒设置已保存。添加日期后可设置系统提醒。' })
      } else if (!item.sync?.calendarEventId && !item.sync?.reminderId) {
        setFeedback({ text: '提醒设置已保存。添加到日历或提醒事项后生效。' })
      } else {
        try {
          const errors = await synchronizeItem(itemId)
          const latest = loadDB().items.find(i => i.id === itemId)
          const current = latest && (latest.sync?.calendarEventId || latest.sync?.reminderId) ? await readout(latest) : undefined
          if (current) setReading(current)
          if (errors.length) setFeedback({ text: '提醒设置已保存，系统提醒暂未同步。\n' + userMessages(errors, '可在详情页重试同步。'), error: true })
          else if (!latest || !latest.sync?.calendarEventId && !latest.sync?.reminderId)
            setFeedback({ text: '提醒设置已保存。添加到日历或提醒事项后生效。' })
          else if (latest.dueAt == null) setFeedback({ text: '提醒设置已保存。添加日期后可设置系统提醒。' })
          else if (latest.pendingReminderSync?.calendar || latest.pendingReminderSync?.reminder ||
            JSON.stringify(latest.reminderOffsetsMinutes) !== JSON.stringify(offsets) ||
            !current?.offsets || current.offsets.length !== offsets.length || !offsets.every(n => current.offsets!.includes(n)) ||
            (item.sync?.calendarEventId && !latest.sync?.calendarEventId) || (item.sync?.reminderId && !latest.sync?.reminderId))
            setFeedback({ text: '提醒设置已保存，暂时无法确认系统提醒。可在详情页查看。', error: true })
          else {
            knownReminderSummary.current = current.summary
            setSaved(configuration(latest, offsets))
            setFeedback({ text: '已更新系统提醒时间。' })
          }
        } catch (e) {
          setFeedback({ text: '提醒设置已保存，暂时无法确认系统提醒。\n' + userMessage(e, '可在详情页重试同步。'), error: true })
        }
      }
      try { Widget.reloadAll() } catch {}
      try { onChanged() } catch {}
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  return <NavigationStack preferredColorScheme="light" environments={{colorScheme:"light"}} interactiveDismissDisabled={dirty || busy || confirming}>
    <ZStack preferredColorScheme="light" environments={{colorScheme:"light"}} foregroundStyle="#202127">
    <Background />
    <ScrollView
      navigationTitle="提醒设置"
      navigationBarTitleDisplayMode="large"
      toolbar={{
        cancellationAction: <Button title={dirty ? "取消" : "完成"}
          action={cancel} disabled={busy || confirming} />,
        confirmationAction: <Button title="保存" action={save}
          disabled={busy || confirming || !!initial.error || !dirty} />,
      }}
    >
      <VStack alignment="leading" spacing={20} padding={{ horizontal: 16, top: 12, bottom: 32 }} frame={{ maxWidth: Infinity, alignment: "leading" }}>
        <Card>
          <InfoRow icon="bell.badge" title={initial.title} subtitle={reading?.summary}/>
          {reading?.issues?.includes('different') ? <Text font="footnote" foregroundStyle="#656570">{reminderReadoutNotice(['different'])}</Text> : null}
        </Card>
        {initial.warning ? <Text font="footnote" foregroundStyle="systemRed">{initial.warning}</Text> : null}
        {initial.error ? <Card><Text foregroundStyle="systemRed">{initial.error}</Text></Card> : <VStack
          alignment="leading" spacing={16} disabled={busy || confirming}
        >
          <Card title="提醒方式"><Toggle title="多次提醒" value={multi} onChanged={changeMulti} /><Divider/><HStack spacing={6}>{[0,30,60,1440].map(n=><Button key={n} title={n===0?'准时':n===30?'30 分':n===60?'1 小时':'1 天'} buttonStyle="bordered" tint="systemBlue" action={() => usePreset(n)}/>)}</HStack></Card>
          {(multi ? rows : rows.slice(0, 1)).map((row, index) => <Card key={row.id}>
            <Text font="subheadline" foregroundStyle="#656570">
              {index === 0 ? "主提醒" : `附加提醒 ${index}`}
            </Text>
            <HStack spacing={8}>
              <Text>提前</Text>
              <TextField title="提前量" prompt="数值" value={row.value}
                onChanged={value => changeRow(row.id, { value })}
                keyboardType="decimalPad" autocorrectionDisabled
                frame={{ minWidth: 60, minHeight: 44 }} />
              <Picker title="单位" value={row.unit} pickerStyle="menu"
                onChanged={(unit: string | number) => {
                  if (unit === "day" || unit === "hour" || unit === "minute") changeRow(row.id, { unit })
                }}>
                <Text tag="day">天</Text>
                <Text tag="hour">小时</Text>
                <Text tag="minute">分钟</Text>
              </Picker>
            </HStack>
            {rowErrors[row.id] ? <Text font="footnote" foregroundStyle="systemRed">{rowErrors[row.id]}</Text> : null}
            {index > 0 ? <Button title="删除这次提醒" systemImage="minus.circle"
              role="destructive" frame={{ minHeight: 44 }}
              action={() => { setRows(current => current.filter(it => it.id !== row.id)); clearRowError(row.id) }} /> : null}
          </Card>)}
          {multi ? <Button title="添加提醒" systemImage="plus.circle"
            frame={{ minHeight: 44 }}
            action={() => setRows(current => [...current, createReminderDraftRow()])} /> : null}
          <Text font="footnote" foregroundStyle="#656570">
            填 0 表示准时提醒。
          </Text>
        </VStack>}
        {busy ? <HStack><ProgressView /><Text>正在保存…</Text></HStack> : null}
        {feedback ? <Card><Text font="subheadline" foregroundStyle={feedback.error ? 'systemRed' : 'label'}>{feedback.text}</Text></Card> : null}
        {saved ? <Card>
          <Text font="headline">已保存的提醒设置</Text>
          {saved.offsets.map((offset, index) => <VStack key={String(offset)} alignment="leading" spacing={4}>
            <Text>{index === 0 ? "主提醒" : `附加提醒 ${index}`} · {fmtLead(offset)}</Text>
            {saved.reminderBase != null ? <Text>提醒事项 · {fullDate(saved.reminderBase - offset * 60000)}</Text> : null}
            {saved.calendarBase != null ? <Text>日历 · {fullDate(saved.calendarBase - offset * 60000)}</Text> : null}
          </VStack>)}
        </Card> : null}
      </VStack>
    </ScrollView>
    </ZStack>
  </NavigationStack>
}

/** 供主界面事件调用；不在模块加载时运行，也不退出宿主脚本。 */
export async function presentReminderPage(props: ReminderPageProps): Promise<void> {
  await Navigation.present({
    element: <ReminderPage {...props} />,
    modalPresentationStyle: "pageSheet",
  })
}
