import { Background, InfoRow } from "./theme"
import { Button, HStack, Image, List, Navigation, Rectangle, RoundedRectangle, Section, Spacer, Text, VStack, Widget, ZStack, useState } from "scripting"
import { syncItem } from "./lib/system"
import { loadDB, mutateDB, restoreTrashEntry, recheckRestoredItem, refsWriter } from "./lib/store"
import { dismissReview, rebuildable } from "./lib/home-actions"
import { withSyncLease } from "./lib/sync-coordinator"
import { UserError, userMessage, userMessages } from "./lib/ui-message"
import { kindIcon } from "./lib/reminders"
import type { Item, RestoreTarget, TrashEntry } from "./lib/types"

const labels: Record<RestoreTarget, string> = { calendar: "日历", reminder: "提醒事项", alarm: "闹钟" }
const targets = Object.keys(labels) as RestoreTarget[]

function readPage() {
  try { return { db: loadDB(), error: "" } }
  catch (err) { return { db: undefined, error: userMessage(err, "暂时无法读取回收站，请下拉重试") } }
}

function fmtDeletedDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日删除`
}

export function TrashPage({ onChange }: { onChange: () => void }) {
  const [{ db, error }, setPage] = useState(readPage)
  const [busy, setBusy] = useState(false)
  const [gate] = useState(() => ({ busy: false }))
  const [message, setMessage] = useState("")
  const [warning, setWarning] = useState(false)
  const close = Navigation.useDismiss()

  async function run(item: Item, e?: TrashEntry) {
    if (gate.busy) return
    gate.busy = true
    setBusy(true)
    setMessage("")
    try {
      if (e && !(await Dialog.confirm({
        title: `恢复「${item.title}」？`,
        message: "记录与附件会回到列表中。",
        confirmLabel: "恢复",
        cancelLabel: "取消",
      }))) return
      const next = await withSyncLease(() => e ? restoreTrashEntry(e) : recheckRestoredItem(item))
      const current = next.items.find(i => i.id === item.id)!
      const pending = targets.filter(t => current.restoreReview?.[t])
      const eligible = (["calendar", "reminder"] as const).filter(t => rebuildable(current, t))
      if (pending.length) {
        const names = pending.map(t => labels[t]).join("、")
        const choice = await Dialog.actionSheet({
          title: `「${item.title}」的系统同步`,
          message: eligible.length ? "请选择需要重新添加的事项。" : `${names}暂时无法确认。可检查系统访问权限后再试，或结束这些关联。`,
          actions: [
            ...eligible.map(t => ({ label: `重新添加到${labels[t]}` })),
            ...(eligible.length > 1 ? [{ label: "两项都添加" }] : []),
            { label: `结束${names}的关联`, destructive: true },
          ],
        })
        if (choice != null) {
          const selected = choice < eligible.length ? [eligible[choice]] : choice === 2 && eligible.length === 2 ? eligible : []
          if (!selected.length) {
            if (await Dialog.confirm({ title: `结束${names}的关联？`, message: "保留这条记录和附件，今后可在详情中重新添加。", confirmLabel: "结束关联", cancelLabel: "取消" })) {
              await withSyncLease(async () => { mutateDB(d => dismissReview(d, current, pending)) })
            }
          } else {
            await withSyncLease(async () => {
              // Re-read after the sheet: an old system item may have reappeared.
              const fresh = await recheckRestoredItem(current)
              const latest = fresh.items.find(i => i.id === item.id)!
              const calendar = selected.includes("calendar") && rebuildable(latest, "calendar")
              const reminder = selected.includes("reminder") && rebuildable(latest, "reminder")
              if (!calendar && !reminder) return
              const warnings: string[] = []
              await syncItem(latest, { ...fresh.settings, sync: { calendar, reminder, alarm: false } }, warnings, refsWriter(latest))
              if (warnings.length) throw new UserError(userMessages(warnings, "暂时无法添加，请检查系统权限后重试"))
            })
          }
        }
      }
      const left = loadDB().items.find(i => i.id === item.id)?.restoreReview
      const remaining = targets.filter(t => left?.[t]).map(t => labels[t])
      setWarning(remaining.length > 0)
      setMessage(remaining.length ? `${remaining.join("、")}待核对，可稍后再试。` : e ? "已恢复到列表。" : "已更新同步设置。")
    } catch (err) {
      setWarning(true)
      setMessage(userMessage(err, "暂时未能完成，请刷新后重试"))
    } finally {
      setPage(readPage())
      try { onChange(); Widget.reloadAll() } catch {}
      gate.busy = false
      setBusy(false)
    }
  }

  const rows = [...(db?.trash ?? [])].sort((a, b) => b.deletedAt - a.deletedAt)
  const review = db?.items.filter(i => Object.keys(i.restoreReview ?? {}).length && !db.pendingDeletions?.some(p => p.id === i.id)) ?? []
  const rowBg = <Rectangle fill={{ color: "#FFFFFF", opacity: 0.88 }} />

  return (
    <ZStack preferredColorScheme="light" environments={{ colorScheme: "light" }} foregroundStyle="#141D2B">
      <Background />
      <List
        listStyle="insetGroup"
        scrollContentBackground="hidden"
        navigationTitle="回收站"
        navigationBarTitleDisplayMode="large"
        interactiveDismissDisabled={busy}
        refreshable={async () => { if (!gate.busy) setPage(readPage()) }}
        toolbar={{ topBarLeading: <Button title="返回" action={close} disabled={busy} /> }}
      >
        {busy ? <Section><Text font="footnote" foregroundStyle="#56667A" listRowBackground={rowBg}>正在处理…</Text></Section> : null}
        {message ? <Section><Text font="footnote" foregroundStyle={warning ? "#A7520C" : "systemGreen"} listRowBackground={rowBg}>{message}</Text></Section> : null}
        {error ? (
          <Section><Text font="footnote" foregroundStyle="systemRed" listRowBackground={rowBg}>{error}</Text></Section>
        ) : (
          <>
            <Section
              header={<Text font="subheadline" fontWeight="semibold" foregroundStyle="#4A5A70">最近删除 · {rows.length}</Text>}
            >
              {rows.length ? (
                rows.map(e => (
                  <HStack
                    key={e.item.id}
                    spacing={12}
                    padding={{ vertical: 4 }}
                    listRowBackground={rowBg}
                    buttonStyle="borderless"
                  >
                    <Image
                      systemName={kindIcon(e.item.kind)}
                      font={16}
                      foregroundStyle="#7A8699"
                      frame={{ width: 34, height: 34 }}
                      background={<RoundedRectangle cornerRadius={10} fill={{ color: "#7A8699", opacity: 0.12 }} />}
                    />
                    <VStack alignment="leading" spacing={3} frame={{ maxWidth: Infinity, alignment: "leading" }}>
                      <Text font="body" fontWeight="medium" lineLimit={2} foregroundStyle="#141D2B">{e.item.title}</Text>
                      <Text font="footnote" foregroundStyle="#56667A">{fmtDeletedDate(e.deletedAt)}</Text>
                    </VStack>
                    <Button title="恢复" buttonStyle="bordered" tint="systemBlue" action={() => run(e.item, e)} disabled={busy} />
                  </HStack>
                ))
              ) : (
                <VStack listRowBackground={rowBg} padding={{ vertical: 4 }}>
                  <InfoRow icon="trash" title="回收站为空" subtitle="删除的记录和附件会暂存在这里" />
                </VStack>
              )}
            </Section>
            {review.length ? (
              <Section
                header={<Text font="subheadline" fontWeight="semibold" foregroundStyle="#4A5A70">待核对 · {review.length}</Text>}
                footer={<Text font="caption" foregroundStyle="#56667A">点「核对」查看系统事项，或结束原来的关联。</Text>}
              >
                {review.map(i => (
                  <HStack key={i.id} spacing={12} padding={{ vertical: 4 }} listRowBackground={rowBg} buttonStyle="borderless">
                    <VStack alignment="leading" spacing={3} frame={{ maxWidth: Infinity, alignment: "leading" }}>
                      <Text font="body" fontWeight="medium" lineLimit={2} foregroundStyle="#141D2B">{i.title}</Text>
                      <Text font="footnote" foregroundStyle="#C86D14">
                        {targets.filter(t => i.restoreReview?.[t]).map(t => labels[t]).join(" · ")}待核对
                      </Text>
                    </VStack>
                    <Spacer />
                    <Button title="核对" buttonStyle="bordered" tint="systemBlue" action={() => run(i)} disabled={busy} />
                  </HStack>
                ))}
              </Section>
            ) : null}
          </>
        )}
      </List>
    </ZStack>
  )
}
