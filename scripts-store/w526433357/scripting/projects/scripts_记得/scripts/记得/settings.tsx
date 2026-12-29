import {
  Button, Divider, HStack, Image, Menu, Navigation, NavigationStack, ScrollView, SecureField,
  Spacer, Text, TextField, Toggle, VStack, ZStack, useEffect, useRef, useState,
} from "scripting"
import { loadDB, mutateDB } from "./lib/store"
import type { AIProviderConfig, AIProviderId, CalendarRule, Settings } from "./lib/types"
import { chatEndpoint, editProviderConfig, providerConfig, providerIds, providers, selectedProvider, updateProviderConfig } from './lib/providers'
import { calendarAdvanceOf, DEFAULT_CALENDAR_ADVANCE_MINUTES, MAX_ADVANCE_MINUTES, parseCalendarAdvance } from "./lib/advance"
import type { CalendarAdvanceSettings } from "./lib/advance"
import { calendarDisplayName, calendarForRule, presetCalendarRules, suggestedKeywordsForCalendar } from './lib/calendar-routing'
import { useCalendarOptions } from './calendar-options'
import { totalText, usageText } from "./lib/usage"
import { latestSnapshotTime, snapshot, stats } from './lib/snapshots'
import { UserError, userMessage } from './lib/ui-message'
import { Background, Card, Fold } from "./theme"

export interface SettingsPageProps { onSaved: (settings: Settings) => void }
type Feedback = { text: string; failed?: boolean }
type RuleDraft = CalendarRule & { rowId: number; keywordText?: string }
const presets = [0, 10, 15, 30, 60, 120, 1440]
const advanceLabel = (n: number) => n === 0 ? '准时' : n === 1440 ? '1 天' : n % 60 === 0 ? `${n / 60} 小时` : `${n} 分钟`
const automatic = '优先使用「个人」，其次使用系统默认日历。'

function storedRule({ rowId, keywordText, ...rule }: RuleDraft): CalendarRule {
  return keywordText == null ? rule : { ...rule, keywords: keywordText.split(/[,，、\n]/).map(k => k.trim()).filter(Boolean) }
}

function readSettings() {
  try {
    const db = loadDB()
    const { settings } = db
    const advance = calendarAdvanceOf(settings)
    return { storage: stats(db), draft: {
      smartRouting: settings.smartRouting !== false,
      calendarAdvanceEnabled: advance !== null,
      calendarAdvanceText: String(advance ?? DEFAULT_CALENDAR_ADVANCE_MINUTES),
      aiProvider: selectedProvider(settings),
      aiProviders: Object.fromEntries(providerIds.map(id => [id, providerConfig(settings, id)])) as Record<AIProviderId, Required<AIProviderConfig>>,
      defaultCalendarId: settings.defaultCalendarId || '',
      calendarRules: (settings.calendarRules ?? []).map((r, rowId): RuleDraft => ({ ...r, keywords: [...r.keywords], rowId })),
    } }
  } catch (e) {
    return { error: userMessage(e, '暂时无法读取设置，请重新打开。') }
  }
}

export function SettingsPage({ onSaved }: SettingsPageProps) {
  const dismiss = Navigation.useDismiss()
  const [initial] = useState(readSettings)
  if (!initial.draft) return <NavigationStack preferredColorScheme="light" environments={{colorScheme:'light'}}>
    <ZStack><Background />
      <ScrollView navigationTitle="设置" toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}>
        <VStack padding={16}><Card><Text foregroundStyle="systemRed">{initial.error}</Text></Card></VStack>
      </ScrollView>
    </ZStack>
  </NavigationStack>
  return <SettingsEditor initialDraft={initial.draft} storage={initial.storage} dismiss={dismiss} onSaved={onSaved} />
}

