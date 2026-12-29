import {
  AppEvents, Button, Divider, HStack, Image, Navigation, ScrollView, Spacer,
  Text, TextField, VStack, Widget, ZStack, useEffect, useMemo, useState,
} from 'scripting'
import { readout } from './lib/inner-reminders'
import { flags } from './lib/home-context'
import { Background, Card, Fold, InfoRow } from './theme'
import { ReminderPage } from './reminder-page'
import { EditFields } from './edit-page'
import { commitDetailEdit, hasEdits, startEdit, type DetailDraft } from './lib/detail-edit'
import { loadDB, mutateDB, patchSyncRefs } from './lib/store'
import { outcomeErrors, refsAfterRemove, removeSynced, syncItem } from './lib/system'
import { retryItemContent, synchronizeItem } from './lib/sync-service'
import { syncReminders } from './lib/reminders'
import { deleteImmediately } from './lib/deletion-service'
import { markDone } from './lib/home-actions'
import { reparseItems } from './lib/reparse'
import { settingsForRecording } from './lib/recording-targets'
import { getStoredConflicts, moveStoredCalendar, resolveStoredConflict, withSyncLease } from './lib/sync-coordinator'
import { syncEqual, type SyncConflict } from './lib/bidirectional'
import { chooseConflictVersion, conflictValue, conflictLabel } from './lib/conflict-ui'
import { createTextDraft, draftIsDirty, refreshTextDraft, editTextDraft, commitTextDraft } from './lib/text-draft'
import { clearDateHint, isPendingDeletion, performTargetAction, targetActionBlock, targetActionFor, targetActionHint, targetRefKeys } from './lib/target-action'
import type { TargetAction } from './lib/target-action'
import type { DB } from './lib/types'
import { UserError, userMessage, userMessages } from './lib/ui-message'

function Field({ label, value }: { label: string; value?: string }) {
  if (!value?.trim()) return null
  return (
    <VStack alignment="leading" spacing={4} frame={{ maxWidth: Infinity, alignment: 'leading' }}>
      <Text font="caption" foregroundStyle="#656570">{label}</Text>
      <Text font="body">{value}</Text>
    </VStack>
  )
}

type Operation = 'sync' | 'conflict' | 'edit' | 'original' | 'recognize' | 'calendar' | 'reminder' | 'reminderTime' | 'content' | 'state' | 'delete'

