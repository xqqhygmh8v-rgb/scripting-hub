// ============================================================
// HistoryView — 阅读历史
// 按天分组 / 搜索 / 多选批量删除 / 锁定（LocalAuth）
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationLink,
  Section,
  Spacer,
  Text,
  Toolbar,
  ToolbarItem,
  VStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import { HistoryEntry } from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { CloseToolbarButton, EmptyState, MinimizeToolbarButton } from "../components/UI"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { MangaDetailView } from "./MangaDetailView"

function formatTime(ts: number): string {
  try {
    const d = new Date(ts)
    const hh = String(d.getHours()).padStart(2, "0")
    const mm = String(d.getMinutes()).padStart(2, "0")
    return `${hh}:${mm}`
  } catch {
    return ""
  }
}

function historyKey(e: HistoryEntry): string {
  return `${e.sourceId}::${e.mangaId}::${e.chapterId}`
}

function relativeDay(ts: number, now: Date): { key: number; label: string } {
  const d = new Date(ts)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const diff = Math.round((today - start) / 86400000)
  if (diff <= 0) return { key: start, label: "今天" }
  if (diff === 1) return { key: start, label: "昨天" }
  if (diff < 7) return { key: start, label: `${diff} 天前` }
  return { key: start, label: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` }
}

export function HistoryView({ showClose = false }: { showClose?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const [history, setHistory] = useState<HistoryEntry[]>(() => StorageManager.getHistory())
  const [query, setQuery] = useState("")
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({})
  const [lockEnabled, setLockEnabled] = useState(() => !!StorageManager.getGeneralSettings().lockHistoryTab)
  const [unlocked, setUnlocked] = useState(() => !StorageManager.getGeneralSettings().lockHistoryTab)
  const [unlockError, setUnlockError] = useState("")

  useEffect(() => {
    const refresh = () => {
      setHistory(StorageManager.getHistory())
      setLockEnabled(!!StorageManager.getGeneralSettings().lockHistoryTab)
    }
    refresh()
    return StorageManager.subscribe(refresh)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return history
    return history.filter((e) =>
      [e.mangaTitle || "", e.chapterTitle || "", e.mangaId || "", e.chapterId || ""]
        .join(" ")
        .toLowerCase()
        .includes(q),
    )
  }, [history, query])

  const groups = useMemo(() => {
    const now = new Date()
    const map = new Map<number, { key: number; label: string; items: HistoryEntry[] }>()
    for (const e of filtered) {
      const { key, label } = relativeDay(e.dateRead || Date.now(), now)
      let g = map.get(key)
      if (!g) {
        g = { key, label, items: [] }
        map.set(key, g)
      }
      g.items.push(e)
    }
    return Array.from(map.values()).sort((a, b) => b.key - a.key)
  }, [filtered])

  const selectedCount = useMemo(
    () => filtered.filter((e) => selectedKeys[historyKey(e)]).length,
    [filtered, selectedKeys],
  )

  const lockedNow = lockEnabled && !unlocked

  async function handleUnlock() {
    setUnlockError("")
    try {
      const ok = await LocalAuth.authenticate("解锁阅读历史", false)
      if (ok) setUnlocked(true)
      else setUnlockError("验证未通过")
    } catch (e: any) {
      setUnlockError(String(e?.message || e || "无法进行身份验证"))
    }
  }

  function toggleSelect(key: string) {
    setSelectedKeys((prev) => {
      const next = { ...prev }
      if (next[key]) delete next[key]
      else next[key] = true
      return next
    })
  }

  function handleDeleteSelected() {
    const targets = filtered.filter((e) => selectedKeys[historyKey(e)])
    for (const e of targets) StorageManager.removeHistory(e.sourceId, e.mangaId, e.chapterId)
    setSelectedKeys({})
    setHistory(StorageManager.getHistory())
  }

  const toolbar = (
    <Toolbar>
      {showClose ? (
        <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
          <CloseToolbarButton onClose={dismiss} />
        </ToolbarItem>
      ) : undefined}
      {showClose ? (
        <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
          <MinimizeToolbarButton />
        </ToolbarItem>
      ) : undefined}
      {!lockedNow && history.length > 0 ? (
        <ToolbarItem placement="topBarTrailing">
          <Button
            buttonStyle="plain"
            action={() => {
              const next = !selectionMode
              setSelectionMode(next)
              if (!next) setSelectedKeys({})
            }}
          >
            <Text font="caption" foregroundStyle="label">{selectionMode ? "完成" : "选择"}</Text>
          </Button>
        </ToolbarItem>
      ) : undefined}
      {!lockedNow && history.length > 0 ? (
        <ToolbarItem placement="topBarTrailing">
          <Button
            buttonStyle="plain"
            action={() => {
              StorageManager.clearHistory()
              setHistory(StorageManager.getHistory())
              setSelectedKeys({})
            }}
            accessibilityLabel="清空历史"
          >
            <Text font="caption" foregroundStyle="label">清空</Text>
          </Button>
        </ToolbarItem>
      ) : undefined}
    </Toolbar>
  )

  return (
    <List
      navigationTitle="阅读历史"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbar={toolbar}
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      searchable={lockedNow ? undefined : { value: query, onChanged: setQuery, prompt: "搜索漫画或章节" }}
    >
      {lockedNow ? (
        <Section>
          <EmptyState
            systemImage="lock.fill"
            title="阅读历史已锁定"
            subtitle="验证身份后查看阅读历史"
          />
          {unlockError ? (
            <Text font="caption" foregroundStyle="systemRed" multilineTextAlignment="center" padding={{ vertical: 4 }}>
              {unlockError}
            </Text>
          ) : undefined}
          <Button title="解锁查看" buttonStyle="bordered" action={() => void handleUnlock()} />
        </Section>
      ) : history.length === 0 ? (
        <Section>
          <EmptyState systemImage="clock" title="暂无阅读历史" subtitle="开始阅读后会自动记录" />
        </Section>
      ) : (
        <>
          {selectionMode ? (
            <Section>
              <VStack alignment="leading" spacing={8} padding={{ vertical: 4 }} frame={{ maxWidth: "infinity" }}>
                <Text font="caption" foregroundStyle="secondaryLabel">
                  {`已选 ${selectedCount} / ${filtered.length} 条`}
                </Text>
                <HStack spacing={8} alignment="center">
                  <Button
                    title="全选"
                    buttonStyle="bordered"
                    action={() => {
                      const next: Record<string, boolean> = {}
                      for (const e of filtered) next[historyKey(e)] = true
                      setSelectedKeys(next)
                    }}
                  />
                  <Button
                    title="删除所选"
                    buttonStyle="bordered"
                    action={handleDeleteSelected}
                    disabled={selectedCount === 0}
                  />
                  <Button
                    title="清除选择"
                    buttonStyle="plain"
                    action={() => setSelectedKeys({})}
                    disabled={selectedCount === 0}
                  />
                </HStack>
              </VStack>
            </Section>
          ) : undefined}

          {filtered.length === 0 ? (
            <Section>
              <EmptyState
                systemImage="magnifyingglass"
                title="没有匹配的历史记录"
                subtitle="换个关键词试试"
              />
            </Section>
          ) : (
            groups.map((group) => (
              <Section key={`day-${group.key}`} title={group.label}>
                {group.items.map((entry) => {
                  const key = historyKey(entry)
                  const rowContent = (
                    <HStack
                      spacing={10}
                      alignment="center"
                      frame={{ maxWidth: "infinity", alignment: "leading" }}
                      contentShape="rect"
                    >
                      {selectionMode ? (
                        <Image
                          systemName={selectedKeys[key] ? "checkmark.circle.fill" : "circle"}
                          font={20}
                          foregroundStyle={selectedKeys[key] ? ACCENT : "secondaryLabel"}
                        />
                      ) : undefined}
                      <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                        <Text font="body" lineLimit={1}>{entry.mangaTitle || entry.mangaId}</Text>
                        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                          {(entry.chapterTitle || entry.chapterId) +
                            ` · ${Math.min(entry.progress + 1, Math.max(1, entry.totalPages))}/${entry.totalPages}` +
                            (entry.completed ? " · 已读完" : "") +
                            (entry.dateRead ? ` · ${formatTime(entry.dateRead)}` : "")}
                        </Text>
                      </VStack>
                    </HStack>
                  )

                  if (selectionMode) {
                    return (
                      <Button key={key} buttonStyle="plain" action={() => toggleSelect(key)}>
                        {rowContent}
                      </Button>
                    )
                  }

                  return (
                    <HStack key={key} spacing={8} alignment="center">
                      <NavigationLink
                        destination={
                          <MangaDetailView
                            sourceKey={entry.sourceId}
                            mangaKey={entry.mangaId}
                            preloadedTitle={entry.mangaTitle || "未知"}
                            preloadedCover={entry.coverUrl}
                          />
                        }
                      >
                        {rowContent}
                      </NavigationLink>
                      <Spacer />
                      <Button
                        buttonStyle="plain"
                        action={() => {
                          StorageManager.removeHistory(entry.sourceId, entry.mangaId, entry.chapterId)
                          setHistory(StorageManager.getHistory())
                        }}
                        accessibilityLabel="删除记录"
                      >
                        <Image systemName="trash" font={14} foregroundStyle="secondaryLabel" padding={6} />
                      </Button>
                    </HStack>
                  )
                })}
              </Section>
            ))
          )}
        </>
      )}
    </List>
  )
}