function SettingsEditor({ initialDraft, storage, dismiss, onSaved }: SettingsPageProps & {
  initialDraft: NonNullable<ReturnType<typeof readSettings>['draft']>; storage: string; dismiss: () => void
}) {
  const [draft, setDraft] = useState(initialDraft)
  const initialRules = initialDraft.calendarRules.map(storedRule)
  const rules = draft.calendarRules.map(storedRule)
  const rulesChanged = JSON.stringify(rules) !== JSON.stringify(initialRules)
  const defaultChanged = draft.defaultCalendarId !== initialDraft.defaultCalendarId
  const routingChanged = draft.smartRouting !== initialDraft.smartRouting
  const providerChanged = draft.aiProvider !== initialDraft.aiProvider
  const changedProviders = providerIds.filter(id => JSON.stringify(draft.aiProviders[id]) !== JSON.stringify(initialDraft.aiProviders[id]))
  const aiChanged = providerChanged || changedProviders.length > 0
  const provider = providers[draft.aiProvider]
  const config = draft.aiProviders[draft.aiProvider]

  function editProvider(id: AIProviderId, patch: AIProviderConfig) {
    setError('')
    setDraft(current => {
      const previous = current.aiProviders[id]
      if (id === 'custom' && patch.apiKey !== undefined && chatEndpoint(previous.api) !== chatEndpoint(config.api)) return current
      return { ...current, aiProviders: { ...current.aiProviders, [id]: editProviderConfig(previous, patch) } }
    })
  }
  const advanceChanged = draft.calendarAdvanceEnabled !== initialDraft.calendarAdvanceEnabled ||
    (draft.calendarAdvanceEnabled && draft.calendarAdvanceText !== initialDraft.calendarAdvanceText)
  const dirty = rulesChanged || defaultChanged || routingChanged || aiChanged || advanceChanged
  const [custom, setCustom] = useState(false)
  const [error, setError] = useState('')
  const { choices, loading, error: calendarError, refresh } = useCalendarOptions()
  const nextRuleId = useRef(initialDraft.calendarRules.length)
  const [backupFeedback, setBackupFeedback] = useState<Feedback>()
  const [lastBackup, setLastBackup] = useState<number | null>()
  const [usage] = useState(() => {
    try { return [usageText(), totalText()] }
    catch (e) { return [userMessage(e, '暂时无法读取用量')] }
  })
  const manuallyBackedUp = useRef(false)
  const confirming = useRef(false)
  const saving = useRef(false)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    let active = true
    latestSnapshotTime().then(time => {
      if (active && !manuallyBackedUp.current) setLastBackup(time)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  async function cancel() {
    if (confirming.current || saving.current) return
    if (!dirty) { dismiss(); return }
    confirming.current = true
    setClosing(true)
    try {
      if (await Dialog.confirm({ title: '放弃修改？', message: '设置尚未保存。', confirmLabel: '放弃修改', cancelLabel: '继续编辑' })) dismiss()
    } catch (e) { setError(userMessage(e, '暂时无法关闭，请重试。')) }
    finally { confirming.current = false; setClosing(false) }
  }

  function save() {
    if (confirming.current || saving.current || !dirty) return
    const calendarAdvanceMinutes = draft.calendarAdvanceEnabled ? parseCalendarAdvance(draft.calendarAdvanceText) : null
    if (advanceChanged && calendarAdvanceMinutes === undefined) {
      setError(`日历提醒请输入 0 至 ${MAX_ADVANCE_MINUTES} 的整数分钟。`)
      return
    }
    if ((providerChanged && draft.aiProvider === 'custom') || changedProviders.includes('custom')) {
      const customConfig = draft.aiProviders.custom
      if (!chatEndpoint(customConfig.api) || !customConfig.model.trim()) {
        setError('请填写有效的 HTTPS 接口地址和模型 ID。')
        return
      }
    }
    saving.current = true
    setError('')
    let saved: Settings
    try {
      saved = mutateDB(db => {
        // Only patch edited settings. Another entry point may have saved unrelated fields.
        const hasConflict = (changed: boolean, latest: unknown, initial: unknown, next: unknown) =>
          changed && JSON.stringify(latest) !== JSON.stringify(initial) && JSON.stringify(latest) !== JSON.stringify(next)
        if (hasConflict(defaultChanged, db.settings.defaultCalendarId || '', initialDraft.defaultCalendarId, draft.defaultCalendarId) ||
            hasConflict(rulesChanged, db.settings.calendarRules ?? [], initialRules, rules)) {
          throw new UserError('日历归类有更新，请重新打开设置后再修改。')
        }
        if (hasConflict(providerChanged, selectedProvider(db.settings), initialDraft.aiProvider, draft.aiProvider) ||
            changedProviders.some(id => hasConflict(true, providerConfig(db.settings, id), initialDraft.aiProviders[id], draft.aiProviders[id]))) {
          throw new UserError('AI 设置有更新，请重新打开后再修改。')
        }
        const next: CalendarAdvanceSettings = { ...db.settings }
        if (routingChanged) next.smartRouting = draft.smartRouting
        if (advanceChanged) next.calendarAdvanceMinutes = calendarAdvanceMinutes
        if (providerChanged) next.aiProvider = draft.aiProvider
        for (const id of changedProviders) updateProviderConfig(next, id, draft.aiProviders[id])
        if (defaultChanged) next.defaultCalendarId = draft.defaultCalendarId || undefined
        if (rulesChanged) next.calendarRules = rules
        db.settings = next
      }).settings
    } catch (e) {
      setError(userMessage(e, '没能保存设置，请重试。'))
      saving.current = false
      return
    }
    try { onSaved(saved) } finally { dismiss() }
  }

  function backup() {
    try {
      const now = new Date()
      if (!FileManager.isiCloudEnabled) throw new UserError('iCloud Drive 暂不可用，请检查系统设置。')
      if (!snapshot(loadDB(), true, FileManager, now)) {
        setBackupFeedback({ text: '这次未生成新备份，请稍后重试。', failed: true })
        return
      }
      manuallyBackedUp.current = true
      setLastBackup(+now)
      setBackupFeedback({ text: '记录已备份到 iCloud Drive。' })
    } catch (e) { setBackupFeedback({ text: userMessage(e, '没能备份记录，请重试。'), failed: true }) }
  }

  const selectable = choices.filter(c => !c.ambiguous)
  const chosen = choices.find(c => c.id === draft.defaultCalendarId)
  const defaultTitle = draft.defaultCalendarId ? chosen?.label ?? '已选日历' : '自动选择'
  const loadedChoices = choices.length > 0
  const [storageLine, localLine] = storage.split('\n')

  return <NavigationStack preferredColorScheme="light" environments={{ colorScheme: 'light' }} interactiveDismissDisabled={dirty || closing}>
    <ZStack preferredColorScheme="light" environments={{ colorScheme: 'light' }} foregroundStyle="#202127"><Background />
      <ScrollView navigationTitle="设置" navigationBarTitleDisplayMode="large" toolbar={{
        cancellationAction: <Button title={dirty ? '取消' : '完成'} action={cancel} disabled={closing} />,
        confirmationAction: <Button title="保存" action={save} disabled={!dirty || closing} />,
      }}>
        <VStack alignment="leading" spacing={21} padding={{ horizontal: 16, top: 12, bottom: 36 }} disabled={closing}>
          {error ? <Text foregroundStyle="systemRed" font="footnote">{error}</Text> : null}
          <Card title="智能录入">
            <Fold icon="sparkles" title="AI 服务" subtitle={config.apiKey.trim() ? provider.name : '未配置'}>
              <Menu label={<HStack spacing={6}><Text foregroundStyle="systemBlue">{provider.name}</Text><Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="systemBlue" /></HStack>}>
                {providerIds.map(id => <Button key={id} title={providers[id].name} action={() => {
                  setError(''); setDraft(current => ({ ...current, aiProvider: id }))
                }} />)}
              </Menu>
              {draft.aiProvider === 'custom' ? <TextField title="接口地址" prompt="https://example.com/v1" value={config.api}
                onChanged={api => editProvider('custom', { api })} autocorrectionDisabled textInputAutocapitalization="never" /> : null}
              <TextField key={`${draft.aiProvider}-model`} title="模型 ID" prompt={provider.model || '输入模型 ID'} value={config.model}
                onChanged={model => editProvider(draft.aiProvider, { model })} autocorrectionDisabled textInputAutocapitalization="never" />
              <SecureField key={`${draft.aiProvider}-key-${chatEndpoint(config.api)}`} title="API 密钥" prompt="输入 API 密钥" value={config.apiKey}
                onChanged={apiKey => editProvider(draft.aiProvider, { apiKey })} autocorrectionDisabled textInputAutocapitalization="never" />
              <Text font="caption" foregroundStyle="#656570">未配置时可直接输入文字记录；配置后支持智能识别、多条拆分及图片与 PDF 解析。</Text>
            </Fold>
            <Divider />
            <Toggle title="自动分配日历与提醒" value={draft.smartRouting} onChanged={v => setDraft(d => ({ ...d, smartRouting: v }))} />
            <Text font="caption" foregroundStyle="#656570">{draft.smartRouting ? '约定进日历，待办进提醒，笔记留在记得。' : '仅在你明确要求时添加到日历或提醒事项。'}</Text>
          </Card>
          <Card title="日历提醒">
            <Toggle title="新日程默认提醒" value={draft.calendarAdvanceEnabled} onChanged={value => { setError(''); setDraft(v => ({ ...v, calendarAdvanceEnabled: value })) }} />
            {draft.calendarAdvanceEnabled ? <><Divider /><HStack>
              <Image systemName="bell.badge" foregroundStyle="systemBlue" /><Text>提前时间</Text><Spacer />
              <Menu label={<HStack spacing={4}>
                <Text foregroundStyle="systemBlue">{custom || !presets.some(n => String(n) === draft.calendarAdvanceText) ? '自定义' : advanceLabel(Number(draft.calendarAdvanceText))}</Text>
                <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="systemBlue" />
              </HStack>}>
                {presets.map(n => <Button key={n} title={advanceLabel(n)} action={() => { setError(''); setCustom(false); setDraft(v => ({ ...v, calendarAdvanceText: String(n) })) }} />)}
                <Button title="自定义…" action={() => setCustom(true)} />
              </Menu>
            </HStack>
              {custom || !presets.some(n => String(n) === draft.calendarAdvanceText) ? <HStack>
                <TextField title="提前分钟" prompt="输入分钟数" value={draft.calendarAdvanceText}
                  onChanged={value => { setError(''); setDraft(v => ({ ...v, calendarAdvanceText: value })) }} keyboardType="numberPad" />
                <Text foregroundStyle="#586578">分钟</Text>
              </HStack> : null}
            </> : null}
            <Text font="caption" foregroundStyle="#656570">录入时指定的提醒时间优先。</Text>
          </Card>
          <Card title="日历归类">
            <Text font="footnote" foregroundStyle="#656570">先看你指定的日历，再看关键词规则，都没匹配到时使用默认日历。</Text>
            <Menu label={<HStack spacing={6}>
              <Text>默认日历</Text><Spacer />
              <Text foregroundStyle="systemBlue">{defaultTitle}</Text>
              <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="systemBlue" />
            </HStack>} disabled={!selectable.length && !draft.defaultCalendarId}>
              <Button title="自动选择" action={() => setDraft(v => ({ ...v, defaultCalendarId: '' }))} />
              {selectable.map(c => <Button key={c.id} title={c.label} action={() => setDraft(v => ({ ...v, defaultCalendarId: c.id }))} />)}
            </Menu>
            {!draft.defaultCalendarId ? <Text font="caption" foregroundStyle="#656570">{automatic}</Text> : loadedChoices && !chosen ?
              <Text font="caption" foregroundStyle="#656570">已选日历暂不可用，请重新选择。</Text> : null}
            <Divider />
            <HStack>
              <Text font="subheadline" fontWeight="medium">关键词规则</Text>
              <Spacer />
              {!draft.calendarRules.length && presetCalendarRules(selectable).length ? (
                <Button
                  title="填入常用规则"
                  buttonStyle="plain"
                  font="footnote"
                  foregroundStyle="systemBlue"
                  action={() => {
                    const presets = presetCalendarRules(selectable).map(rule => ({
                      ...rule,
                      rowId: nextRuleId.current++,
                      keywordText: rule.keywords.join('，'),
                    }))
                    if (presets.length) setDraft(v => ({ ...v, calendarRules: presets }))
                  }}
                />
              ) : null}
            </HStack>
            {draft.calendarRules.map(rule => {
              const target = calendarForRule(rule, choices)
              const title = target?.label ?? calendarDisplayName(rule.calendarTitle, '已选日历')
              return <VStack key={rule.rowId} alignment="leading" spacing={8}>
                <HStack>
                  <Menu label={<HStack spacing={5}>
                    <Text font="subheadline" foregroundStyle="systemBlue">{title}</Text>
                    <Image systemName="chevron.up.chevron.down" font={11} foregroundStyle="systemBlue" />
                  </HStack>} accessibilityLabel={`更换日历：${title}`} disabled={!selectable.length}>
                    {selectable.map(c => <Button key={c.id} title={c.label} action={() => setDraft(v => ({ ...v,
                      calendarRules: v.calendarRules.map(r => r.rowId === rule.rowId ? { ...r, calendarId: c.id, calendarTitle: c.title } : r),
                    }))} />)}
                  </Menu>
                  <Spacer />
                  <Button title="删除规则" buttonStyle="plain" tint="systemRed" role="destructive"
                    accessibilityLabel={`删除规则：${title}`} action={() => setDraft(v => ({ ...v,
                      calendarRules: v.calendarRules.filter(r => r.rowId !== rule.rowId),
                    }))} />
                </HStack>
                {loadedChoices && !target ? <Text font="caption" foregroundStyle="#656570">请重新选择日历。</Text> : null}
                <TextField title="关键词" prompt="例如：会议，项目" value={rule.keywordText ?? rule.keywords.join('，')}
                  onChanged={keywordText => setDraft(v => ({ ...v, calendarRules: v.calendarRules.map(r => r.rowId === rule.rowId ? { ...r, keywordText } : r) }))}
                  axis="vertical" lineLimit={{ min: 1, max: 4 }} />
                <Divider />
              </VStack>
            })}
            <HStack>
              <Menu label={<HStack spacing={5} foregroundStyle={selectable.length ? 'systemBlue' : '#656570'}>
                <Image systemName="plus" /><Text>添加关键词规则</Text>
              </HStack>} disabled={!selectable.length}>
                {selectable.map(c => <Button key={c.id} title={c.label} action={() => {
                  const rowId = nextRuleId.current++
                  const keywords = suggestedKeywordsForCalendar(c.title)
                  setDraft(v => ({ ...v, calendarRules: [...v.calendarRules, { rowId, calendarId: c.id, calendarTitle: c.title, keywords, keywordText: keywords.join('，') }] }))
                }} />)}
              </Menu>
              <Spacer />
              <Button buttonStyle="plain" disabled={loading} accessibilityLabel="刷新日历列表" action={refresh}>
                <Image systemName="arrow.clockwise" foregroundStyle={loading ? '#656570' : 'systemBlue'} frame={{ minWidth: 44, minHeight: 44 }} />
              </Button>
            </HStack>
            {loading ? <Text font="caption" foregroundStyle="#656570">正在读取日历…</Text> : null}
            {calendarError ? <Text font="footnote" foregroundStyle="#656570">{calendarError}</Text> : null}
          </Card>
          <Card title="存储与备份"><Fold icon="icloud" title="iCloud 记录备份" subtitle={lastBackup != null ? `最近备份：${new Date(lastBackup).toLocaleString()}` : storageLine}>
            <Text font="footnote" foregroundStyle="#656570">每天打开「记得」时自动备份记录到 iCloud Drive，附件单独保存。</Text>
            {localLine ? <Text font="caption" foregroundStyle="#656570">{localLine}</Text> : null}
            <Button title="立即备份" systemImage="arrow.up" buttonStyle="bordered" tint="systemBlue" action={backup} />
            {backupFeedback ? <Text font="footnote" foregroundStyle={backupFeedback.failed ? 'systemRed' : '#56667A'}>{backupFeedback.text}</Text> : null}
            <Text font="caption" foregroundStyle="#656570">在「记得」内恢复时，使用本机最近可用的副本。</Text>
          </Fold></Card>
          <Card><Fold icon="info.circle" title="状态详情">
            <Text font="footnote">{storageLine}</Text>
            {usage.map(line => <Text key={line} font="caption" foregroundStyle="#586578">{line}</Text>)}
          </Fold></Card>
        </VStack>
      </ScrollView>
    </ZStack>
  </NavigationStack>
}

export async function presentSettings(onSaved: SettingsPageProps["onSaved"]): Promise<void> {
  await Navigation.present({ element: <SettingsPage onSaved={onSaved} />, modalPresentationStyle: "pageSheet" })
}
