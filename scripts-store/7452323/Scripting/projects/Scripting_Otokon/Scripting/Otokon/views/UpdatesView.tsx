// ============================================================
// UpdatesView — 更新
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  Section,
  Spacer,
  Text,
  Toolbar,
  ToolbarItem,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import { useLibrary } from "../utils/storeHooks"
import { CloseToolbarButton, EmptyState, MinimizeToolbarButton } from "../components/UI"
import { HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { MangaListRow } from "../components/MangaListRow"
import { checkLibraryUpdates, maybeAutoCheckUpdates } from "../utils/updateChecker"

export function UpdatesView({ showClose = false }: { showClose?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const library = useLibrary()
  const [checking, setChecking] = useState(false)
  const [status, setStatus] = useState("")
  const updated = useMemo(
    () => library.filter((m) => (m.unread || 0) > 0),
    [library],
  )

  useEffect(() => {
    let alive = true
    setChecking(true)
    setStatus("正在检查更新…")
    maybeAutoCheckUpdates((done, total, title) => {
      if (!alive) return
      setStatus(title ? `正在检查 ${done + 1}/${total}：${title}` : `已完成 ${done}/${total}`)
    })
      .then((result) => {
        if (!alive) return
        if (result) {
          setStatus(`检查完成：${result.updated} 部有更新，共 ${result.newChapters} 章`)
        } else {
          setStatus("")
        }
      })
      .catch(() => {
        if (alive) setStatus("")
      })
      .finally(() => {
        if (alive) setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [])

  async function refresh() {
    if (checking) return
    setChecking(true)
    setStatus("正在检查更新…")
    try {
      const result = await checkLibraryUpdates((done, total, title) => {
        setStatus(title ? `正在检查 ${done + 1}/${total}：${title}` : `已完成 ${done}/${total}`)
      })
      setStatus(
        result.errors > 0
          ? `检查完成：${result.updated} 部有更新，${result.errors} 个源失败`
          : `检查完成：${result.updated} 部有更新，共 ${result.newChapters} 章`,
      )
    } catch (e: any) {
      setStatus(`检查失败：${String(e?.message || e)}`)
    } finally {
      setChecking(false)
    }
  }

  const toolbar = (
    <Toolbar>
      {showClose ? (
        <>
          <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
            <CloseToolbarButton onClose={dismiss} />
          </ToolbarItem>
          <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
            <MinimizeToolbarButton />
          </ToolbarItem>
        </>
      ) : undefined}
      <ToolbarItem placement="topBarTrailing">
        <Button buttonStyle="plain" action={refresh} disabled={checking} accessibilityLabel="检查更新">
          <Image systemName="arrow.clockwise" font={15} foregroundStyle={checking ? "tertiaryLabel" : "label"} />
        </Button>
      </ToolbarItem>
    </Toolbar>
  )

  return (
    <List
      navigationTitle="更新"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbar={toolbar}
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {status ? (
        <Section>
          <Text font="caption" foregroundStyle="secondaryLabel">{status}</Text>
        </Section>
      ) : undefined}
      {updated.length === 0 ? (
        <Section>
          <EmptyState
            systemImage="checkmark.circle"
            title="暂无更新"
            subtitle="下拉前的刷新按钮可检查书架漫画的新章节"
          />
        </Section>
      ) : (
        <Section title={`${updated.length} 部有更新`}>
          {updated.map((manga) => (
            <MangaListRow
              key={`${manga.sourceId}:${manga.mangaId}`}
              sourceKey={manga.sourceId}
              mangaKey={manga.mangaId}
              title={manga.title || "未知"}
              coverUrl={manga.coverUrl}
              meta={`${manga.unread} 话新更新`}
              badge={String(manga.unread)}
            />
          ))}
        </Section>
      )}
    </List>
  )
}
