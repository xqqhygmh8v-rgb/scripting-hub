import { Button, DatePicker, Divider, HStack, Image, Picker, Spacer, Text, TextField, Toggle, VStack, useState } from 'scripting'
import { useCalendarOptions } from './calendar-options'
import type { DetailDraft } from './lib/detail-edit'
import { draftDueTimestamp, fmtDueText } from './lib/edit'
import { KIND_DEFINITIONS, isCurrentKind, kindIcon } from './lib/kinds'
import { dayStart, nextDay } from './lib/sync-date'

/** The detail page owns the draft and the operation gate, including during calendar reads. */
export function EditFields({ draft, patch, status, linked }: {
  draft: DetailDraft
  patch: (change: Partial<DetailDraft>) => void
  status: string
  linked: boolean
}) {
  const [now] = useState(() => Date.now())
  const { choices, loading, error, refresh } = useCalendarOptions()
  const calendars = choices.filter(c => !c.ambiguous || c.id === draft.calendarId)
  const start = draftDueTimestamp(draft, now)
  const end = draftDueTimestamp({ ...draft, due: draft.end }, draft.dateOnly ? nextDay(start) : start + 3600000)
  const components = draft.dateOnly ? ['date'] as const : ['date', 'hourAndMinute'] as const

  return <VStack alignment="leading" spacing={12} frame={{ maxWidth: Infinity, alignment: 'leading' }}>
    <HStack spacing={6}>
      <Image systemName={kindIcon(draft.kind ?? 'todo')} foregroundStyle="systemBlue" />
      <Picker title="类型" value={draft.kind ?? 'todo'} pickerStyle="menu" onChanged={(kind: string) => {
        if (isCurrentKind(kind) || kind === 'pickup') patch({ kind })
      }}>
        {draft.kind === 'pickup' ? <Text tag="pickup">取件</Text> : null}
        {KIND_DEFINITIONS.map(k => <Text key={k.id} tag={k.id}>{k.label}</Text>)}
      </Picker>
      <Spacer />
      <Text font="caption" foregroundStyle="#52647D">{status}</Text>
    </HStack>
    <TextField title="标题" prompt="输入标题" value={draft.title} axis="vertical" font="title2" fontWeight="bold"
      onChanged={title => patch({ title })} />
    <Divider />
    <Toggle title="指定日期与时间" value={!!draft.due}
      onChanged={value => patch(value ? { due: fmtDueText(start) } : { due: '', end: '', dateOnly: false })} />
    {draft.due ? <>
      <Toggle title="全天" value={!!draft.dateOnly} onChanged={dateOnly => patch({ dateOnly, end: '' })} />
      <DatePicker title={draft.dateOnly ? '开始日期' : '开始时间'} value={start} datePickerStyle="compact"
        displayedComponents={[...components]} onChanged={v => patch({ due: fmtDueText(draft.dateOnly ? dayStart(v) : v) })} />
      <Toggle title={draft.dateOnly ? '指定结束日期' : '指定结束时间'} value={!!draft.end}
        onChanged={value => patch({ end: value ? fmtDueText(end) : '' })} />
      {draft.end ? <DatePicker title={draft.dateOnly ? '结束日期' : '结束时间'} datePickerStyle="compact"
        value={draft.dateOnly ? dayStart(end - 1) : end} displayedComponents={[...components]}
        onChanged={v => patch({ end: fmtDueText(draft.dateOnly ? nextDay(v) : v) })} /> : null}
    </> : null}
    <HStack>
      <Text>目标日历</Text><Spacer />
      {loading && !choices.length ? <Text font="subheadline" foregroundStyle="#56667A">读取中…</Text> :
        <Picker title="目标日历" value={draft.calendarId ?? ''} pickerStyle="menu" onChanged={(value: string) => patch({ calendarId: value || undefined })}>
          <Text tag="">{linked ? '保留当前日历' : '自动归类'}</Text>
          {draft.calendarId && !calendars.some(c => c.id === draft.calendarId) ? <Text tag={draft.calendarId}>原日历（暂不可用）</Text> : null}
          {calendars.map(c => <Text key={c.id} tag={c.id}>{c.label}</Text>)}
        </Picker>}
    </HStack>
    {error ? <HStack>
      <Text font="footnote" foregroundStyle="#56667A">{error}</Text><Spacer />
      <Button title="刷新" action={refresh} disabled={loading} />
    </HStack> : null}
    <Divider />
    <HStack alignment="top" spacing={14}>
      <Text foregroundStyle="#52647D">地点</Text>
      <TextField title="地点" prompt="添加地点" value={draft.place} axis="vertical" lineLimit={{ min: 1, max: 3 }}
        onChanged={place => patch({ place })} frame={{ maxWidth: Infinity }} />
    </HStack>
    <HStack alignment="top" spacing={14}>
      <Text foregroundStyle="#52647D">备注</Text>
      <TextField title="备注" prompt="添加备注" value={draft.note} axis="vertical" lineLimit={{ min: 1, max: 8 }}
        onChanged={note => patch({ note })} frame={{ maxWidth: Infinity }} />
    </HStack>
  </VStack>
}
