import {
  AppEvents,
  Button,
  HStack,
  Picker,
  List,
  Image,
  ScrollView,
  Spacer,
  TextField,
  Rectangle,
  RoundedRectangle,
  ZStack,
  Navigation,
  NavigationStack,
  Script,
  Section,
  Text,
  VStack,
  Widget,
  useState,
  useEffect,
} from "scripting"
import { DELETE_UNDO_MS, stageDeletion, undoBatch, requestKey, markDone } from "./lib/home-actions"
import { deleteImmediately, finishBatch } from "./lib/deletion-service"
import { getStoredConflicts, withSyncLease } from "./lib/sync-coordinator"
import { performTargetAction, targetActionFor, targetActionBlock, targetActionHint } from "./lib/target-action"
import { UserError, userMessage, userMessages } from "./lib/ui-message"
import { buckets, contextItems, inLens, reviewLens, shouldScan, type Lens } from "./lib/home-context"
import { batchRequest, batchItems, batchBlock } from "./lib/batch-target"
import { correction } from "./lib/date-correction"
import { buildCommandContext, changed, mayManageRecords, resolveCommandTargets, type Command } from "./lib/natural"
import { sharedDateOf } from "./lib/sync-date"
import { updateItemContent, synchronizeItem } from "./lib/sync-service"
import { analyze, hasConfiguredAI } from "./lib/ai"
import { parseLocalText } from "./lib/local-parse"
import { prepareRecordedItems, recordPreparedItems } from "./lib/recording-service"
import {
  groupItems,
  loadDB,
  normalizeItem,
  mutateDB,
  refsWriter,
  patchSyncRefs,
  restoreDBBackup,
} from "./lib/store"
import { DEFAULT_SETTINGS, Item, Settings, type PendingDeletion } from "./lib/types"
import { fmtDue, kindLabel, syncReminders } from "./lib/reminders"
import { removeSynced, refsAfterRemove, outcomeErrors, syncItem } from "./lib/system"
import { saveAttachment, attachSharedFile } from "./lib/files"
import { fileNameOf, readPdfText } from "./lib/documents"
import { Detail } from "./detail"
import { snapshot } from "./lib/snapshots"
import { TrashPage } from "./trash"
import { SettingsPage } from "./settings"
import { ComposerBar, floatingSurface } from "./composer"
import { ItemRow } from "./item-row"
import { Background, InfoRow } from "./theme"
import { createHomeSyncPriority } from "./lib/home-sync-priority"
import { SyncLeaseBusy } from "./lib/sync-lease"