export function Detail(props: { itemId: string; onChanged: () => void; initialSyncError?: string; waitForHomeSync?: Promise<void> }) {
  const dismiss = Navigation.useDismiss()
  const [initial] = useState(() => {
    try { return { db: loadDB(), error: '' } }
    catch (e) { return { db: undefined, error: userMessage(e, '暂时无法读取记录。') } }
  })
  const [db, setDB] = useState(initial.db)
  const current = db?.items.find(i => i.id === props.itemId)
  const [conflicts, setConflicts] = useState<SyncConflict[]>([])
  const [alarmText, setAlarmText] = useState('正在核对…')
  const [rawDraft] = useState(() => createTextDraft(current?.raw ?? ''))
  const [raw, setRaw] = useState(rawDraft.value)
  const [busy, setBusy] = useState(!!props.waitForHomeSync)
  const [gate] = useState(() => ({ busy: !!props.waitForHomeSync, pendingSync: false, mounted: true, version: 0,
    edit: current && startEdit(current) }))
  const [draft, setDraft] = useState(gate.edit?.draft)
  // Lifecycle listeners and rapid taps must see edits even before the next render.
  const dirty = () => hasEdits(gate.edit) || draftIsDirty(rawDraft)
  function patch(change: Partial<DetailDraft>) {
    const edit = gate.edit
    if (!edit || gate.busy) return
    if (change.due === '' && edit.item.sync?.calendarEventId) {
      notice('edit', clearDateHint)
      return
    }
    edit.draft = { ...edit.draft, ...change }
    setDraft(edit.draft)
    notice('edit', '')
  }
  const [notices, setNotices] = useState<Partial<Record<Operation, string>>>(() => ({
    sync: props.initialSyncError ? userMessage(props.initialSyncError, '系统同步暂未完成，可下拉重试。') : undefined,
  }))
  const [recognitionNote, setRecognitionNote] = useState('')

  function notice(op: Operation, text: string) {
    setNotices(previous => ({ ...previous, [op]: text || undefined }))
  }
  function operationError(op: Operation) {
    return notices[op] ? <Text font="footnote" foregroundStyle="systemRed">{notices[op]}</Text> : null
  }
  function refreshItem(latest = loadDB(), committed = false) {
    const item = latest.items.find(i => i.id === props.itemId)
    gate.edit = item && startEdit(item)
    notice('edit', '')
    setDraft(gate.edit?.draft)
    if (item) setRaw(committed ? commitTextDraft(rawDraft, item.raw ?? '') : refreshTextDraft(rawDraft, item.raw ?? ''))
    setDB(latest)
    return item
  }
  function refreshHome() {
    try { props.onChanged() } catch {}
    try { Widget.reloadAll() } catch {}
  }
  function requireActive(state: DB) {
    const item = state.items.find(i => i.id === props.itemId)
    if (!item) throw new UserError(targetActionHint('missing'))
    if (isPendingDeletion(state, item.id)) throw new UserError(targetActionHint('deleting'))
    return item
  }
  async function inspect(resetDraft = false) {
    const item = refreshItem(loadDB(), resetDraft)
    if (!item) { setConflicts([]); return [] }
    let remaining: SyncConflict[] | undefined
    let failed = false
    let failure: unknown
    try { remaining = await getStoredConflicts(item.id); setConflicts(remaining) }
    catch (e) { failed = true; failure = e }
    try { setAlarmText((await readout(item)).summary) }
    catch { setAlarmText('暂时无法核对提醒') }
    if (failed) throw failure
    return remaining ?? []
  }
  function releaseOperation() {
    gate.version++
    gate.busy = false
    setBusy(false)
    if (gate.pendingSync && gate.mounted) {
      gate.pendingSync = false
      void Promise.resolve().then(() => { if (gate.mounted) return synchronizeDetail() })
    }
  }
  async function runOperation(op: Operation, fallback: string, work: () => Promise<void>, refresh = false) {
    if (gate.busy) return
    if (op !== 'edit' && op !== 'original' && (hasEdits(gate.edit) || (op !== 'recognize' && draftIsDirty(rawDraft)))) {
      notice('edit', '请先保存修改。')
      return
    }
    gate.busy = true
    gate.version++
    setBusy(true)
    notice(op, '')
    try { await work() }
    catch (e) { notice(op, userMessage(e, fallback)) }
    finally {
      if (refresh && gate.mounted && !dirty()) {
        try { await inspect() } catch { /* Preserve the result of the requested operation. */ }
        refreshHome()
      }
      releaseOperation()
    }
  }
  async function synchronizeDetail() {
    if (gate.busy) { gate.pendingSync = true; return }
    await runOperation('sync', '系统同步暂未完成，可下拉重试。', async () => {
      const errors = await synchronizeItem(props.itemId)
      if (errors.length) notice('sync', userMessages(errors, '系统同步暂未完成，可下拉重试。'))
    }, true)
  }
  useEffect(() => {
    gate.mounted = true
    let cancelled = false
    const startup = async () => {
      if (props.waitForHomeSync) {
        try { await props.waitForHomeSync } catch {}
        if (cancelled) return
        releaseOperation()
      }
      if (gate.busy || dirty()) return
      const version = gate.version
      const valid = () => !cancelled && !gate.busy && gate.version === version
      try {
        if (!valid()) return
        const item = refreshItem()
        if (!item) return
        try {
          const result = await getStoredConflicts(item.id)
          if (valid()) setConflicts(result)
        } catch (e) {
          if (valid()) notice('sync', userMessage(e, '暂时无法核对系统同步，可下拉重试。'))
        }
        const summary = (await readout(item)).summary
        if (valid()) setAlarmText(summary)
      } catch { if (valid()) setAlarmText('暂时无法核对提醒') }
    }
    void startup()
    const onPhase = (phase: string) => { if (phase === 'active' && !dirty()) void synchronizeDetail() }
    AppEvents.scenePhase.addListener(onPhase)
    return () => { cancelled = true; gate.mounted = false; AppEvents.scenePhase.removeListener(onPhase) }
  }, [props.itemId])

  async function leaveDraft(reload = false) {
    if (gate.busy) return
    if (!dirty() && !reload) { dismiss(); return }
    await runOperation('original', '暂时无法完成，请重试。', async () => {
      if (dirty() && !await Dialog.confirm({ title: '放弃修改？', message: reload ? '将重新载入这条记录。' : '修改尚未保存。',
        confirmLabel: '放弃修改', cancelLabel: '继续编辑' })) return
      if (!reload) { dismiss(); return }
      await inspect(true)
    })
  }

  async function chooseContentVersion() {
    await runOperation('conflict', '暂时无法同步所选内容，请重试。', async () => {
      requireActive(loadDB())
      let remaining = await getStoredConflicts(props.itemId)
      for (let n = remaining.length; n && remaining.length; n--) {
        const conflict = remaining[0]
        const choice = await chooseConflictVersion(conflict)
        if (!choice) break
        requireActive(loadDB())
        const errors = await resolveStoredConflict(props.itemId, conflict, choice)
        if (errors.length) { notice('conflict', userMessages(errors)); break }
        remaining = await getStoredConflicts(props.itemId)
      }
    }, true)
  }

  async function prepareEditing() {
    requireActive(loadDB())
    let failed = false
    let message = ''
    try {
      const errors = await synchronizeItem(props.itemId)
      if (errors.length) { failed = true; message = userMessages(errors) }
    } catch (e) { failed = true; message = userMessage(e, '系统同步暂未完成。') }
    if ((await inspect()).length) throw new UserError('请先选择保留哪一版内容。')
    if (failed) await Dialog.alert({ title: '系统同步暂未完成', message: `${message}\n可以先编辑，稍后再同步。` })
    return requireActive(loadDB())
  }
  async function save() {
    const edit = gate.edit
    if (!edit || !dirty()) return
    await runOperation('edit', '暂时无法保存，请重试。', async () => {
      let committed = false
      let moveTo: string | undefined
      const fallback = '系统同步暂未完成，可下拉重试。'
      const notes: string[] = []
      try {
        // Establish missing baselines while the old values are still available for comparison.
        const { sync, syncBaselines } = edit.item
        if ((sync?.calendarEventId && syncBaselines?.calendar?.id !== sync.calendarEventId) ||
            (sync?.reminderId && syncBaselines?.reminder?.id !== sync.reminderId)) {
          await synchronizeItem(edit.item.id)
        }
        await withSyncLease(async () => {
          const before = requireActive(loadDB())
          if (before.sync?.calendarEventId || before.sync?.reminderId) {
            const remaining = await getStoredConflicts(before.id)
            setConflicts(remaining)
            if (remaining.length) throw new UserError(targetActionHint('conflict'))
          }
          const saved = mutateDB(db => { moveTo = commitDetailEdit(db, edit, rawDraft.value) })
          // The lease can fail on release after a successful commit. Acknowledge it first.
          committed = true
          refreshItem(saved, true)
        })
        const errors = moveTo ? await moveStoredCalendar(props.itemId, moveTo) : await synchronizeItem(props.itemId)
        if (errors.length) notes.push(userMessages(errors, fallback))
      } catch (e) {
        if (!committed) throw e
        notes.push(userMessage(e, fallback))
      }
      try {
        const latest = loadDB()
        await syncReminders(latest.items, latest.settings)
      } catch { notes.push(userMessage('旧提醒清理')) }
      notice('sync', notes.length ? `已保存。${notes.join('；')}` : '')
    }, true)
  }
  async function editReminders() {
    await runOperation('reminderTime', '暂时无法打开提醒设置，请重试。', async () => {
      const item = await prepareEditing()
      await Navigation.present({ element: <ReminderPage itemId={props.itemId} onChanged={refreshHome} actual={await readout(item)} />, modalPresentationStyle: 'pageSheet' })
    }, true)
  }

  async function reparse() {
    await runOperation('recognize', '暂时无法重新识别，请重试。', async () => {
      setRecognitionNote('')
      const before = loadDB()
      const item = requireActive(before)
      if (!syncEqual(item, gate.edit?.item)) throw new UserError('记录刚有更新，请核对后再识别。')
      const text = rawDraft.value.trim() === '（截图）' ? '' : rawDraft.value
      const image = item.attachments?.find(a => a.kind === 'image')
      const path = image?.localPath ?? image?.iCloudPath ?? item.imagePath
      let base64: string | undefined
      if (!text.trim() && path) {
        if (!FileManager.existsSync(path) && image?.iCloudPath) {
          try { await FileManager.downloadFileFromiCloud(image.iCloudPath) } catch {}
        }
        base64 = UIImage.fromFile(path)?.toJPEGBase64String(0.75) ?? undefined
      }
      const list = await reparseItems(item, text, before.settings, undefined, base64)
      const [first, ...rest] = list
      const errors: string[] = []
      await withSyncLease(async () => {
        const fresh = mutateDB(d => {
          const latest = requireActive(d)
          if (JSON.stringify(latest) !== JSON.stringify(item)) throw new UserError('记录刚有更新，请核对后再识别。')
          if (first.dueAt == null && latest.sync?.calendarEventId) throw new UserError(clearDateHint)
          Object.assign(latest, { title: first.title, kind: first.kind, dueAt: first.dueAt,
            dateOnly: first.dateOnly, allDay: first.allDay, endAt: first.endAt,
            place: first.place, amount: first.amount, note: first.note, raw: first.raw })
          latest.pendingContentSync = [...new Set([...(latest.pendingContentSync ?? []),
            ...(latest.sync?.calendarEventId ? ['calendar' as const] : []),
            ...(latest.sync?.reminderId ? ['reminder' as const] : [])])]
          d.items = [...rest, ...d.items]
        })
        refreshItem(fresh, true)
        if (rest.length) setRecognitionNote(`已拆成 ${list.length} 条`)
        for (const extra of rest) {
          try {
            if (isPendingDeletion(loadDB(), extra.id)) continue
            await syncItem(extra, settingsForRecording(extra, fresh.settings), errors,
              async refs => { patchSyncRefs(extra.id, extra.sync, refs) })
          } catch (e) { errors.push(userMessage(e, '部分系统事项未能添加。')) }
        }
      })
      errors.push(...await synchronizeItem(item.id))
      for (const extra of rest) errors.push(...await synchronizeItem(extra.id))
      const fresh = loadDB()
      try { await syncReminders(fresh.items, fresh.settings) } catch { errors.push('旧提醒清理') }
      if (errors.length) notice('recognize', userMessages(errors, '识别结果已保存，系统同步暂未完成。'))
    }, true)
  }

  async function toggleDone(expectedDone: boolean) {
    await runOperation('state', '暂时无法更新完成状态，请重试。', async () => {
      await withSyncLease(async () => {
        mutateDB(d => {
          const latest = requireActive(d)
          if (latest.done !== expectedDone) throw new UserError('完成状态已变化，请核对后再操作。')
          markDone(d, latest.id)
        })
      })
      await syncState()
    }, true)
  }
  async function syncState() {
    const errors = await synchronizeItem(props.itemId)
    const latest = loadDB()
    try { await syncReminders(latest.items, latest.settings) } catch { errors.push('旧提醒清理') }
    if (errors.length) notice('state', userMessages(errors, '完成状态尚未同步，请重试。'))
  }
  async function removeItem(expected: NonNullable<typeof current>) {
    await runOperation('delete', '暂时无法删除这条记录，请重试。', async () => {
      const confirmed = await Dialog.confirm({ title: '删除这条记录？',
        message: expected.sync?.calendarEventId || expected.sync?.reminderId ? '也会删除已同步的系统日程或提醒事项。' : '记录将移入回收站。',
        confirmLabel: '删除', cancelLabel: '取消' })
      if (!confirmed) return
      await deleteImmediately(expected)
      refreshHome()
      try {
        const latest = loadDB()
        await syncReminders(latest.items, latest.settings)
      } catch {
        await Dialog.alert({ title: '记录已删除', message: '请在系统中核对提醒。' })
      } finally { dismiss() }
    }, true)
  }
  async function previewOriginal(paths: (string | undefined)[]) {
    await runOperation('original', '暂时无法打开原文件，请重试。', async () => {
      for (const path of paths) {
        if (!path) continue
        try {
          if (!FileManager.existsSync(path)) await FileManager.downloadFileFromiCloud(path)
          if (!FileManager.isFileSync(path) || !FileManager.readAsDataSync(path).size) continue
        } catch { continue }
        await QuickLook.previewURLs([path], true)
        return
      }
      throw new UserError('暂时无法读取原文件，请重试。')
    })
  }
  async function retryContent() {
    await runOperation('content', '系统同步暂未完成，请重试。', async () => {
      const latest = requireActive(loadDB())
      const errors = await retryItemContent(latest)
      if (errors.length) notice('content', userMessages(errors))
    }, true)
  }
  async function toggleSyncTarget(intent: TargetAction) {
    const { target, action } = intent
    const name = target === 'calendar' ? '系统日历' : '系统提醒事项'
    const fallback = `暂时无法${action === 'add' ? '添加到' : '移出'}${name}，请重试。`
    await runOperation(target, fallback, async () => {
      if (action === 'remove' && !await Dialog.confirm({
        title: `从${name}移出？`,
        message: target === 'calendar' ? '系统日历中的日程会被删除，记得中的记录会保留。' : '系统中的提醒事项会被删除，记得中的记录会保留。',
        confirmLabel: '移出', cancelLabel: '取消',
      })) return
      await performTargetAction(intent, {
        withLease: withSyncLease, read: loadDB, readConflicts: getStoredConflicts,
        apply: async (confirmed, latest, state) => {
          const key = targetRefKeys[confirmed.target]
          if (confirmed.action === 'remove') {
            const out = await removeSynced({ [key]: confirmed.expectedId })
            const errors = outcomeErrors(out)
            if (errors.length || !out.ok.includes(target)) throw new UserError(userMessages(errors, fallback) || fallback)
            patchSyncRefs(latest.id, latest.sync, refsAfterRemove(latest.sync, out))
          } else {
            const errors: string[] = []
            await syncItem(latest, { ...state.settings, sync: { calendar: target === 'calendar', reminder: target === 'reminder', alarm: false } }, errors,
              async (refs, patch) => {
                const live = loadDB()
                const block = targetActionBlock(confirmed, live)
                if (block) throw new UserError(targetActionHint(block))
                if (patch?.target !== target || live.items.find(i => i.id === latest.id)?.sync?.[key] !== patch.previousId)
                  throw new UserError(targetActionHint('changed'))
                patchSyncRefs(latest.id, latest.sync, { ...latest.sync, [key]: refs[key] })
              })
            if (errors.length) throw new UserError(userMessages(errors, fallback))
          }
        },
      })
      if (action === 'add') {
        const errors = await synchronizeItem(intent.itemId)
        if (errors.length) notice(target, userMessages(errors, '已添加，系统同步暂未完成。'))
      }
    }, true)
  }

  const { imagePaths, ui, otherOriginals } = useMemo(() => {
    const files = current?.attachments ?? []
    const firstImage = files.find(a => a.kind === 'image')
    const imagePaths = [current?.imagePath, firstImage?.localPath, firstImage?.iCloudPath].filter((p): p is string => !!p)
    const ui = imagePaths.reduce<UIImage | null>((found, path) => {
      if (found) return found
      try { return UIImage.fromFile(path) } catch { return null }
    }, null)
    return { imagePaths, ui, otherOriginals: files.filter(a => a !== firstImage) }
  }, [current])

  if (!current || !db || !draft) {
    return <ZStack preferredColorScheme="light" environments={{colorScheme:'light'}} foregroundStyle="#202127"><Background /><ScrollView navigationTitle="详情" toolbar={{ topBarLeading: <Button title="返回" action={() => dismiss()} /> }}><VStack padding={20}><Card><Text foregroundStyle="systemRed">{initial.error || '找不到这条记录。'}</Text></Card></VStack></ScrollView></ZStack>
  }

  const deleting = isPendingDeletion(db, current.id)
  const unsaved = dirty()
  const locked = busy || deleting
  const unavailable = locked || unsaved

  function targetRow(target: TargetAction['target']) {
    const intent = targetActionFor(current!, target)
    const block = targetActionBlock(intent, db!, conflicts)
    const calendar = target === 'calendar'
    const linked = intent.action === 'remove'
    const added = calendar ? '已同步到日历' : '已同步到提醒事项'
    return <VStack alignment="leading" spacing={6}>
      <HStack spacing={12} frame={{ maxWidth: Infinity, minHeight: 36, alignment: 'leading' }}>
        <Image systemName={calendar ? 'calendar' : 'checklist'} foregroundStyle={calendar ? '#1973D2' : '#5856D6'} font={19} frame={{ width: 25 }} />
        <VStack alignment="leading" spacing={2}>
          <Text font="body" fontWeight="medium" foregroundStyle="#121A27">{calendar ? '系统日历' : '系统提醒事项'}</Text>
          <Text font="caption" foregroundStyle="#56667A">{block ? targetActionHint(block) : linked ? added : '未添加'}</Text>
        </VStack>
        <Spacer />
        <Button title={linked ? '移出' : '添加'} buttonStyle="bordered" tint={linked ? 'systemGray' : calendar ? 'systemBlue' : 'systemIndigo'} disabled={unavailable || !!block} action={() => toggleSyncTarget(intent)} />
      </HStack>
      {operationError(target)}
    </VStack>
  }

  return (
    <ZStack preferredColorScheme="light" environments={{colorScheme:'light'}} foregroundStyle="#202127">
      <Background />
      <ScrollView refreshable={synchronizeDetail} interactiveDismissDisabled={busy || unsaved} navigationTitle="详情" navigationBarTitleDisplayMode="inline" toolbar={{
        topBarLeading: <Button accessibilityLabel="返回" action={() => leaveDraft()} disabled={busy}><Image systemName="chevron.left" /></Button>,
        topBarTrailing: <Button title="保存" action={save} disabled={locked || !unsaved} />,
      }}>
        <VStack alignment="leading" spacing={20} padding={{ horizontal: 16, top: 12, bottom: 32 }} frame={{ maxWidth: Infinity, alignment: 'leading' }}>
          <Card disabled={locked}>
            <EditFields draft={draft} patch={patch} linked={!!current.sync?.calendarEventId}
              status={`${current.done ? '已完成' : '未完成'} · ${flags(current, !!notices.sync).label}`} />
            {deleting ? <Text font="footnote">{targetActionHint('deleting')}</Text> : null}
            {operationError('edit')}
            {unsaved && (notices.edit || conflicts.length > 0) ? <Button title="重新载入" action={() => leaveDraft(true)} /> : null}
          </Card>
          {notices.sync ? <Card>{operationError('sync')}<Button title="重新检查同步" action={synchronizeDetail} disabled={unavailable} /></Card> : null}

          {conflicts.length || notices.conflict ? <Card title="同步待确认">
            {conflicts.length ? <Text font="footnote" foregroundStyle="#56667A">这条内容与系统不一致，请选择保留哪一版。</Text> : null}
            {conflicts.map((conflict, index) => <VStack key={`${conflict.target}-${conflict.field}-${index}`} alignment="leading" spacing={14} padding={{vertical:10}} frame={{maxWidth:Infinity,alignment:'leading'}}>
              <Text font="subheadline" fontWeight="semibold">{conflictLabel(conflict)}</Text>
              <Field label="系统中的内容" value={conflictValue(conflict.remote)} />
              <Field label="记得中的内容" value={conflictValue(conflict.local)} />
            </VStack>)}
            {conflicts.length ? <Button title="选择保留哪一版…" action={chooseContentVersion} disabled={unavailable} /> : null}
            {operationError('conflict')}
          </Card> : null}

          {imagePaths.length || otherOriginals.length || notices.original ? <Card title={imagePaths.length ? '原图' : '原文件'}>
            {imagePaths.length ? <Button action={() => previewOriginal(imagePaths)} disabled={busy} buttonStyle="plain">
              <VStack spacing={8}>
                {ui ? <Image image={ui} resizable scaleToFit frame={{ maxHeight: 260 }} /> : <Image systemName="photo" font="largeTitle" />}
                <Text font="caption" foregroundStyle="#656570">{ui ? '点击全屏查看' : '点击加载并查看原图'}</Text>
              </VStack>
            </Button> : null}
            {otherOriginals.map(a => <Button key={a.id} title={`查看${a.kind === 'pdf' ? ' PDF' : '原文件'}：${a.name}`} action={() => previewOriginal([a.localPath, a.iCloudPath])} disabled={busy} />)}
            {operationError('original')}
          </Card> : null}

          {current.amount != null || current.ticket?.no || current.ticket?.seat || current.ticket?.gate ? <Card title="补充信息">
            <Field label="金额" value={current.amount != null ? '¥' + current.amount : undefined} />
            <Field label="车次 / 号" value={current.ticket?.no} />
            <Field label="座位" value={current.ticket?.seat} />
            <Field label="检票口" value={current.ticket?.gate} />
          </Card> : null}

          {current.raw ? <Card><Fold icon="doc.text" title="历史原文" subtitle="查看或重新识别">
            <VStack alignment="leading" spacing={4} frame={{maxWidth: Infinity, alignment: 'leading'}}><Text font="caption" foregroundStyle="#656570">原文</Text><TextField title="原文" prompt="补充或修改原文" value={raw} onChanged={value => {
              if (gate.busy) return
              setRaw(editTextDraft(rawDraft, value))
              notice('edit', '')
            }} axis="vertical" disabled={locked} /></VStack>
            {hasEdits(gate.edit) ? <Text font="footnote" foregroundStyle="#56667A">保存修改后可重新识别。</Text> : null}
            <Button title="重新识别原文" action={reparse} disabled={locked || hasEdits(gate.edit) || (!raw.trim() && !imagePaths.length)} />
            {recognitionNote ? <Text font="footnote" foregroundStyle="#56667A">{recognitionNote}</Text> : null}
            {operationError('recognize')}
          </Fold></Card> : null}

          <Card title="系统同步与提醒">
            {unsaved ? <Text font="footnote" foregroundStyle="#56667A">保存修改后可同步或管理这条记录。</Text> : null}
            {targetRow('calendar')}<Divider />
            {targetRow('reminder')}<Divider />
            <Button action={editReminders} disabled={unavailable}>
              <InfoRow icon="bell" title="提醒时间" subtitle={current.dueAt == null ? '未设置事项时间' : alarmText}><Image systemName="chevron.right" font={13} foregroundStyle="#65738A" /></InfoRow>
            </Button>
            {operationError('reminderTime')}
          </Card>

          <Card title="管理">
            {!!(current.pendingContentSync?.length || current.pendingCalendarMoveId || Object.keys(current.pendingReminderSync ?? {}).length) ? <VStack alignment="leading" spacing={8}>
              <Text font="footnote" foregroundStyle="systemRed">内容已保存，系统同步暂未完成。</Text>
              <Button title="重试同步" action={retryContent} disabled={unavailable} />
            </VStack> : null}
            {operationError('content')}
            <Button systemImage={current.done ? 'arrow.uturn.backward' : 'checkmark.circle'} foregroundStyle="systemBlue" title={current.done ? '恢复为未完成' : '标记完成'} action={() => toggleDone(current.done)} disabled={unavailable} />
            {current.pendingStateSync ? <VStack alignment="leading" spacing={6}>
              <Text font="footnote" foregroundStyle="#C86D14">完成状态尚未同步。</Text>
              <Button title="重新同步状态" action={() => runOperation('state', '完成状态尚未同步，请重试。', syncState, true)} disabled={unavailable} />
            </VStack> : null}
            {operationError('state')}
          </Card>
          <Card>
            <Button title="移入回收站" systemImage="trash" foregroundStyle="systemRed" role="destructive" action={() => removeItem(current)} disabled={unavailable} />
            {operationError('delete')}
          </Card>
        </VStack>
      </ScrollView>
    </ZStack>
  )
}