export default function App({ embedded = false }: { embedded?: boolean }) {
  const [initial] = useState(() => {
    try { return { db: loadDB(), error: "" } }
    catch { return { db: null, error: "请先重新打开「记得」，或恢复最近的本机备份。" } }
  })
  const [items, setItems] = useState<Item[]>(initial.db?.items ?? [])
  const [settings, setSettings] = useState<Settings>(initial.db?.settings ?? DEFAULT_SETTINGS)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [operationGate] = useState(() => ({
    busy: false,
    pendingSync: false,
    mounted: true,
    active: true,
    syncing: false,
    lastSync: 0,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  }))
  const [priority] = useState(createHomeSyncPriority)
  const [error, setError] = useState("")
  const [syncIssues, setSyncIssues] = useState<Record<string, string>>({})

  function setSyncError(message: string, id: string) {
    setSyncIssues(previous => {
      const next = { ...previous }
      if (message) next[id] = message
      else delete next[id]
      return next
    })
  }

  const dismiss = Navigation.useDismiss()
  const [query, setQuery] = useState("")
  const [showSearch, setShowSearch] = useState(false)
  const [attachment, setAttachment] = useState<{ image?: UIImage; path?: string; label: string } | null>(null)
  const [lastAdded, setLastAdded] = useState<string[]>([])
  const [deletions, setDeletions] = useState(initial.db?.pendingDeletions ?? [])
  const [deletionClock] = useState(() => ({ timer: undefined as ReturnType<typeof setTimeout> | undefined, version: 0 }))

  function refresh() {
    try {
      const fresh = loadDB()
      setItems(fresh.items)
      setDeletions(fresh.pendingDeletions ?? [])
      setSettings(fresh.settings)
      return fresh.items
    } catch (e) { setError(userMessage(e)) }
  }

  function pauseScan() {
    if (operationGate.syncing || operationGate.timer !== undefined) operationGate.pendingSync = true
    priority.invalidate()
    cancelScheduledSync()
  }
  function beginOperation() {
    operationGate.busy = true
    pauseScan()
    setBusy(true)
  }
  function releaseOperation() {
    operationGate.busy = false
    setBusy(false)
    if (operationGate.pendingSync) scheduleAutoSync()
  }

  async function synchronizeVisible() {
    if (initial.error || !operationGate.mounted || !operationGate.active) return
    cancelScheduledSync()
    if (operationGate.busy) { operationGate.pendingSync = true; return }
    if (operationGate.syncing) return
    operationGate.pendingSync = false
    operationGate.syncing = true
    const token = priority.token()
    const issues: Record<string, string> = Object.create(null)
    let allIssue = ""
    const valid = () => operationGate.mounted && operationGate.active && priority.accepts(token)
    try {
      const linked = loadDB().items.filter(shouldScan)
      let lastYield = Date.now()
      for (const item of linked) {
        if (Date.now() - lastYield >= 16) {
          await new Promise<void>(resume => setTimeout(resume, 0))
          lastYield = Date.now()
        }
        if (!valid()) break
        try {
          const result = await priority.unit(token, () => synchronizeItem(item.id))
          if (result?.value.length) issues[item.id] = userMessages(result.value)
        } catch (e) {
          if (e instanceof SyncLeaseBusy) { allIssue = userMessage(e); break }
          issues[item.id] = userMessage(e, "暂时无法同步，请稍后重试")
        }
      }
    } catch (e) { allIssue = userMessage(e) }
    finally {
      operationGate.syncing = false
      if (valid()) {
        operationGate.lastSync = Date.now()
        refresh()
        if (allIssue) setError(allIssue)
        else setSyncIssues(issues)
        try { Widget.reloadAll() } catch {}
      }
      if (operationGate.pendingSync) scheduleAutoSync()
    }
  }

  function cancelScheduledSync() {
    if (operationGate.timer !== undefined) clearTimeout(operationGate.timer)
    operationGate.timer = undefined
  }
  function scheduleAutoSync() {
    if (initial.error || !operationGate.mounted || !operationGate.active || operationGate.timer !== undefined) return
    if (operationGate.busy) { operationGate.pendingSync = true; return }
    if (operationGate.syncing || (!operationGate.pendingSync && Date.now() - operationGate.lastSync < 1000)) return
    operationGate.timer = setTimeout(() => { operationGate.timer = undefined; void synchronizeVisible() }, 1200)
  }

  useEffect(() => {
    operationGate.mounted = true
    operationGate.active = true
    scheduleAutoSync()
    const backup = setTimeout(() => {
      if (!initial.error && operationGate.active && operationGate.mounted) {
        try { snapshot(loadDB()) } catch {}
      }
    }, 4000)
    const onPhase = (phase: string) => {
      if (phase === "background") { operationGate.active = false; pauseScan(); operationGate.lastSync = 0 }
      if (phase === "active") { operationGate.active = true; scheduleAutoSync() }
    }
    AppEvents.scenePhase.addListener(onPhase)
    const stopTab = embedded ? Script.onHomeTabEvent(event => {
      if (event === "selected" || event === "reselected") scheduleAutoSync()
    }) : undefined
    return () => {
      clearTimeout(backup)
      operationGate.mounted = false
      pauseScan()
      AppEvents.scenePhase.removeListener(onPhase)
      stopTab?.()
    }
  }, [embedded])

  async function afterCommit() {
    refresh()
    const db = loadDB()
    try { await syncReminders(db.items, db.settings) } catch {}
    try { Widget.reloadAll() } catch {}
  }

  const [view, setView] = useState("records")
  const [found, setFound] = useState<{ ids: string[]; label: string } | null>(null)
  const [limit, setLimit] = useState(50)
  const [selectedLens, setLens] = useState<Lens>("全部")
  const [picks, pick] = useState<string[] | null>(null)
  const [receipt, showReceipt] = useState(true)

  function selectRow(id: string) {
    pick(v => (!v ? null : v.includes(id) ? v.filter(x => x !== id) : v.length < 10 ? [...v, id] : v))
  }

  async function direct(ids: string[], target: "calendar" | "reminder") {
    if (operationGate.busy || !ids.length) return
    beginOperation()
    setError("")
    try {
      await addTargets({ count: ids.length, day: undefined, latest: false, target }, ids, true)
    } catch (e) { setError(userMessage(e)) }
    finally { releaseOperation() }
  }

  function itemTime(item: Item) {
    const date = sharedDateOf(item, !!item.sync?.calendarEventId || item.endAt != null)
    return fmtDue(date.dueAt, date.endAt, date.allDay) || "无日期"
  }

  async function chooseOne(list: Item[]) {
    if (list.length <= 1) return list[0]
    if (list.length > 10) throw new UserError("符合条件的记录较多，请加上日期或更具体的名称")
    const index = await Dialog.actionSheet({
      title: "要操作哪一条？",
      actions: list.map(i => ({ label: [i.title, itemTime(i), i.place, i.done ? "已完成" : ""].filter(Boolean).join(" · ") })),
    })
    return index == null ? undefined : list[index]
  }

  async function removeTarget(item: Item, target: "calendar" | "reminder") {
    const intent = targetActionFor(item, target)
    const name = target === "calendar" ? "日历" : "提醒事项"
    if (intent.action !== "remove") throw new UserError(`这条记录还没有添加到系统${name}`)
    if (!await Dialog.confirm({ title: `从系统${name}移出？`, message: `将删除系统${name}中的「${item.title}」，保留记得里的记录。`, confirmLabel: "移出", cancelLabel: "取消" })) return
    try {
      await performTargetAction(intent, {
        withLease: withSyncLease, read: loadDB, readConflicts: getStoredConflicts,
        apply: async (_, latest) => {
          if (JSON.stringify(latest) !== JSON.stringify(item)) throw new UserError("这条记录刚有更新，请重新选择")
          const key = target === "calendar" ? "calendarEventId" : "reminderId"
          const out = await removeSynced({ [key]: intent.expectedId })
          const errors = outcomeErrors(out)
          if (errors.length || !out.ok.includes(target)) throw new UserError(userMessages(errors) || "暂时无法移出，请稍后重试")
          patchSyncRefs(item.id, item.sync, refsAfterRemove(item.sync, out))
        },
      })
      setDraft("")
      setSyncError("", item.id)
      await afterCommit()
    } finally { refresh() }
  }

  async function applyCommand(c: Command, text: string, image?: UIImage) {
    await priority.drain()
    if (c.op === "澄清") {
      setError("你想操作哪条记录？可以带上事项名称再试")
      return
    }
    if (image && c.op !== "附件") throw new UserError("请选择要追加图片的记录，或移除图片后再试")
    const db = loadDB()
    const active = db.items.filter(i => !db.pendingDeletions?.some(p => p.id === i.id))
    const shownIds = shown.map(i => i.id)
    const list = resolveCommandTargets(c, active, lastAdded, text, { shownIds, resultIds: found || search ? shownIds : [] })

    const display = () => {
      setQuery("")
      setShowSearch(false)
      setFound({ ids: list.map(i => i.id), label: text.slice(0, 32) })
      refresh()
    }
    if (c.op === "查询") {
      display()
      setDraft("")
      return
    }
    if (!list.length) throw new UserError("没找到对应记录，请加上事项名称或日期再试")
    if (c.op === "关联" && c.target && c.batch) {
      await addTargets({ target: c.target, count: list.length, day: undefined, latest: false }, list.map(i => i.id))
      return
    }
    const chosen = await chooseOne(list)
    if (!chosen) return
    if (c.op === "关联" && c.target) {
      await addTargets({ target: c.target, count: 1, day: undefined, latest: false }, [chosen.id])
      return
    }
    if (c.op === "移出" && c.target) return removeTarget(chosen, c.target)
    if (c.op === "提醒") {
      setFound({ ids: [chosen.id], label: "提醒设置" })
      setQuery("")
      setShowSearch(false)
      setDraft("")
      setError("打开这条记录，点「提醒时间」调整提醒")
      refresh()
      return
    }
    let i = chosen
    if (c.op === "修改" && (i.sync?.calendarEventId || i.sync?.reminderId)) {
      const errors = await synchronizeItem(i.id)
      refresh()
      if (errors.length) throw new UserError(userMessages(errors))
      const latest = loadDB().items.find(v => v.id === i.id)
      if (!latest || latest.title !== i.title || latest.dueAt !== i.dueAt || latest.endAt !== i.endAt || latest.place !== i.place) {
        throw new UserError("这条记录刚有更新，请核对后再试")
      }
      i = latest
    }

    const patch = c.op === "修改" ? changed(c, i) : {}
    if (c.op === "附件" && !image) throw new UserError("请先选择或粘贴图片")
    if (c.op === "完成" && i.done) throw new UserError("这条记录已经完成了")
    if (c.correction && patch.dueAt === i.dueAt) {
      display()
      setError("这条记录已经是目标日期了")
      return
    }

    const before = [i.title, itemTime(i), i.place].filter(Boolean).join(" · ")
    const next = { ...i, ...patch }
    const after = c.op === "修改" ? [itemTime(next), next.place].filter(Boolean).join(" · ") : ""
    const linked = [i.sync?.calendarEventId && "日历日程", i.sync?.reminderId && "提醒事项", i.sync?.alarmId && "闹钟"].filter(Boolean)
    const impact = c.op === "删除" && linked.length ? `\n同时移除系统中的${linked.join("、")}。` : ""

    if (
      !(await Dialog.confirm({
        title: c.op === "附件" ? "追加这张图片？" : c.op === "删除" ? "删除这条记录？" : c.op === "完成" ? "标记为已完成？" : "确认修改？",
        message: before + (after ? "\n改为：" + after : "") + impact,
        confirmLabel: c.op === "删除" ? "删除" : "确认",
        cancelLabel: "取消",
      }))
    ) return

    const data = image?.toJPEGData(0.85)
    if (image && !data) throw Error("图片暂时无法读取，请重新选择")

    await withSyncLease(async () => mutateDB(d => {
      const now = d.items.find(v => v.id === i.id)
      if (!now || JSON.stringify(now) !== JSON.stringify(i) || d.pendingDeletions?.some(p => p.id === i.id)) {
        throw Error("这条记录刚有更新，请重试")
      }
      if (c.op === "完成") markDone(d, i.id)
      else if (c.op === "删除") stageDeletion(d, i.id)
      else if (c.op === "修改") {
        Object.assign(now, patch)
        now.pendingContentSync = [
          ...new Set([
            ...(now.pendingContentSync ?? []),
            ...(now.sync?.calendarEventId ? ["calendar" as const] : []),
            ...(now.sync?.reminderId ? ["reminder" as const] : []),
          ]),
        ]
      } else if (c.op === "附件" && data) {
        now.attachments = [...(now.attachments ?? []), saveAttachment(i.id, "补充-" + Date.now() + ".jpg", data)]
      } else throw new UserError("请说明要操作的记录和具体改动")
    }))

    setDraft("")
    setAttachment(null)
    setQuery("")
    setShowSearch(false)
    setFound(c.op === "删除" ? null : { ids: [i.id], label: "刚刚" + (c.op === "附件" ? "追加图片" : c.op) })
    setView("records")
    refresh()
    try {
      const errors = c.op === "修改" ? await updateItemContent(i) : c.op === "完成" ? await synchronizeItem(i.id) : []
      await afterCommit()
      if (errors.length) setError("已保存。" + userMessages(errors))
    } catch (e) {
      setError("已保存。" + userMessage(e, "系统同步暂未完成，请稍后重试"))
    } finally {
      refresh()
    }
  }

  async function addTargets(req: NonNullable<ReturnType<typeof batchRequest>>, ids?: string[], manual = false) {
    await priority.drain()
    const target = req.target
    const name = target === "calendar" ? "日历" : "提醒事项"
    const fresh = loadDB()
    const active = fresh.items.filter(i => !fresh.pendingDeletions?.some(p => p.id === i.id))
    const source = req.day !== undefined || req.latest ? active.slice().sort((a, b) => b.createdAt - a.createdAt) : shown
    let chosen = ids ? contextItems(active, ids) : batchItems(req, source, lastAdded)
    if (!ids && req.latest && req.count === 1 && chosen.length > 1) {
      const picked = await chooseOne(chosen)
      if (!picked) return
      chosen = [picked]
    }
    const pending = chosen.filter(i => !batchBlock(i, target))
    const summary = chosen.map(i => `${itemTime(i)} · ${i.title}（${batchBlock(i, target) || "将添加"}）`).join("\n")
    if (!pending.length) {
      await Dialog.alert({ title: `没有可添加到${name}的记录`, message: summary })
      return
    }
    if (
      !(await Dialog.confirm({
        title: `将 ${pending.length} 条记录加入系统${name}？`,
        message: summary,
        confirmLabel: "确认添加",
        cancelLabel: "取消",
      }))
    ) return

    const notes: string[] = []
    let done = 0
    for (const old of pending) {
      try {
        const warnings: string[] = []
        await performTargetAction(targetActionFor(old, target), {
          withLease: withSyncLease, read: loadDB, readConflicts: getStoredConflicts,
          apply: async (intent, i, db) => {
            if (intent.action !== "add" || JSON.stringify(i) !== JSON.stringify(old)) throw new UserError("记录刚有更新，请重新选择")
            const save = refsWriter(i)
            await syncItem(i, { ...db.settings, sync: { calendar: target === "calendar", reminder: target === "reminder", alarm: false } }, warnings, async refs => {
              const blocked = targetActionBlock(intent, loadDB())
              if (blocked) throw new UserError(targetActionHint(blocked))
              await save(refs)
            })
            const saved = loadDB().items.find(v => v.id === i.id)
            if (!saved?.sync?.[target === "calendar" ? "calendarEventId" : "reminderId"]) {
              throw new UserError(userMessages(warnings, "暂时无法添加，请稍后重试") || "暂时无法添加，请稍后重试")
            }
          },
        })
        done++
        warnings.push(...await synchronizeItem(old.id))
        if (warnings.length) notes.push(old.title + "：" + userMessages(warnings))
      } catch (e) {
        notes.push(old.title + "：" + userMessage(e))
      }
    }
    if (!manual && done) setDraft("")
    pick(null)
    showReceipt(false)
    setQuery("")
    setShowSearch(false)
    if (!manual) setFound({ ids: chosen.map(i => i.id), label: done ? `已添加 ${done} 条到${name}` : `暂未添加到${name}` })
    refresh()
    try { Widget.reloadAll() } catch {}
    if (notes.length || chosen.length > 1) {
      const skipped = chosen.length - pending.length
      await Dialog.alert({
        title: done ? `已添加 ${done} 条到${name}` : `暂未添加到${name}`,
        message: [skipped ? `跳过 ${skipped} 条` : "", ...notes].filter(Boolean).join("\n") || "已同步完成。",
      })
    }
  }

  async function submit(image?: UIImage) {
    if (busy || operationGate.busy) return
    const text = draft.trim()
    if (!text && !image) return
    beginOperation()
    setError("")
    try {
      const b64 = image?.toJPEGBase64String(0.75) ?? undefined
      if (image && !b64) throw new UserError("图片读取失败，请重新选择")
      const batch = image ? undefined : batchRequest(text)
      if (batch) { await addTargets(batch); return }
      const local = image ? undefined : correction(text)
      if (local) { await applyCommand(local, text); return }

      const ctx = buildCommandContext(visibleItems, shown.map(i => i.id), lastAdded)
      let command: Command | undefined
      let parsed
      if (!hasConfiguredAI(settings)) {
        if (image) throw new UserError("识别图片需要先在设置中配置 AI 服务")
        if (mayManageRecords(text)) throw new UserError("请直接在列表中左滑或打开详情操作这条记录")
        parsed = parseLocalText(text, settings)
      } else {
        parsed = await analyze(
          { text, imageBase64: b64, context: ctx.text, command: c => { command = c } },
          settings,
        )
      }
      if (command) {
        await applyCommand(command, text, image)
        return
      }
      if (parsed.length === 0) {
        setError("没识别出可记录的内容，换个说法试试")
        return
      }

      await priority.drain()
      const added = prepareRecordedItems(parsed, text || "（截图）", image)
      const result = await recordPreparedItems(added, committed => {
        setFound(null)
        setQuery("")
        setShowSearch(false)
        setView("records")
        setLimit(50)
        setLens("全部")
        showReceipt(true)
        setLastAdded(committed.map(i => i.id))
        setDraft("")
        setAttachment(null)
        refresh()
      })
      refresh()
      if (result.warnings.length) setError("已记录。" + result.warnings.join("；"))
    } catch (e: any) {
      setError(userMessage(e))
    } finally {
      releaseOperation()
    }
  }

  async function pickImage() {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      const imgs = await Photos.pickPhotos(1)
      if (imgs?.length) { setError(""); setAttachment({ image: imgs[0], label: "已添加图片" }) }
    } catch (e: any) {
      setError(userMessage(e))
    } finally { releaseOperation() }
  }

  async function pickPdf() {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      const files = await DocumentPicker.pickFiles({ types: ["com.adobe.pdf", "public.image"] })
      if (files?.length) {
        setError("")
        const path = files[0]
        const label = fileNameOf(path)
        if (/\.pdf$/i.test(label)) setAttachment({ path, label })
        else {
          const image = UIImage.fromFile(path)
          if (!image) throw Error("无法读取图片，请先下载文件")
          setAttachment({ image, label })
        }
      }
    } catch (e) { setError(userMessage(e, "暂时无法读取文件，请重新选择")) }
    finally { releaseOperation() }
  }

  async function submitPdf(path: string) {
    if (busy || operationGate.busy) return
    beginOperation()
    setError("")
    try {
      if (!hasConfiguredAI(settings)) throw new UserError("识别 PDF 需要先在设置中配置 AI 服务")
      await priority.drain()
      const pdf = await readPdfText(path)
      if (!pdf.ok) {
        setError(pdf.reason === "locked" ? "请先解锁这份 PDF" : pdf.reason === "no-text" ? "没读到足够的文字，可以截屏后从相册添加" : "暂时无法读取 PDF，请重新选择")
        return
      }
      const text = pdf.text
      const combined = [draft.trim(), text].filter(Boolean).join("\n\n")
      const parsed = await analyze({ text: combined, sourceText: draft.trim() }, settings)
      if (parsed.length === 0) {
        setError("没识别出可记录的内容")
        return
      }
      let data: Data | null = null
      try { data = FileManager.readAsDataSync(path) } catch { throw new UserError("暂时无法读取 PDF，请重新选择") }
      if (!data) throw new UserError("暂时无法读取 PDF，请重新选择")

      const added = parsed.map(p => normalizeItem(p))
      attachSharedFile(added, fileNameOf(path), data)
      const result = await recordPreparedItems(added, committed => {
        setFound(null)
        setQuery("")
        setShowSearch(false)
        setView("records")
        setLimit(50)
        setLens("全部")
        showReceipt(true)
        setLastAdded(committed.map(i => i.id))
        setDraft("")
        setAttachment(null)
        refresh()
      })
      refresh()
      if (result.warnings.length) setError("已记录。" + result.warnings.join("；"))
    } catch (e: any) {
      setError(userMessage(e))
    } finally {
      releaseOperation()
    }
  }

  async function undoLast() {
    if (busy || operationGate.busy || lastAdded.length === 0) return
    beginOperation()
    setError("")
    try {
      await priority.drain()
      const retained: string[] = []
      const errors: string[] = []
      for (const item of recent) {
        try { await deleteImmediately(item) }
        catch (e) {
          retained.push(item.id)
          errors.push(`「${item.title}」${userMessage(e, "暂时无法撤销，请稍后重试")}`)
        }
      }
      setLastAdded(retained)
      await afterCommit()
      if (errors.length) await Dialog.alert({ title: "部分记录暂未撤销", message: errors.join("\n") })
    } catch (e) {
      await Dialog.alert({ title: "撤销未完成", message: userMessage(e) })
    } finally {
      releaseOperation()
    }
  }

  function stopDeletionClock() {
    deletionClock.version++
    if (deletionClock.timer !== undefined) clearTimeout(deletionClock.timer)
    deletionClock.timer = undefined
  }

  async function resolveDeletion(batch: PendingDeletion[], undo: boolean) {
    if (!operationGate.mounted || operationGate.busy || !batch.length) return
    stopDeletionClock()
    beginOperation()
    setError("")
    try {
      await priority.drain()
      if (undo) {
        await withSyncLease(async () => { mutateDB(d => undoBatch(d, batch)) })
      } else {
        const failed = await finishBatch(batch)
        if (failed) setError(`${failed} 条记录未能删除，请在详情中核对系统同步。`)
      }
      await afterCommit()
    } catch (e) { setError(userMessage(e, undo ? "撤回未完成，请重试" : "删除未完成，请重试或撤回")) }
    finally { refresh(); releaseOperation() }
  }

  async function deleteFromHome(item: Item) {
    if (busy || operationGate.busy) return
    beginOperation()
    setError("")
    try {
      await priority.drain()
      await withSyncLease(async () => {
        mutateDB(d => {
          const live = d.items.find(i => i.id === item.id)
          if (!live || JSON.stringify(live) !== JSON.stringify(item)) throw new UserError("这条记录刚有更新，请重新选择")
          stageDeletion(d, item.id)
        })
      })
      try { Widget.reloadAll() } catch {}
    } catch (e) { setError(userMessage(e, "暂时无法删除，请稍后重试")) }
    finally { refresh(); releaseOperation() }
  }

  async function completeFromHome(id: string) {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      await priority.drain()
      const shownItem = items.find(i => i.id === id)
      await withSyncLease(async () => {
        mutateDB(d => {
          const live = d.items.find(i => i.id === id)
          if (!live || live.done !== shownItem?.done) throw new UserError("状态刚有更新，请刷新后再试")
          markDone(d, id)
        })
      })
      refresh()
      const errors = await synchronizeItem(id)
      setSyncError(userMessages(errors), id)
      await afterCommit()
    } catch (e) { setError(userMessage(e, "请刷新后查看最新状态")) }
    finally { refresh(); releaseOperation() }
  }

  // One visible batch gets one undo window. Ordinary refreshes do not extend it.
  const deletionBatchKey = JSON.stringify(deletions.map(requestKey))
  useEffect(() => {
    if (!deletions.length) return
    const version = ++deletionClock.version
    const fire = () => {
      if (version !== deletionClock.version || !operationGate.mounted) return
      if (operationGate.busy || !operationGate.active) {
        deletionClock.timer = setTimeout(fire, 1000)
        return
      }
      void resolveDeletion(deletions, false)
    }
    deletionClock.timer = setTimeout(fire, DELETE_UNDO_MS)
    return stopDeletionClock
  }, [deletionBatchKey])

  async function closeHome() {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      if ((draft.trim() || attachment) && !(await Dialog.confirm({ title: "放弃未发送的内容？", message: "文字和附件尚未发送。", confirmLabel: "放弃", cancelLabel: "继续编辑" }))) return
      operationGate.active = false
      dismiss()
    } finally { releaseOperation() }
  }

  async function openSettings() {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      await priority.drain()
      await Navigation.present({ element: <SettingsPage onSaved={setSettings} />, modalPresentationStyle: "pageSheet" })
    } finally {
      refresh()
      operationGate.pendingSync = true
      releaseOperation()
    }
  }

  async function openTrash() {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      await priority.drain()
      await Navigation.present({ element: <NavigationStack preferredColorScheme="light" environments={{ colorScheme: "light" }}><TrashPage onChange={refresh} /></NavigationStack>, modalPresentationStyle: "pageSheet" })
    } catch (e) { setError(userMessage(e)) }
    finally { refresh(); operationGate.pendingSync = true; releaseOperation() }
  }

  function sendDraft() {
    if (attachment?.path) void submitPdf(attachment.path)
    else void submit(attachment?.image)
  }

  const search = query.trim().toLocaleLowerCase()
  const results = search
    ? items.filter(item =>
        [item.title, item.raw, item.note, item.place, item.code, item.ticket?.no, item.ticket?.seat, item.ticket?.gate, kindLabel(item.kind)]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(search),
      )
    : []

  const hiddenIds = new Set(deletions.map(p => p.id))
  const visibleItems = items.filter(i => !hiddenIds.has(i.id))
  const groups = groupItems(visibleItems)
  const total = visibleItems.length
  const records = visibleItems.slice().sort((a, b) => b.createdAt - a.createdAt)
  const { count: reviewCount, lens } = reviewLens(records, syncIssues, selectedLens)
  const lenses: Lens[] = ["全部", "仅记录", "日历", "提醒", "附件"]
  if (reviewCount) lenses.push("待核对")
  useEffect(() => {
    if (selectedLens !== lens) { setLens(lens); setLimit(50) }
  }, [selectedLens, lens])
  const filtered = records.filter(i => inLens(i, lens, !!syncIssues[i.id]))
  const glass = Number.parseInt(Device.systemVersion, 10) >= 26 ? { type: "rect" as const, cornerRadius: 22 } : undefined
  const recent = visibleItems.filter(i => lastAdded.includes(i.id))
  const selected = new Set(found?.ids ?? [])
  const shown = search
    ? results.filter(i => !hiddenIds.has(i.id))
    : found
      ? visibleItems.filter(i => selected.has(i.id))
      : view === "records"
        ? filtered.slice(0, limit)
        : view === "done"
          ? groups.done
          : [...groups.today, ...groups.future, ...groups.unscheduled, ...groups.past, ...groups.older.slice(0, 20)]

  async function openItem(id: string) {
    if (busy || operationGate.busy) return
    beginOperation()
    try {
      await Navigation.present({
        element: (
          <NavigationStack preferredColorScheme="light" environments={{ colorScheme: "light" }}>
            <Detail itemId={id} onChanged={refresh} initialSyncError={syncIssues[id]} waitForHomeSync={priority.inFlight()} />
          </NavigationStack>
        ),
        modalPresentationStyle: "fullScreen",
      })
      operationGate.pendingSync = true
    } catch (e) { setError(userMessage(e, "暂时无法打开详情，请重试")) }
    finally {
      refresh()
      try { Widget.reloadAll() } catch {}
      releaseOperation()
    }
  }

  const rowBg = <Rectangle fill={{ color: "#FFFFFF", opacity: 0.88 }} />
  const row = (item: Item) => (
    <ItemRow
      key={item.id}
      item={item}
      busy={busy}
      issue={!!syncIssues[item.id]}
      picked={picks?.includes(item.id)}
      onAdd={picks ? undefined : target => direct([item.id], target)}
      onOpen={async () => { if (picks) selectRow(item.id); else await openItem(item.id) }}
      onDelete={picks ? undefined : () => deleteFromHome(item)}
      onComplete={picks ? undefined : () => completeFromHome(item.id)}
    />
  )

  function group(title: string, entries: Item[], empty?: string) {
    return (
      <Section
        key={title}
        header={
          <HStack spacing={7}>
            <Text font="subheadline" fontWeight="semibold" foregroundStyle="#4A5A70">{title}</Text>
            <Text font="caption" foregroundStyle="#7B889B">{entries.length}</Text>
          </HStack>
        }
      >
        {entries.length ? entries.map(row) : (
          <VStack padding={{ vertical: 4 }} listRowBackground={rowBg}>
            <InfoRow icon={search || found ? "magnifyingglass" : "tray"} title={empty || "暂无事项"} />
          </VStack>
        )}
      </Section>
    )
  }

  if (initial.error) {
    return (
      <NavigationStack preferredColorScheme="light" environments={{ colorScheme: "light" }}>
        <ZStack preferredColorScheme="light" environments={{ colorScheme: "light" }} foregroundStyle="#141D2B">
          <Background />
          <VStack padding={24} spacing={16}>
            <Text font="headline">暂时无法读取记录</Text>
            <Text font="subheadline" foregroundStyle="#56667A">{initial.error}</Text>
            <Button
              title="恢复最近的本机备份"
              buttonStyle="borderedProminent"
              action={async () => {
                if (await Dialog.confirm({ title: "恢复最近的本机备份？", message: "将恢复到最近一次备份时的记录。", confirmLabel: "恢复", cancelLabel: "取消" })) {
                  try {
                    restoreDBBackup()
                    await Dialog.alert({ title: "已恢复", message: "请关闭并重新打开「记得」。" })
                  } catch (e) {
                    await Dialog.alert({ title: "恢复失败", message: userMessage(e, "暂时无法恢复本机备份，请稍后重试") })
                  }
                }
              }}
            />
            <Button title="关闭" action={dismiss} />
          </VStack>
        </ZStack>
      </NavigationStack>
    )
  }

  const latestDeletion = deletions.length ? deletions[deletions.length - 1] : null
  const latestDeletedTitle = latestDeletion ? items.find(i => i.id === latestDeletion.id)?.title ?? "记录" : ""
  const showRecentReceipt = !picks && !deletions.length && receipt && view === "records" && lens === "全部" && !found && !search && recent.length > 0

  const bottomControls = (
    <VStack
      spacing={0}
      padding={{ top: 10 }}
      frame={{ maxWidth: Infinity }}
      background={
        <Rectangle
          fill={{
            stops: [
              { color: "rgba(218,226,236,0)", location: 0 },
              { color: "rgba(214,222,234,0.45)", location: 0.42 },
              { color: "rgba(206,216,230,0.84)", location: 1 },
            ],
            startPoint: "top",
            endPoint: "bottom",
          }}
          ignoresSafeArea={{ regions: "container", edges: "bottom" }}
          allowsHitTesting={false}
        />
      }
    >
      {latestDeletion ? (
        <VStack padding={{ horizontal: 16, top: 6, bottom: 2 }}>
          <HStack spacing={10} padding={{ horizontal: 15, vertical: 11 }} {...floatingSurface()}>
            <Image systemName="trash" font={14} foregroundStyle="#4A5A70" />
            <Text font="subheadline" foregroundStyle="#141D2B" lineLimit={1} frame={{ maxWidth: Infinity, alignment: "leading" }}>
              {deletions.length === 1 ? `即将删除「${latestDeletedTitle}」` : `即将删除 ${deletions.length} 条记录`}
            </Text>
            <Button
              title={deletions.length > 1 ? "全部撤回" : "撤回"}
              buttonStyle="plain"
              foregroundStyle="#145DA9"
              fontWeight="semibold"
              disabled={busy}
              action={() => { void resolveDeletion(deletions, true) }}
            />
            <Button
              buttonStyle="plain"
              disabled={busy}
              accessibilityLabel={`立即删除 ${deletions.length} 条记录`}
              action={() => { void resolveDeletion(deletions, false) }}
            >
              <Image systemName="checkmark" font={14} foregroundStyle="#141D2B" frame={{ width: 32, height: 32 }} />
            </Button>
          </HStack>
        </VStack>
      ) : null}

      {showRecentReceipt ? (
        <VStack padding={{ horizontal: 16, top: 6, bottom: 2 }}>
          <HStack spacing={10} padding={{ horizontal: 15, vertical: 10 }} {...floatingSurface()}>
            <Image systemName="checkmark.circle.fill" font={15} foregroundStyle="#145DA9" />
            <Text font="footnote" foregroundStyle="#3B4B63" lineLimit={1} frame={{ maxWidth: Infinity, alignment: "leading" }}>
              已记 {recent.length} 条
              {recent.some(i => i.sync?.calendarEventId) ? ` · 日历 ${recent.filter(i => i.sync?.calendarEventId).length}` : ""}
              {recent.some(i => i.sync?.reminderId) ? ` · 提醒 ${recent.filter(i => i.sync?.reminderId).length}` : ""}
            </Text>
            <Button
              title="撤销"
              buttonStyle="plain"
              foregroundStyle="#145DA9"
              font="footnote"
              fontWeight="medium"
              disabled={busy}
              action={async () => {
                if (await Dialog.confirm({ title: "撤销刚才的录入？", message: "已同步的日历和提醒也会一并移除。", confirmLabel: "撤销", cancelLabel: "取消" })) {
                  await undoLast()
                }
              }}
            />
            <Button buttonStyle="plain" accessibilityLabel="收起" action={() => showReceipt(false)}>
              <Image systemName="xmark" font={12} foregroundStyle="#4A5A70" frame={{ width: 24, height: 24 }} />
            </Button>
          </HStack>
        </VStack>
      ) : null}

      {picks ? (
        <VStack padding={{ horizontal: 16, vertical: 8 }}>
          <Text font="footnote" foregroundStyle="#4A5A70" padding={{ horizontal: 14, vertical: 6 }} {...floatingSurface(16)}>
            {error || "点选记录后可统一添加到日历或提醒"}
          </Text>
        </VStack>
      ) : (
        <ComposerBar
          onImage={image => { setError(""); setAttachment({ image, label: "已添加图片" }) }}
          draft={draft}
          onDraftChanged={setDraft}
          busy={busy}
          error={error}
          attachmentLabel={attachment?.label}
          onRemoveAttachment={() => { setError(""); setAttachment(null) }}
          onPickPhoto={pickImage}
          onPickFile={pickPdf}
          onSend={sendDraft}
        />
      )}
    </VStack>
  )

  return (
    <NavigationStack preferredColorScheme="light" environments={{ colorScheme: "light" }}>
      <ZStack preferredColorScheme="light" environments={{ colorScheme: "light" }} foregroundStyle="#141D2B">
        <Background />
        <VStack spacing={0} frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "top" }}>
          <HStack spacing={10} padding={{ horizontal: 18, top: 8, bottom: 10 }}>
            {!embedded ? (
              <Button action={closeHome} disabled={busy} opacity={busy ? 0.45 : 1} accessibilityLabel="关闭">
                <Image systemName="xmark" foregroundStyle="#141D2B" frame={{ width: 32, height: 40 }} />
              </Button>
            ) : null}
            <Text font={{ name: "PingFangSC-Semibold", size: 26 }} kerning={1.2} foregroundStyle="#141D2B" accessibilityLabel="记得">
              记得
            </Text>
            {busy ? <Text font="footnote" foregroundStyle="#56667A">处理中…</Text> : null}
            <Spacer />
            {picks ? (
              <Button title="取消" action={() => pick(null)} disabled={busy} />
            ) : (
              <HStack
                spacing={0}
                padding={2}
                glassEffect={glass}
                background={glass ? undefined : <RoundedRectangle cornerRadius={22} fill={{ color: "white", opacity: 0.85 }} />}
              >
                <Button action={() => { pick([]); setError("") }} disabled={busy} accessibilityLabel="多选">
                  <Image systemName="checkmark.circle" foregroundStyle="#141D2B" frame={{ width: 38, height: 40 }} />
                </Button>
                <Button action={openTrash} disabled={busy} accessibilityLabel="回收站">
                  <Image systemName="trash" foregroundStyle="#141D2B" frame={{ width: 38, height: 40 }} />
                </Button>
                <Button
                  action={() => { setFound(null); setShowSearch(!showSearch); if (showSearch) setQuery("") }}
                  accessibilityLabel="搜索"
                >
                  <Image systemName="magnifyingglass" foregroundStyle={showSearch ? "#1973D2" : "#141D2B"} frame={{ width: 38, height: 40 }} />
                </Button>
                <Button action={openSettings} disabled={busy} opacity={busy ? 0.45 : 1} accessibilityLabel="设置">
                  <Image systemName="gearshape" foregroundStyle="#141D2B" frame={{ width: 38, height: 40 }} />
                </Button>
              </HStack>
            )}
          </HStack>

          {!picks && !search && !found ? (
            <Picker title="事项栏目" pickerStyle="segmented" value={view} onChanged={(value: string) => setView(value)} padding={{ horizontal: 18, bottom: 10 }}>
              <Text tag="records">记录</Text>
              <Text tag="agenda">日程</Text>
              <Text tag="done">已完成</Text>
            </Picker>
          ) : null}

          {picks ? (
            <HStack spacing={14} padding={{ horizontal: 20, vertical: 8 }}>
              <Text font="subheadline" foregroundStyle="#4A5A70">已选 {picks.length}/10</Text>
              <Spacer />
              <Button title="加日历" buttonStyle="bordered" tint="systemBlue" disabled={busy || !picks.length} action={() => direct(picks, "calendar")} />
              <Button title="加提醒" buttonStyle="bordered" tint="systemIndigo" disabled={busy || !picks.length} action={() => direct(picks, "reminder")} />
            </HStack>
          ) : null}

          {!picks && !search && !found && !showSearch && view === "records" ? (
            <ScrollView axes="horizontal">
              <HStack spacing={8} padding={{ horizontal: 18, bottom: 8 }}>
                {lenses.map(l => (
                  <Button key={l} buttonStyle="plain" action={() => { setLens(l); setLimit(50) }}>
                    <Text
                      font="footnote"
                      fontWeight="medium"
                      foregroundStyle={lens === l ? "#FFFFFF" : l === "待核对" ? "#A7520C" : "#42526B"}
                      padding={{ horizontal: 13, vertical: 7 }}
                      background={
                        <RoundedRectangle
                          cornerRadius={16}
                          fill={lens === l ? (l === "待核对" ? "#A7520C" : "#1973D2") : { color: l === "待核对" ? "#FFF0DC" : "#FFFFFF", opacity: 0.88 }}
                        />
                      }
                    >
                      {l === "待核对" ? `待核对 ${reviewCount}` : l}
                    </Text>
                  </Button>
                ))}
              </HStack>
            </ScrollView>
          ) : null}

          {!picks && showSearch ? (
            <VStack padding={{ horizontal: 18, bottom: 8 }}>
              <HStack spacing={8} padding={{ horizontal: 14, vertical: 10 }} glassEffect={glass}
                background={glass ? undefined : <RoundedRectangle cornerRadius={16} fill={{ color: "white", opacity: 0.88 }} />}>
                <Image systemName="magnifyingglass" foregroundStyle="#56667A" />
                <TextField title="搜索" prompt="搜索事项、地点或备注" value={query} onChanged={setQuery} frame={{ maxWidth: Infinity }} />
                {query ? <Button accessibilityLabel="清空搜索" buttonStyle="plain" action={() => setQuery("")}>
                  <Image systemName="xmark.circle.fill" foregroundStyle="#56667A" />
                </Button> : null}
              </HStack>
            </VStack>
          ) : null}

          <List
            listStyle="insetGroup"
            scrollContentBackground="hidden"
            scrollEdgeEffectStyle={glass ? { style: "soft", edges: "bottom" } : undefined}
            safeAreaInset={{ bottom: { spacing: 0, content: bottomControls } }}
            listSectionSpacing={10}
            frame={{ maxHeight: Infinity }}
            refreshable={synchronizeVisible}
          >
            {found && !picks ? (
              <Section>
                <Button
                  title="返回全部记录"
                  systemImage="chevron.left"
                  listRowBackground={rowBg}
                  action={() => { setFound(null); setError(""); setLens("全部"); setView("records") }}
                />
              </Section>
            ) : null}

            {search ? (
              group("搜索结果", shown, "没有找到相关记录")
            ) : found ? (
              group(found.label, shown, "没有找到匹配记录")
            ) : view === "records" ? (
              <>
                {filtered.length
                  ? buckets(filtered.slice(0, limit)).map(([title, entries]) => group(title, entries))
                  : group(lens, [], total ? "没有符合条件的记录" : "在下方输入一句话，或添加一张图片。")}
                {filtered.length > limit ? (
                  <Section>
                    <Button title="显示更多" listRowBackground={rowBg} action={() => setLimit(n => n + 50)} />
                  </Section>
                ) : null}
              </>
            ) : view === "done" ? (
              group("已完成", groups.done, "还没有已完成的事项")
            ) : (
              <>
                {group("今日事项", groups.today, total === 0 ? "还没有事项，在底部记一条。" : "今天没有待办事项")}
                {buckets(groups.future, new Date(), true).map(([title, entries]) => group(title, entries))}
                {groups.unscheduled.length ? group("待安排", groups.unscheduled) : null}
                {groups.past.length ? group("最近 3 天", groups.past) : null}
                {groups.older.length ? group("更早", groups.older.slice(0, 20)) : null}
              </>
            )}
          </List>
        </VStack>
      </ZStack>
    </NavigationStack>
  )
}
